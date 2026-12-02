<?php

namespace App\Services\Accounting\InvoiceAi;

interface InvoiceAiProvider
{
    /**
     * Envoie le document à l'IA et renvoie les champs lus (brut, à nettoyer par InvoiceExtraction::sanitize).
     *
     * @param  string  $bytes  contenu du fichier
     * @param  string  $mime  application/pdf, image/jpeg, image/png ou image/webp
     * @param  list<array{code:string,name:string}>  $accounts  comptes parmi lesquels l'IA choisit celui de chaque ligne
     * @return array<string, mixed>
     */
    public function extract(string $bytes, string $mime, string $type, array $accounts = []): array;
}
