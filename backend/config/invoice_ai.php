<?php

/**
 * Lecture automatique des factures par IA (PDF ou image).
 *
 * Les clés restent côté serveur (fichier .env) : elles ne sont jamais envoyées au navigateur.
 * INVOICE_AI_PROVIDER : « anthropic » (Claude) ou « gemini » (Google).
 */
return [
    'provider' => env('INVOICE_AI_PROVIDER', 'anthropic'),

    'max_file_kb' => (int) env('INVOICE_AI_MAX_FILE_KB', 10240),

    'timeout' => (int) env('INVOICE_AI_TIMEOUT', 90),

    // Chemin du fichier cacert.pem (Windows/WAMP sans certificats installés). Vide = réglage normal de PHP.
    'ca_bundle' => env('INVOICE_AI_CA_BUNDLE'),

    // true : n'utilise que IPv4 (corrige les « Connection timed out » sur certains réseaux Windows sans IPv6 fonctionnel).
    'force_ipv4' => (bool) env('INVOICE_AI_FORCE_IPV4', false),

    // Délai maximal pour établir la connexion, en secondes.
    'connect_timeout' => (int) env('INVOICE_AI_CONNECT_TIMEOUT', 20),

    'anthropic' => [
        'key' => env('ANTHROPIC_API_KEY'),
        'model' => env('ANTHROPIC_INVOICE_MODEL', 'claude-sonnet-5-5'),
        'url' => 'https://api.anthropic.com/v1/messages',
    ],

    'gemini' => [
        'key' => env('GEMINI_API_KEY'),
        'model' => env('GEMINI_INVOICE_MODEL', 'gemini-3.5-flash-lite'),
        'url' => 'https://generativelanguage.googleapis.com/v1beta/models',
    ],
];
