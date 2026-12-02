<?php

namespace App\Http\Controllers\Api\V1\Accounting;

use App\Exceptions\BusinessRuleException;
use App\Http\Controllers\Controller;
use App\Models\Invoice;
use App\Services\Accounting\InvoiceScanner;
use App\Services\Audit\AuditLogger;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Symfony\Component\HttpFoundation\StreamedResponse;

/** Document d'origine d'une facture (PDF ou image) : justificatif conservé dans un espace privé, par entreprise. */
class InvoiceDocumentController extends Controller
{
    private const EXTENSIONS = [
        'application/pdf' => 'pdf',
        'image/jpeg' => 'jpg',
        'image/png' => 'png',
        'image/webp' => 'webp',
    ];

    public function __construct(private readonly AuditLogger $audit) {}

    public function store(Request $request, Invoice $invoice): JsonResponse
    {
        $this->authorize('update', $invoice);
        $this->ensureDraft($invoice);

        $request->validate([
            'file' => ['required', 'file', 'mimes:pdf,jpg,jpeg,png,webp', 'max:'.(int) config('invoice_ai.max_file_kb')],
        ], [
            'file.required' => 'Choisissez un document (PDF ou image).',
            'file.mimes' => 'Format non pris en charge : envoyez un PDF ou une image (JPG, PNG, WEBP).',
            'file.max' => 'Le fichier est trop volumineux (maximum '.(int) (config('invoice_ai.max_file_kb') / 1024).' Mo).',
        ]);

        $file = $request->file('file');
        $mime = (string) $file->getMimeType();
        if (! in_array($mime, InvoiceScanner::MIMES, true)) {
            throw new BusinessRuleException('Format non pris en charge : envoyez un PDF ou une image (JPG, PNG, WEBP).', 'unsupported_format');
        }

        // Nom de stockage aléatoire : le nom d'origine n'est conservé qu'à titre d'affichage.
        $path = Storage::disk('local')->putFileAs(
            'invoice-documents/'.$invoice->company_id,
            $file,
            (string) Str::uuid().'.'.self::EXTENSIONS[$mime],
        );
        if ($path === false) {
            throw new BusinessRuleException("Le document n'a pas pu être enregistré.", 'document_store_failed');
        }

        $this->deleteStored($invoice);
        $invoice->forceFill([
            'document_path' => $path,
            'document_name' => Str::limit(preg_replace('/[\x00-\x1F\x7F\/\\\\]+/', ' ', $file->getClientOriginalName()) ?: 'facture', 200, ''),
            'document_mime' => $mime,
            'document_size' => (int) $file->getSize(),
        ])->save();

        $this->audit->log('invoice.document_attached', $invoice, ['mime' => $mime, 'size' => $invoice->document_size]);

        return response()->json(['data' => $this->describe($invoice)], 201);
    }

    public function show(Invoice $invoice): StreamedResponse
    {
        $this->authorize('view', $invoice);

        if (! $invoice->document_path || ! Storage::disk('local')->exists($invoice->document_path)) {
            abort(404, 'Aucun document rattaché à cette facture.');
        }

        return Storage::disk('local')->response($invoice->document_path, $invoice->document_name, [
            'Content-Type' => $invoice->document_mime,
            'Content-Disposition' => 'inline; filename="'.addcslashes(Str::ascii((string) $invoice->document_name), '"\\').'"',
            'X-Content-Type-Options' => 'nosniff',
            'Cache-Control' => 'private, no-store',
        ]);
    }

    public function destroy(Invoice $invoice): JsonResponse
    {
        $this->authorize('update', $invoice);
        $this->ensureDraft($invoice);

        $this->deleteStored($invoice);
        $invoice->forceFill(['document_path' => null, 'document_name' => null, 'document_mime' => null, 'document_size' => null])->save();
        $this->audit->log('invoice.document_removed', $invoice, []);

        return response()->json(['data' => null]);
    }

    /** @return array{name:?string,mime:?string,size:?int} */
    private function describe(Invoice $invoice): array
    {
        return ['name' => $invoice->document_name, 'mime' => $invoice->document_mime, 'size' => $invoice->document_size];
    }

    private function ensureDraft(Invoice $invoice): void
    {
        if ($invoice->status !== Invoice::STATUS_DRAFT) {
            throw new BusinessRuleException('Le document ne peut être modifié que sur une facture brouillon.', 'invoice_not_draft');
        }
    }

    private function deleteStored(Invoice $invoice): void
    {
        if ($invoice->document_path) {
            Storage::disk('local')->delete($invoice->document_path);
        }
    }
}
