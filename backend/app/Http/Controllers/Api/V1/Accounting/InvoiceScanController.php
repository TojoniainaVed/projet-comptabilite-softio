<?php

namespace App\Http\Controllers\Api\V1\Accounting;

use App\Http\Controllers\Controller;
use App\Models\Invoice;
use App\Services\Accounting\InvoiceScanner;
use App\Services\Audit\AuditLogger;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

/** Lecture automatique d'une facture (PDF ou image) par IA, pour pré-remplir le formulaire de facture. */
class InvoiceScanController extends Controller
{
    public function __construct(private readonly InvoiceScanner $scanner, private readonly AuditLogger $audit) {}

    public function __invoke(Request $request): JsonResponse
    {
        $this->authorize('create', Invoice::class);

        $data = $request->validate([
            'file' => ['required', 'file', 'mimes:pdf,jpg,jpeg,png,webp', 'max:'.(int) config('invoice_ai.max_file_kb')],
            'type' => ['required', Rule::in([Invoice::TYPE_CUSTOMER, Invoice::TYPE_SUPPLIER])],
        ], [
            'file.required' => 'Choisissez une facture à lire (PDF ou image).',
            'file.mimes' => 'Format non pris en charge : envoyez un PDF ou une image (JPG, PNG, WEBP).',
            'file.max' => 'Le fichier est trop volumineux (maximum '.(int) (config('invoice_ai.max_file_kb') / 1024).' Mo).',
        ]);

        $result = $this->scanner->scan($request->file('file'), $data['type']);

        // Seules des informations techniques sont tracées : ni le contenu du document, ni les montants.
        $this->audit->log('invoice.scanned', $request->user()->company, [
            'type' => $data['type'],
            'provider' => $result['provider'],
            'quality' => $result['quality']['level'],
        ]);

        return response()->json(['data' => $result]);
    }
}
