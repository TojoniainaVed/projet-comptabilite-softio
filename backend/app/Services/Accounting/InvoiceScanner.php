<?php

namespace App\Services\Accounting;

use App\Exceptions\BusinessRuleException;
use App\Models\Account;
use App\Models\Invoice;
use App\Models\InvoiceLine;
use App\Models\Partner;
use App\Services\Accounting\InvoiceAi\AnthropicProvider;
use App\Services\Accounting\InvoiceAi\GeminiProvider;
use App\Services\Accounting\InvoiceAi\InvoiceAiProvider;
use App\Services\Accounting\InvoiceAi\InvoiceExtraction;
use Illuminate\Http\UploadedFile;

/**
 * Lit une facture (PDF ou image) avec l'IA et propose les valeurs du formulaire de facture.
 * Rien n'est enregistré : l'utilisateur relit, corrige puis enregistre lui-même.
 */
class InvoiceScanner
{
    public const MIMES = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'];

    /** Termes de forme juridique ignorés pour rapprocher un nom de société. */
    private const LEGAL_TERMS = ['sarl', 'sarlu', 'sa', 'sas', 'sasu', 'eurl', 'ltd', 'llc', 'ets', 'etablissements', 'etablissement', 'societe', 'cie', 'et', 'and'];

    /** @return array<string, mixed> */
    public function scan(UploadedFile $file, string $type): array
    {
        $mime = (string) $file->getMimeType();
        if (! in_array($mime, self::MIMES, true)) {
            throw new BusinessRuleException('Format non pris en charge : envoyez un PDF ou une image (JPG, PNG, WEBP).', 'unsupported_format');
        }
        if ($file->getSize() > (int) config('invoice_ai.max_file_kb') * 1024) {
            throw new BusinessRuleException('Le fichier est trop volumineux (maximum '.(int) (config('invoice_ai.max_file_kb') / 1024).' Mo).', 'file_too_large');
        }

        $bytes = (string) file_get_contents($file->getRealPath());
        $accounts = $this->eligibleAccounts($type);
        $result = InvoiceExtraction::sanitize($this->provider()->extract($bytes, $mime, $type, $accounts->map(fn ($a) => ['code' => (string) $a->code, 'name' => (string) $a->name])->values()->all()));

        $partner = $result['usable'] ? $this->matchPartner($type, $result['invoice']['partner_name'], $result['invoice']['partner_tax_id']) : null;
        $accountId = $result['usable'] ? $this->suggestedAccountId($type) : null;
        if ($result['usable']) {
            $result['invoice']['lines'] = $this->assignAccounts($result['invoice']['lines'], $accounts, $partner, $accountId);
        }

        $message = InvoiceExtraction::qualityMessage($result['level'], $result['issues']);
        if (! $result['usable'] && $message === null) {
            $message = "Ce document n'a pas pu être lu comme une facture.";
        }

        return [
            'provider' => (string) config('invoice_ai.provider'),
            'usable' => $result['usable'],
            'quality' => ['level' => $result['level'], 'issues' => $result['issues'], 'message' => $message],
            'table_headers' => $result['table_headers'],
            'warnings' => $result['warnings'],
            'invoice' => $result['invoice'] + ['partner_id' => $partner],
            'partner_found' => $partner !== null,
            'suggested_account_id' => $accountId,
            'totals' => $result['totals'],
        ];
    }

    private function provider(): InvoiceAiProvider
    {
        return match ((string) config('invoice_ai.provider')) {
            'anthropic' => new AnthropicProvider,
            'gemini' => new GeminiProvider,
            default => throw new BusinessRuleException("INVOICE_AI_PROVIDER doit valoir « anthropic » ou « gemini » dans le fichier .env.", 'ai_not_configured'),
        };
    }

    /** Partenaire existant : même numéro fiscal, sinon même nom (formes juridiques ignorées) ou nom très proche. */
    private function matchPartner(string $type, ?string $name, ?string $taxId): ?int
    {
        $partners = Partner::query()->where('type', $type)->where('is_active', true)->get(['id', 'name', 'tax_id']);

        $digits = $taxId !== null ? preg_replace('/\W+/', '', mb_strtolower($taxId)) : '';
        if ($digits !== '' && strlen($digits) >= 5) {
            foreach ($partners as $p) {
                if ($p->tax_id !== null && preg_replace('/\W+/', '', mb_strtolower($p->tax_id)) === $digits) {
                    return $p->id;
                }
            }
        }

        $wanted = $this->normalizeName((string) $name);
        if ($wanted === '') {
            return null;
        }

        $best = null;
        $bestScore = 0.0;
        foreach ($partners as $p) {
            $candidate = $this->normalizeName($p->name);
            if ($candidate === '') {
                continue;
            }
            if ($candidate === $wanted) {
                return $p->id;
            }
            $score = 0.0;
            if (min(strlen($candidate), strlen($wanted)) >= 4 && (str_contains($candidate, $wanted) || str_contains($wanted, $candidate))) {
                $score = 90.0;
            } else {
                similar_text($candidate, $wanted, $score);
            }
            if ($score > $bestScore) {
                $bestScore = $score;
                $best = $p->id;
            }
        }

        return $bestScore >= 88.0 ? $best : null;
    }

    private function normalizeName(string $name): string
    {
        $name = mb_strtolower($name);
        $name = strtr($name, ['é' => 'e', 'è' => 'e', 'ê' => 'e', 'ë' => 'e', 'à' => 'a', 'â' => 'a', 'î' => 'i', 'ï' => 'i', 'ô' => 'o', 'ù' => 'u', 'û' => 'u', 'ç' => 'c']);
        $words = preg_split('/[^a-z0-9]+/', $name, -1, PREG_SPLIT_NO_EMPTY) ?: [];
        $words = array_filter($words, fn ($w) => ! in_array($w, self::LEGAL_TERMS, true));

        return implode(' ', $words);
    }

    /** Comptes de produit (client) ou de charge (fournisseur) utilisables sur une ligne. */
    private function eligibleAccounts(string $type)
    {
        return Account::query()
            ->where('type', $type === 'customer' ? 'income' : 'expense')
            ->where('is_group', false)->where('is_active', true)
            ->orderBy('code')->get(['id', 'code', 'name']);
    }

    /**
     * Compte de chaque ligne : 1) choix de l'IA s'il figure dans la liste ; 2) compte déjà utilisé pour la même
     * désignation chez ce partenaire ; 3) dernier compte utilisé chez ce partenaire ; 4) compte par défaut.
     *
     * @param  list<array<string, mixed>>  $lines
     * @return list<array<string, mixed>>
     */
    private function assignAccounts(array $lines, $accounts, ?int $partnerId, ?int $default): array
    {
        $byCode = $accounts->keyBy(fn ($a) => (string) $a->code);
        $allowed = $accounts->pluck('id')->all();

        $history = collect();
        if ($partnerId !== null) {
            $history = InvoiceLine::query()
                ->whereIn('invoice_id', Invoice::query()->where('partner_id', $partnerId)->select('id'))
                ->whereIn('account_id', $allowed)
                ->orderByDesc('id')->limit(200)->get(['description', 'account_id']);
        }
        $last = $history->first()?->account_id;

        foreach ($lines as $i => $line) {
            $id = $byCode->get((string) ($line['account_code'] ?? ''))?->id;
            if ($id === null) {
                $same = mb_strtolower(trim((string) $line['description']));
                $id = $history->first(fn ($h) => mb_strtolower(trim((string) $h->description)) === $same)?->account_id ?? $last ?? $default;
            }
            unset($lines[$i]['account_code']);
            $lines[$i]['account_id'] = $id;
        }

        return array_values($lines);
    }

    /** Compte de produit (client) ou de charge (fournisseur) proposé pour toutes les lignes. */
    private function suggestedAccountId(string $type): ?int
    {
        $accounts = Account::query()
            ->where('type', $type === 'customer' ? 'income' : 'expense')
            ->where('is_group', false)->where('is_active', true)
            ->orderBy('code')->get(['id', 'code']);

        foreach ($type === 'customer' ? ['706', '701', '707'] : ['606', '622', '607', '601'] as $code) {
            $found = $accounts->firstWhere('code', $code);
            if ($found) {
                return $found->id;
            }
        }

        return $accounts->first()?->id;
    }
}
