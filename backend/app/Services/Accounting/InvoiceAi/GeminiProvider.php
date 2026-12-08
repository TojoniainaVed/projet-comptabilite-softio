<?php

namespace App\Services\Accounting\InvoiceAi;

use App\Exceptions\BusinessRuleException;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\Http;

/** Lecture de facture par Gemini (Google AI Studio), réponse JSON. */
class GeminiProvider implements InvoiceAiProvider
{
    public function extract(string $bytes, string $mime, string $type, array $accounts = []): array
    {
        $key = config('invoice_ai.gemini.key');
        if (! $key) {
            throw new BusinessRuleException("La lecture IA n'est pas configurée : ajoutez GEMINI_API_KEY dans le fichier .env du backend.", 'ai_not_configured');
        }

        $model = (string) config('invoice_ai.gemini.model');
        $http = Http::withHeaders(['x-goog-api-key' => $key])
            ->timeout((int) config('invoice_ai.timeout'))
            ->acceptJson();
        $http = $http->withOptions(InvoiceExtraction::httpOptions());
        try {
            $response = $http->post(rtrim((string) config('invoice_ai.gemini.url'), '/').'/'.rawurlencode($model).':generateContent', self::payload($bytes, $mime, $type, $accounts));
        } catch (ConnectionException) {
            throw new BusinessRuleException("La connexion au service d'IA a échoué ou a dépassé le délai. Vérifiez votre connexion Internet puis réessayez ; si le problème persiste, ajoutez INVOICE_AI_FORCE_IPV4=true dans le fichier .env du backend.", 'ai_unreachable');
        }

        if ($response->failed()) {
            throw new BusinessRuleException(self::errorMessage($response->status(), (string) ($response->json('error.message') ?? '')), 'ai_request_failed');
        }

        return self::parse($response->json() ?? []);
    }

    /** @return array<string, mixed> */
    public static function payload(string $bytes, string $mime, string $type, array $accounts = []): array
    {
        $shape = json_encode(InvoiceExtraction::schema(), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);

        return [
            'contents' => [[
                'role' => 'user',
                'parts' => [
                    ['inline_data' => ['mime_type' => $mime, 'data' => base64_encode($bytes)]],
                    ['text' => InvoiceExtraction::prompt($type, $accounts)."\n\nRéponds par un unique objet JSON conforme à ce schéma JSON :\n".$shape],
                ],
            ]],
            'generationConfig' => ['responseMimeType' => 'application/json', 'temperature' => 0],
        ];
    }

    /** @return array<string, mixed> */
    public static function parse(array $body): array
    {
        $text = '';
        foreach ($body['candidates'][0]['content']['parts'] ?? [] as $part) {
            $text .= (string) ($part['text'] ?? '');
        }
        $text = trim(preg_replace('/^```(?:json)?\s*|\s*```$/i', '', trim($text)) ?? '');
        $data = json_decode($text, true);

        if (! is_array($data)) {
            throw new BusinessRuleException("L'IA n'a pas renvoyé de résultat exploitable. Réessayez avec un document plus net.", 'ai_bad_response');
        }

        // Certaines réponses sont une liste d'un seul objet.
        return array_is_list($data) && isset($data[0]) && is_array($data[0]) ? $data[0] : $data;
    }

    public static function errorMessage(int $status, string $detail = ''): string
    {
        return match (true) {
            $status === 400 => "La demande a été refusée par l'IA (fichier ou modèle non pris en charge). Vérifiez GEMINI_INVOICE_MODEL dans .env.",
            $status === 401, $status === 403 => 'La clé GEMINI_API_KEY est refusée : vérifiez-la dans le fichier .env.',
            $status === 429 => "Limite d'utilisation gratuite atteinte. Réessayez dans une minute.",
            $status >= 500 => "Le service d'IA est momentanément indisponible. Réessayez plus tard.",
            default => "La lecture IA a échoué (code $status)".($detail !== '' ? ' : '.mb_substr(preg_replace('/\s+/', ' ', $detail) ?? '', 0, 300) : '.'),
        };
    }
}
