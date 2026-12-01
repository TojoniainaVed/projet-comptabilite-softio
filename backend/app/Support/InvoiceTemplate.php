<?php

namespace App\Support;

/**
 * Modèle d'impression des factures d'une entreprise : valeurs par défaut, valeurs autorisées et nettoyage.
 * Seules des options connues sont acceptées : rien de ce qui est saisi n'est interprété comme du code.
 */
final class InvoiceTemplate
{
    public const OPTIONS = [
        'font' => ['arial', 'georgia', 'times', 'verdana', 'trebuchet', 'courier'],
        'font_size' => ['small', 'normal', 'large'],
        'header_style' => ['line', 'band', 'plain'],
        'logo_position' => ['left', 'center', 'right'],
        'page_border' => ['none', 'thin', 'thick', 'double'],
        'border_color' => ['accent', 'gray', 'black'],
        'corner' => ['square', 'rounded'],
        'table_style' => ['lines', 'grid', 'striped', 'minimal'],
    ];

    public const BOOLEANS = ['show_logo', 'show_barcode', 'show_notes', 'show_payment_term', 'show_payment_status'];

    public const TEXTS = ['title_customer' => 40, 'title_supplier' => 40, 'footer_text' => 200];

    public const DEFAULTS = [
        'accent_color' => '#16834A',
        'font' => 'arial',
        'font_size' => 'normal',
        'header_style' => 'line',
        'logo_position' => 'left',
        'page_border' => 'none',
        'border_color' => 'accent',
        'corner' => 'square',
        'table_style' => 'lines',
        'show_logo' => true,
        'show_barcode' => true,
        'show_notes' => true,
        'show_payment_term' => true,
        'show_payment_status' => true,
        'title_customer' => 'FACTURE CLIENT',
        'title_supplier' => 'FACTURE FOURNISSEUR',
        'footer_text' => 'Document généré par Softio',
    ];

    /** Modèle complet : valeurs enregistrées, complétées par les valeurs par défaut. @return array<string, mixed> */
    public static function resolve(?array $stored): array
    {
        return self::sanitize($stored ?? []) + self::DEFAULTS;
    }

    /** Ne garde que les clés connues avec des valeurs valides. @return array<string, mixed> */
    public static function sanitize(array $input): array
    {
        $out = [];

        if (isset($input['accent_color']) && is_string($input['accent_color'])
            && preg_match('/^#[0-9A-Fa-f]{6}$/', $input['accent_color'])) {
            $out['accent_color'] = strtoupper($input['accent_color']);
        }
        foreach (self::OPTIONS as $key => $allowed) {
            if (isset($input[$key]) && in_array($input[$key], $allowed, true)) {
                $out[$key] = $input[$key];
            }
        }
        foreach (self::BOOLEANS as $key) {
            if (isset($input[$key]) && is_bool($input[$key])) {
                $out[$key] = $input[$key];
            }
        }
        foreach (self::TEXTS as $key => $max) {
            if (isset($input[$key]) && is_string($input[$key])) {
                $text = mb_substr(trim(strip_tags($input[$key])), 0, $max);
                // Un titre vide retombe sur le titre par défaut ; seul le pied de page peut être vidé.
                if ($text !== '' || $key === 'footer_text') {
                    $out[$key] = $text;
                }
            }
        }

        return $out;
    }
}
