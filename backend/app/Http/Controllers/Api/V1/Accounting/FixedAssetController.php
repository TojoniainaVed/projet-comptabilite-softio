<?php

namespace App\Http\Controllers\Api\V1\Accounting;

use App\Exceptions\BusinessRuleException;
use App\Http\Controllers\Controller;
use App\Models\Account;
use App\Models\FixedAsset;
use App\Services\Accounting\AssetLoanService;
use App\Services\Audit\AuditLogger;
use App\Support\Money;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/** Immobilisations. Lecture : entries.view ; saisie et comptabilisation : entries.create. */
class FixedAssetController extends Controller
{
    public function __construct(
        private readonly AssetLoanService $service,
        private readonly AuditLogger $audit,
    ) {}

    public function index(): JsonResponse
    {
        $this->authorize('entries.view');

        $assets = FixedAsset::query()->with(['assetAccount', 'depreciationAccount', 'expenseAccount', 'postings'])
            ->orderBy('name')->get();

        return response()->json(['data' => $assets->map(fn (FixedAsset $a) => $this->present($a))->values()]);
    }

    public function store(Request $request): JsonResponse
    {
        $this->authorize('entries.create');

        $data = $this->validated($request);
        $asset = FixedAsset::create($data + ['company_id' => $request->user()->company_id, 'is_active' => true]);
        $this->audit->log('fixed_asset.created', $asset, ['name' => $asset->name]);

        return response()->json(['data' => $this->present($asset->load(['assetAccount', 'depreciationAccount', 'expenseAccount', 'postings']))], 201);
    }

    public function update(Request $request, FixedAsset $fixedAsset): JsonResponse
    {
        $this->authorize('entries.create');

        if ($fixedAsset->postings()->exists()) {
            // Des dotations sont déjà dans les écritures : seuls le nom et l'état restent modifiables.
            $fixedAsset->fill($request->validate([
                'name' => ['sometimes', 'required', 'string', 'max:150'],
                'is_active' => ['sometimes', 'boolean'],
            ]));
        } else {
            $fixedAsset->fill($this->validated($request) + $request->validate(['is_active' => ['sometimes', 'boolean']]));
        }
        $fixedAsset->save();
        $this->audit->log('fixed_asset.updated', $fixedAsset, []);

        return response()->json(['data' => $this->present($fixedAsset->load(['assetAccount', 'depreciationAccount', 'expenseAccount', 'postings']))]);
    }

    public function postDepreciation(Request $request, FixedAsset $fixedAsset, int $year): JsonResponse
    {
        $this->authorize('entries.create');

        $this->service->postDepreciation($fixedAsset, $year, $request->user());

        return response()->json(['data' => $this->present($fixedAsset->fresh(['assetAccount', 'depreciationAccount', 'expenseAccount', 'postings']))]);
    }

    /** @return array<string, mixed> */
    private function validated(Request $request): array
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:150'],
            'in_service_date' => ['required', 'date'],
            'cost' => ['required', 'numeric', 'decimal:0,2', 'gt:0', 'max:9999999999999'],
            'residual_value' => ['required', 'numeric', 'decimal:0,2', 'min:0'],
            'duration_years' => ['required', 'integer', 'between:1,50'],
            'asset_account_id' => ['required', 'integer'],
            'depreciation_account_id' => ['required', 'integer'],
            'expense_account_id' => ['required', 'integer'],
        ]);

        if (Money::toCents($data['residual_value']) >= Money::toCents($data['cost'])) {
            throw new BusinessRuleException('La valeur résiduelle doit être inférieure à la valeur d\'acquisition.', 'invalid_residual');
        }
        $this->assertAccount((int) $data['asset_account_id'], '2', ['28', '29'], 'Le compte du bien doit être une immobilisation (classe 2) hors amortissements.');
        $this->assertAccount((int) $data['depreciation_account_id'], '28', [], 'Le compte d\'amortissement doit commencer par 28.');
        $this->assertAccount((int) $data['expense_account_id'], '68', [], 'Le compte de dotation doit commencer par 68.');

        return $data;
    }

    /** @param  list<string>  $excluded */
    private function assertAccount(int $id, string $prefix, array $excluded, string $message): void
    {
        $account = Account::query()->where('is_active', true)->where('is_group', false)->find($id);
        $ok = $account !== null && str_starts_with($account->code, $prefix);
        foreach ($excluded as $x) {
            $ok = $ok && ! str_starts_with($account?->code ?? '', $x);
        }
        if (! $ok) {
            throw new BusinessRuleException($message, 'invalid_account');
        }
    }

    /** @return array<string, mixed> */
    private function present(FixedAsset $a): array
    {
        $posted = $a->postings->keyBy('year');
        $acc = fn ($x) => $x ? ['id' => $x->id, 'code' => $x->code, 'name' => $x->name] : null;

        return [
            'id' => $a->id,
            'name' => $a->name,
            'in_service_date' => $a->in_service_date->toDateString(),
            'cost' => $a->cost,
            'residual_value' => $a->residual_value,
            'duration_years' => $a->duration_years,
            'asset_account' => $acc($a->assetAccount),
            'depreciation_account' => $acc($a->depreciationAccount),
            'expense_account' => $acc($a->expenseAccount),
            'asset_account_id' => $a->asset_account_id,
            'depreciation_account_id' => $a->depreciation_account_id,
            'expense_account_id' => $a->expense_account_id,
            'is_active' => $a->is_active,
            'locked' => $a->postings->isNotEmpty(),
            'plan' => collect($this->service->depreciationPlan($a))->map(fn (array $r) => [
                'year' => $r['year'],
                'months' => $r['months'],
                'amount' => Money::fromCents($r['amount']),
                'cumulative' => Money::fromCents($r['cumulative']),
                'net' => Money::fromCents($r['net']),
                'posted' => $posted->has($r['year']),
            ])->values(),
        ];
    }
}
