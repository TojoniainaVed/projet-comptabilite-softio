<?php

namespace App\Http\Controllers\Api\V1\Accounting;

use App\Http\Controllers\Controller;
use App\Models\Account;
use App\Services\Audit\AuditLogger;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/** Marquage des comptes de charges dont une part n'est pas déductible fiscalement. */
class NonDeductibleController extends Controller
{
    public function __construct(private readonly AuditLogger $audit) {}

    public function index(Request $request): JsonResponse
    {
        $this->authorize('accounts.view');

        $rows = Account::withoutGlobalScopes()
            ->where('company_id', $request->user()->company_id)
            ->where('type', 'expense')->where('is_group', false)->where('is_active', true)
            ->orderBy('code')->get(['id', 'code', 'name', 'non_deductible_percent']);

        return response()->json(['data' => $rows->map(fn ($a) => [
            'id' => $a->id,
            'code' => (string) $a->code,
            'name' => (string) $a->name,
            'percent' => number_format((float) $a->non_deductible_percent, 2, '.', ''),
        ])->values()]);
    }

    public function update(Request $request): JsonResponse
    {
        $this->authorize('accounts.update');

        $data = $request->validate([
            'items' => ['required', 'array', 'max:500'],
            'items.*.id' => ['required', 'integer'],
            'items.*.percent' => ['required', 'numeric', 'between:0,100'],
        ], [
            'items.*.percent.between' => 'Le pourcentage doit être compris entre 0 et 100.',
            'items.*.percent.numeric' => 'Le pourcentage doit être un nombre.',
        ]);

        $companyId = $request->user()->company_id;
        $changed = 0;
        DB::transaction(function () use ($data, $companyId, &$changed): void {
            foreach ($data['items'] as $item) {
                $changed += Account::withoutGlobalScopes()
                    ->where('company_id', $companyId)->where('type', 'expense')->whereKey((int) $item['id'])
                    ->update(['non_deductible_percent' => round((float) $item['percent'], 2)]);
            }
        });

        $this->audit->log('account.non_deductible_updated', $request->user()->company, ['accounts' => $changed]);

        return response()->json(['data' => ['updated' => $changed]]);
    }
}
