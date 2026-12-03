<?php

namespace App\Services\Accounting;

use App\Exceptions\BusinessRuleException;
use App\Models\Account;
use App\Models\Company;
use App\Support\Xlsx;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;

/**
 * Import d'un plan comptable depuis un fichier Excel (.xlsx) ou CSV.
 *
 * Colonnes reconnues (première ligne = en-têtes) : Code, Intitulé, Type, Rôle, Compte parent, Regroupement.
 * Seuls Code et Intitulé sont obligatoires : le type se déduit de la classe du compte (1 à 7), le parent du plus
 * long code déjà présent qui sert de préfixe. Un compte dont le code existe déjà n'est jamais modifié.
 */
class AccountImporter
{
    private const MAX_ROWS = 5000;

    /** @var array<string, string> */
    private const TYPES = [
        'asset' => 'asset', 'actif' => 'asset',
        'liability' => 'liability', 'passif' => 'liability', 'dette' => 'liability', 'dettes' => 'liability',
        'equity' => 'equity', 'capitaux' => 'equity', 'capitaux propres' => 'equity', 'capital' => 'equity',
        'income' => 'income', 'produit' => 'income', 'produits' => 'income', 'revenu' => 'income', 'revenus' => 'income',
        'expense' => 'expense', 'charge' => 'expense', 'charges' => 'expense',
    ];

    /** @var array<string, string> */
    private const CATEGORIES = [
        'receivable' => 'receivable', 'client' => 'receivable', 'clients' => 'receivable', 'creance' => 'receivable', 'creances' => 'receivable',
        'payable' => 'payable', 'fournisseur' => 'payable', 'fournisseurs' => 'payable', 'dette fournisseur' => 'payable',
        'bank' => 'bank', 'banque' => 'bank',
        'cash' => 'cash', 'caisse' => 'cash',
        'vat_collected' => 'vat_collected', 'tva collectee' => 'vat_collected',
        'vat_deductible' => 'vat_deductible', 'tva deductible' => 'vat_deductible',
    ];

    /** Rôle déduit du code quand la colonne Rôle est vide (comptes de Madagascar et de France). */
    private const GUESS = [
        '401' => 'payable', '411' => 'receivable',
        '4456' => 'vat_deductible', '44566' => 'vat_deductible',
        '4457' => 'vat_collected', '44571' => 'vat_collected',
        '512' => 'bank', '53' => 'cash', '531' => 'cash',
    ];

    /** @var array<string, list<string>> */
    private const HEADERS = [
        'code' => ['code', 'compte', 'numero', 'numero de compte', 'n compte', 'n° compte', 'no compte'],
        'name' => ['intitule', 'libelle', 'nom', 'designation', 'intitule du compte', 'nom du compte'],
        'type' => ['type', 'nature', 'type de compte'],
        'category' => ['role', 'categorie', 'fonction'],
        'parent' => ['parent', 'compte parent', 'compte de rattachement', 'rattache a'],
        'group' => ['regroupement', 'groupe', 'compte de regroupement'],
        'active' => ['actif', 'active', 'statut', 'en service'],
    ];

    private const TYPE_LABELS = ['asset' => 'Actif', 'liability' => 'Passif', 'equity' => 'Capitaux', 'income' => 'Produit', 'expense' => 'Charge'];

    private const CATEGORY_LABELS = [
        'receivable' => 'Clients', 'payable' => 'Fournisseurs', 'bank' => 'Banque', 'cash' => 'Caisse',
        'vat_collected' => 'TVA collectée', 'vat_deductible' => 'TVA déductible',
    ];

    /**
     * Avec $update, un compte déjà présent est mis à jour (intitulé et statut actif) ; son type, son rôle et son parent ne changent jamais.
     *
     * @return array{created:int,updated:int,skipped:int,errors:list<array{line:int,code:string,message:string}>,preview:list<array{code:string,name:string,type:string}>,dry_run:bool}
     */
    public function import(Company $company, UploadedFile $file, bool $dryRun, bool $update = false): array
    {
        $rows = $this->readRows($file);
        [$columns, $start] = $this->detectColumns($rows);

        $existing = Account::withoutGlobalScopes()->where('company_id', $company->id)->get(['id', 'code', 'category', 'name', 'is_active']);
        $byCode = $existing->keyBy('code');
        $updates = [];
        $known = $existing->pluck('id', 'code')->all();          // code => id (ou 0 pour les comptes du fichier)
        $takenRoles = $existing->pluck('category')->filter()->flip()->all();

        $errors = [];
        $skipped = 0;
        $plan = [];
        $seen = [];

        foreach (array_slice($rows, $start, null, true) as $i => $row) {
            $line = $i + 1;
            $get = fn (string $key) => isset($columns[$key]) ? ($row[$columns[$key]] ?? null) : null;

            $code = $this->cleanCode($get('code'));
            $name = trim((string) ($get('name') ?? ''));
            if ($code === '' && $name === '') {
                continue;
            }
            if ($code === '' || ! preg_match('/^[A-Za-z0-9._-]{1,20}$/', $code)) {
                $errors[] = ['line' => $line, 'code' => $code, 'message' => 'Code invalide (20 caractères maximum : chiffres, lettres, point, tiret).'];

                continue;
            }
            if ($name === '' || mb_strlen($name) > 255) {
                $errors[] = ['line' => $line, 'code' => $code, 'message' => "Intitulé manquant ou trop long (255 caractères maximum)."];

                continue;
            }
            if (isset($seen[$code])) {
                $errors[] = ['line' => $line, 'code' => $code, 'message' => 'Code en double dans le fichier (ligne '.$seen[$code].').'];

                continue;
            }
            $seen[$code] = $line;

            if (isset($known[$code])) {
                $current = $byCode->get($code);
                $change = [];
                if ($update && $current !== null) {
                    if ($name !== $current->name) {
                        $change['name'] = $name;
                    }
                    $active = $this->activeFlag($get('active'));
                    if ($active !== null && $active !== (bool) $current->is_active) {
                        $change['is_active'] = $active;
                    }
                }
                if ($change === []) {
                    $skipped++;
                } else {
                    $updates[$current->id] = $change;
                }

                continue;
            }

            $type = $this->mapType($get('type'), $code);
            if ($type === null) {
                $errors[] = ['line' => $line, 'code' => $code, 'message' => 'Type inconnu ou indéterminé : indiquez Actif, Passif, Capitaux, Produit ou Charge.'];

                continue;
            }

            $category = null;
            $rawCategory = trim((string) ($get('category') ?? ''));
            if ($rawCategory !== '') {
                $category = self::CATEGORIES[$this->normalize($rawCategory)] ?? null;
                if ($category === null) {
                    $errors[] = ['line' => $line, 'code' => $code, 'message' => 'Rôle inconnu : Clients, Fournisseurs, Banque, Caisse, TVA collectée ou TVA déductible.'];

                    continue;
                }
            } elseif (isset(self::GUESS[$code]) && ! isset($takenRoles[self::GUESS[$code]])) {
                $category = self::GUESS[$code];
            }
            if ($category !== null) {
                $takenRoles[$category] = true;
            }

            $plan[$code] = [
                'line' => $line,
                'code' => $code,
                'name' => $name,
                'type' => $type,
                'category' => $category,
                'parent_code' => $this->cleanCode($get('parent')),
                'is_group' => $category === null && $this->truthy($get('group')),
            ];
            $known[$code] = 0;
        }

        // Le parent doit exister (déjà en base ou dans le fichier) ; sinon le plus long préfixe connu est retenu.
        ksort($plan, SORT_STRING);
        foreach ($plan as $code => &$item) {
            if ($item['parent_code'] !== '') {
                if (! isset($known[$item['parent_code']]) || $item['parent_code'] === (string) $code) {
                    $errors[] = ['line' => $item['line'], 'code' => $code, 'message' => 'Compte parent « '.$item['parent_code'].' » introuvable.'];
                    unset($plan[$code]);
                }

                continue;
            }
            for ($len = strlen($code) - 1; $len >= 1; $len--) {
                $prefix = substr($code, 0, $len);
                if (isset($known[$prefix])) {
                    $item['parent_code'] = $prefix;
                    break;
                }
            }
        }
        unset($item);

        $preview = array_map(fn ($p) => ['code' => $p['code'], 'name' => $p['name'], 'type' => $p['type']], array_slice(array_values($plan), 0, 15));
        usort($errors, fn ($a, $b) => $a['line'] <=> $b['line']);

        if ($dryRun || ($plan === [] && $updates === [])) {
            return ['created' => count($plan), 'updated' => count($updates), 'skipped' => $skipped, 'errors' => $errors, 'preview' => $preview, 'dry_run' => true];
        }

        DB::transaction(function () use ($company, $plan, $updates): void {
            foreach ($updates as $id => $change) {
                Account::withoutGlobalScopes()->where('company_id', $company->id)->whereKey($id)->update($change);
            }
            $ids = Account::withoutGlobalScopes()->where('company_id', $company->id)->pluck('id', 'code')->all();
            $parents = [];
            $createdIds = [];
            $pending = $plan;
            // Les parents sont créés avant leurs enfants, quel que soit l'ordre du fichier.
            while ($pending !== []) {
                $progress = false;
                foreach ($pending as $code => $item) {
                    $parentCode = $item['parent_code'];
                    if ($parentCode !== '' && ! isset($ids[$parentCode]) && isset($pending[$parentCode])) {
                        continue;
                    }
                    $parentId = $parentCode !== '' ? ($ids[$parentCode] ?? null) : null;
                    $account = Account::withoutGlobalScopes()->create([
                        'company_id' => $company->id,
                        'parent_id' => $parentId,
                        'code' => (string) $code,
                        'name' => $item['name'],
                        'type' => $item['type'],
                        'category' => $item['category'],
                        'is_group' => $item['is_group'],
                        'is_active' => true,
                    ]);
                    $ids[$code] = $account->id;
                    $createdIds[$account->id] = true;
                    if ($parentId !== null) {
                        $parents[$parentId] = true;
                    }
                    unset($pending[$code]);
                    $progress = true;
                }
                if (! $progress) {
                    throw new BusinessRuleException('Les comptes parents du fichier forment une boucle.', 'parent_loop');
                }
            }
            // Un compte créé qui reçoit des sous-comptes devient un compte de regroupement (sauf s'il a un rôle).
            $groupIds = array_values(array_intersect(array_keys($parents), array_keys($createdIds)));
            if ($groupIds !== []) {
                Account::withoutGlobalScopes()->whereIn('id', $groupIds)->whereNull('category')->update(['is_group' => true]);
            }
        });

        return ['created' => count($plan), 'updated' => count($updates), 'skipped' => $skipped, 'errors' => $errors, 'preview' => $preview, 'dry_run' => false];
    }

    /** Plan comptable de l'entreprise au format du modèle d'import : à modifier dans Excel puis à réimporter. @return list<list<string>> */
    public static function exportRows(Company $company): array
    {
        $accounts = Account::withoutGlobalScopes()->where('company_id', $company->id)->orderBy('code')->get();
        $codes = $accounts->pluck('code', 'id');

        $rows = [['Code', 'Intitulé', 'Type', 'Rôle', 'Compte parent', 'Regroupement', 'Actif']];
        foreach ($accounts->sort(fn ($a, $b) => strnatcmp((string) $a->code, (string) $b->code)) as $a) {
            $rows[] = [
                (string) $a->code,
                (string) $a->name,
                self::TYPE_LABELS[$a->type] ?? (string) $a->type,
                $a->category ? (self::CATEGORY_LABELS[$a->category] ?? '') : '',
                $a->parent_id ? (string) ($codes[$a->parent_id] ?? '') : '',
                $a->is_group ? 'oui' : 'non',
                $a->is_active ? 'oui' : 'non',
            ];
        }

        return $rows;
    }

    /** Oui/non lu dans la colonne Actif ; null si la cellule est vide ou incomprise. */
    private function activeFlag(mixed $value): ?bool
    {
        $v = $this->normalize((string) ($value ?? ''));
        if ($v === '') {
            return null;
        }
        if (in_array($v, ['oui', 'o', 'yes', 'y', '1', 'true', 'vrai', 'x', 'actif', 'active'], true)) {
            return true;
        }
        if (in_array($v, ['non', 'n', 'no', '0', 'false', 'faux', 'inactif', 'inactive'], true)) {
            return false;
        }

        return null;
    }

    /** Modèle Excel à remplir : en-têtes et quelques exemples. @return list<list<string>> */
    public static function templateRows(): array
    {
        return [
            ['Code', 'Intitulé', 'Type', 'Rôle', 'Compte parent', 'Regroupement', 'Actif'],
            ['411', 'Clients', 'Actif', 'Clients', '41', 'non', 'oui'],
            ['401', 'Fournisseurs', 'Passif', 'Fournisseurs', '40', 'non', 'oui'],
            ['512', 'Banque', 'Actif', 'Banque', '', 'non', 'oui'],
            ['706', 'Prestations de services', 'Produit', '', '', 'non', 'oui'],
            ['622', 'Honoraires', 'Charge', '', '', 'non', 'oui'],
        ];
    }

    /** @return list<list<mixed>> */
    private function readRows(UploadedFile $file): array
    {
        $ext = strtolower($file->getClientOriginalExtension());
        $path = $file->getRealPath();

        if ($ext === 'xlsx') {
            return Xlsx::read($path);
        }
        if (in_array($ext, ['csv', 'txt'], true)) {
            return $this->readCsv($path);
        }

        throw new BusinessRuleException('Format non pris en charge : utilisez un fichier Excel (.xlsx) ou CSV.', 'unsupported_format');
    }

    /** @return list<list<mixed>> */
    private function readCsv(string $path): array
    {
        $text = (string) file_get_contents($path, false, null, 0, 5_000_000);
        if (str_starts_with($text, "\xEF\xBB\xBF")) {
            $text = substr($text, 3);
        }
        if (! mb_check_encoding($text, 'UTF-8')) {
            $text = mb_convert_encoding($text, 'UTF-8', 'Windows-1252');
        }
        $firstLine = strtok($text, "\n") ?: '';
        $delimiter = collect([';', ',', "\t"])->sortByDesc(fn ($d) => substr_count($firstLine, $d))->first();

        $rows = [];
        foreach (preg_split('/\r\n|\n|\r/', $text) ?: [] as $line) {
            if (trim($line) === '') {
                $rows[] = [];

                continue;
            }
            $rows[] = str_getcsv($line, $delimiter, '"', '');
            if (count($rows) > self::MAX_ROWS + 1) {
                throw new BusinessRuleException('Le fichier contient trop de lignes (maximum '.self::MAX_ROWS.').', 'too_many_rows');
            }
        }

        return $rows;
    }

    /** @return array{0: array<string,int>, 1:int} colonnes par rôle, index de la première ligne de données */
    private function detectColumns(array $rows): array
    {
        $header = null;
        foreach ($rows as $i => $row) {
            if (array_filter($row, fn ($v) => trim((string) $v) !== '') !== []) {
                $header = [$i, $row];
                break;
            }
        }
        if ($header === null) {
            throw new BusinessRuleException('Le fichier est vide.', 'empty_file');
        }

        $columns = [];
        foreach ($header[1] as $index => $label) {
            $norm = $this->normalize((string) $label);
            foreach (self::HEADERS as $key => $names) {
                if (! isset($columns[$key]) && in_array($norm, $names, true)) {
                    $columns[$key] = $index;
                }
            }
        }

        if (isset($columns['code'], $columns['name'])) {
            return [$columns, $header[0] + 1];
        }

        // Pas d'en-têtes reconnus : colonne A = code, colonne B = intitulé, la ligne est une donnée.
        if (preg_match('/^[A-Za-z0-9._-]+$/', $this->cleanCode($header[1][0] ?? '')) && trim((string) ($header[1][1] ?? '')) !== ''
            && ctype_digit($this->cleanCode($header[1][0] ?? ''))) {
            return [['code' => 0, 'name' => 1, 'type' => 2, 'category' => 3], $header[0]];
        }

        throw new BusinessRuleException('Colonnes « Code » et « Intitulé » introuvables sur la première ligne. Téléchargez le modèle pour voir le format attendu.', 'missing_columns');
    }

    private function cleanCode(mixed $value): string
    {
        if (is_float($value) || is_int($value)) {
            $value = $value == (int) $value ? (string) (int) $value : (string) $value;
        }

        return preg_replace('/\s+/', '', trim((string) ($value ?? ''))) ?? '';
    }

    private function mapType(mixed $value, string $code): ?string
    {
        $raw = trim((string) ($value ?? ''));
        if ($raw !== '') {
            return self::TYPES[$this->normalize($raw)] ?? null;
        }

        return ctype_digit($code[0] ?? '') && $code[0] >= '1' && $code[0] <= '7' ? PcgMadagascar::typeFor($code) : null;
    }

    private function truthy(mixed $value): bool
    {
        return in_array($this->normalize((string) ($value ?? '')), ['oui', 'o', 'yes', 'y', '1', 'true', 'vrai', 'x'], true);
    }

    private function normalize(string $text): string
    {
        $text = mb_strtolower(trim($text));
        $text = strtr($text, ['é' => 'e', 'è' => 'e', 'ê' => 'e', 'ë' => 'e', 'à' => 'a', 'â' => 'a', 'î' => 'i', 'ï' => 'i', 'ô' => 'o', 'ù' => 'u', 'û' => 'u', 'ç' => 'c', '’' => "'"]);

        return preg_replace('/\s+/', ' ', $text) ?? $text;
    }
}
