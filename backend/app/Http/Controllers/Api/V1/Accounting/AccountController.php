<?php

namespace App\Http\Controllers\Api\V1\Accounting;

use App\Http\Controllers\Controller;
use App\Http\Requests\AccountRequest;
use App\Http\Resources\AccountResource;
use App\Models\Account;
use App\Services\Accounting\AccountImporter;
use App\Services\Accounting\ChartOfAccountsLoader;
use App\Services\Accounting\ChartTemplates;
use App\Services\Accounting\CompanyAccountingBootstrap;
use App\Services\Audit\AuditLogger;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use App\Support\Xlsx;
use Illuminate\Validation\Rule;
use Symfony\Component\HttpFoundation\StreamedResponse;

class AccountController extends Controller
{
    public function __construct(private readonly AuditLogger $audit) {}

    public function index(Request $request): AnonymousResourceCollection
    {
        $this->authorize('accounts.view');

        $query = Account::query()
            ->with('parent')
                ->when(
        $request->filled('class'),
        fn ($q) => $q->where(
            'code',
            'like',
            $request->string('class')->value().'%'
        )
    )
            ->when($request->string('search')->trim()->value(), fn ($q, $term) => $q->where(
                fn ($w) => $w->where('code', 'like', $this->like($term))
                    ->orWhere('name', 'like', $this->like($term))
            ))
            ->when($request->filled('type'), fn ($q) => $q->where('type', $request->string('type')->value()))
            ->when($request->filled('category'), fn ($q) => $q->where('category', $request->string('category')->value()))
            ->when($request->filled('is_group'), fn ($q) => $q->where('is_group', $request->boolean('is_group')))
            ->when($request->filled('is_active'), fn ($q) => $q->where('is_active', $request->boolean('is_active')))
            ->orderBy('code');

        return $this->listResponse($request, $query, AccountResource::class);
    }

    public function store(AccountRequest $request): JsonResponse
    {
        $this->authorize('accounts.create');

        $account = Account::create(
            $request->validated() + ['company_id' => $request->user()->company_id]
        );

        $account->load('parent');

        $this->audit->log('account.created', $account, [
            'code' => $account->code,
            'parent_id' => $account->parent_id,
            'is_group' => $account->is_group,
        ]);

        return AccountResource::make($account)->response()->setStatusCode(201);
    }

    /** Référentiels de plan comptable proposés (PCG 2005 Madagascar, PCG France). */
    public function templates(): JsonResponse
    {
        $this->authorize('accounts.view');

        $data = [];
        foreach (ChartTemplates::all() as $key => $template) {
            $data[] = [
                'key' => $key,
                'label' => $template['label'],
                'description' => $template['description'],
                'account_count' => count(ChartTemplates::rows($key)),
            ];
        }

        return response()->json(['data' => $data]);
    }

    /** Charge (ou complète) le plan comptable avec le référentiel choisi, sans écraser les comptes existants. */
    public function loadPcg(Request $request, ChartOfAccountsLoader $loader, CompanyAccountingBootstrap $bootstrap): JsonResponse
    {
        $this->authorize('accounts.create');

        $template = $request->validate([
            'template' => ['nullable', Rule::in(array_keys(ChartTemplates::all()))],
        ])['template'] ?? ChartTemplates::DEFAULT;

        $company = $request->user()->company;
        $result = $loader->load($company, $template) + ['template' => $template, 'label' => ChartTemplates::label($template)];
        $bootstrap->ensurePaymentTerms($company);
        $bootstrap->ensureStarterProducts($company);

        $this->audit->log('account.pcg_loaded', $company, $result);

        return response()->json(['data' => $result]);
    }

    /** Exporte tout le plan comptable de l'entreprise en Excel (même format que l'import). */
    public function export(Request $request): StreamedResponse
    {
        $this->authorize('accounts.view');

        $path = Xlsx::write(AccountImporter::exportRows($request->user()->company), 'Plan comptable', [12, 44, 14, 16, 16, 14, 10]);
        $this->audit->log('account.exported', $request->user()->company, []);

        return response()->streamDownload(function () use ($path): void {
            readfile($path);
            @unlink($path);
        }, 'plan-comptable-'.now()->format('Y-m-d').'.xlsx', [
            'Content-Type' => 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        ]);
    }

    /** Modèle Excel à remplir pour importer des comptes. */
    public function importTemplate(): StreamedResponse
    {
        $this->authorize('accounts.create');

        $path = Xlsx::write(AccountImporter::templateRows(), 'Plan comptable', [12, 44, 14, 16, 16, 14, 10]);

        return response()->streamDownload(function () use ($path): void {
            readfile($path);
            @unlink($path);
        }, 'modele-import-plan-comptable.xlsx', [
            'Content-Type' => 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        ]);
    }

    /** Importe des comptes depuis Excel (.xlsx) ou CSV ; `dry_run` vérifie le fichier sans rien enregistrer. */
    public function import(Request $request, AccountImporter $importer): JsonResponse
    {
        $this->authorize('accounts.create');

        $data = $request->validate([
            'file' => ['required', 'file', 'max:5120'],
            'dry_run' => ['sometimes', 'boolean'],
            'update' => ['sometimes', 'boolean'],
        ], [
            'file.required' => 'Choisissez un fichier Excel ou CSV.',
            'file.max' => 'Le fichier ne doit pas dépasser 5 Mo.',
        ]);

        if ($request->boolean('update')) {
            $this->authorize('accounts.update');
        }

        $result = $importer->import($request->user()->company, $request->file('file'), $request->boolean('dry_run'), $request->boolean('update'));

        if (! $result['dry_run']) {
            $this->audit->log('account.imported', $request->user()->company, [
                'created' => $result['created'],
                'updated' => $result['updated'],
                'skipped' => $result['skipped'],
                'errors' => count($result['errors']),
            ]);
        }

        return response()->json(['data' => $result]);
    }

    public function show(Account $account): AccountResource
    {
        $this->authorize('accounts.view');

        $account->loadMissing('parent');

        return AccountResource::make($account);
    }

    public function update(AccountRequest $request, Account $account): AccountResource
    {
        $this->authorize('accounts.update');

        $account->fill($request->validated());
        $changed = array_keys($account->getDirty());
        $account->save();
        $account->load('parent');

        if ($changed !== []) {
            $this->audit->log('account.updated', $account, [
                'fields' => $changed,
            ]);
        }

        return AccountResource::make($account);
    }
}