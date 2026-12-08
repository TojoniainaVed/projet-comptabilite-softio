<?php

namespace App\Services\Accounting\InvoiceAi;

use App\Exceptions\BusinessRuleException;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\Http;

/** Lecture de facture par Claude (API Messages, PDF et images, réponse forcée via un outil). */
class AnthropicProvider implements InvoiceAiProvider
{
    public function extract(string $bytes, string $mime, string $type, array $accounts = []): array
    {
        $key = config('invoice_ai.anthropic.key');
        if (! $key) {
            throw new BusinessRuleException("La lecture IA n'est pas configurée : ajoutez ANTHROPIC_API_KEY dans le fichier .env du backend.", 'ai_not_configured');
        }

        $http = Http::withHeaders(['x-api-key' => $key, 'anthropic-version' => '2023-06-01'])
            ->timeout((int) config('invoice_ai.timeout'))
            ->acceptJson();
        $http = $http->withOptions(InvoiceExtraction::httpOptions());
        try {
            $response = $http->post(config('invoice_ai.anthropic.url'), self::payload($bytes, $mime, $type, (string) config('invoice_ai.anthropic.model'), $accounts));
        } catch (ConnectionException) {
            throw new BusinessRuleException("La connexion au service d'IA a échoué ou a dépassé le délai. Vérifiez votre connexion Internet puis réessayez ; si le problème persiste, ajoutez INVOICE_AI_FORCE_IPV4=true dans le fichier .env du backend.", 'ai_unreachable');
        }

        if ($response->failed()) {
            throw new BusinessRuleException(self::errorMessage($response->status(), (string) ($response->json('error.message') ?? '')), 'ai_request_failed');
        }

        return self::parse($response->json() ?? []);
    }

    /** @return array<string, mixed> */
    public static function payload(string $bytes, string $mime, string $type, string $model, array $accounts = []): array
    {
        $source = ['type' => 'base64', 'media_type' => $mime, 'data' => base64_encode($bytes)];

        return [
            'model' => $model,
            'max_tokens' => 4096,
            'tools' => [[
                'name' => 'enregistrer_facture',
                'description' => 'Enregistre les informations lues sur la facture.',
                'input_schema' => InvoiceExtraction::schema(),
            ]],
            'tool_choice' => ['type' => 'tool', 'name' => 'enregistrer_facture'],
            'messages' => [[
                'role' => 'user',
                'content' => [
                    ['type' => $mime === 'application/pdf' ? 'document' : 'image', 'source' => $source],
                    ['type' => 'text', 'text' => InvoiceExtraction::prompt($type, $accounts)],
                ],
            ]],
        ];
    }

    /** @return array<string, mixed> */
    public static function parse(array $body): array
    {
        foreach ($body['content'] ?? [] as $block) {
            if (($block['type'] ?? null) === 'tool_use' && is_array($block['input'] ?? null)) {
                return $block['input'];
            }
        }

        throw new BusinessRuleException("L'IA n'a pas renvoyé de résultat exploitable. Réessayez avec un document plus net.", 'ai_bad_response');
    }

    public static function errorMessage(int $status, string $detail = ''): string
    {
        return match (true) {
            $status === 401, $status === 403 => "La clé ANTHROPIC_API_KEY est refusée : vérifiez-la dans le fichier .env.",
            $status === 429 => "Trop de demandes envoyées à l'IA, ou crédit épuisé. Réessayez dans un instant.",
            $status === 413 => 'Le fichier est trop volumineux pour être lu par l\'IA.',
            $status >= 500 => "Le service d'IA est momentanément indisponible. Réessayez plus tard.",
            default => "La lecture IA a échoué (code $status)".($detail !== '' ? ' : '.mb_substr(preg_replace('/\s+/', ' ', $detail) ?? '', 0, 300) : '.'),
        };
    }
}
