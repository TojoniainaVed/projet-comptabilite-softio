<?php

namespace App\Http\Controllers\Api\V1\Accounting;

use App\Http\Controllers\Controller;
use App\Services\Accounting\Reports\AnnualAccountsReports;
use App\Services\Accounting\Reports\AssetLoanReports;
use App\Services\Accounting\Reports\LedgerReports;
use App\Services\Accounting\Reports\PartnerReports;
use App\Services\Accounting\Reports\TaxReports;
use App\Services\Audit\AuditLogger;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * États présentés sous forme de tableau générique (écran, CSV et impression partagent le même format).
 * Route : GET /reports/statements/{slug}. Permission : reports.view.
 */
class StatementReportController extends Controller
{
    public function __construct(
        private readonly AnnualAccountsReports $annual,
        private readonly LedgerReports $ledgers,
        private readonly AssetLoanReports $assetLoan,
        private readonly PartnerReports $partners,
        private readonly TaxReports $taxes,
        private readonly AuditLogger $audit,
    ) {}

    public function show(Request $request, string $slug): JsonResponse
    {
        $this->authorize('reports.view');

        $data = $request->validate([
            'from' => ['nullable', 'date'],
            'to' => ['nullable', 'date', 'after_or_equal:from'],
            'as_of' => ['nullable', 'date'],
            'class' => ['nullable', 'in:1,2,3,4,5,6,7'],
            'year' => ['nullable', 'integer', 'between:1990,2100'],
            'partner_type' => ['nullable', 'in:customer,supplier'],
            'partner_id' => ['nullable', 'integer'],
            'export' => ['nullable', 'boolean'],
        ]);

        $company = $request->user()->company_id;
        $year = (int) now()->format('Y');
        $from = $data['from'] ?? "$year-01-01";
        $to = $data['to'] ?? "$year-12-31";

        $report = match ($slug) {
            'balance-sheet' => $this->annual->balanceSheet($company, $data['as_of'] ?? $to),
            'income-statement' => $this->annual->incomeStatement($company, $from, $to),
            'cash-flow' => $this->annual->cashFlow($company, $from, $to),
            'trial-balance' => $this->ledgers->trialBalance($company, $data['from'] ?? null, $data['to'] ?? null),
            'general-ledger' => $this->ledgers->generalLedger($company, $data['from'] ?? null, $data['to'] ?? null, $data['class'] ?? null),
            'depreciation' => $this->assetLoan->depreciation(isset($data['year']) ? (int) $data['year'] : null),
            'loans' => $this->assetLoan->loans(),
            'partner-ledger' => $this->partners->ledger($company, $data['partner_type'] ?? 'customer', isset($data['partner_id']) ? (int) $data['partner_id'] : null, $data['from'] ?? null, $data['to'] ?? null),
            'customer-statement' => $this->partners->ledger($company, 'customer', isset($data['partner_id']) ? (int) $data['partner_id'] : abort(422, 'Choisissez un client.'), $data['from'] ?? null, $data['to'] ?? null, true),
            'receivables-aging' => $this->partners->aging($company, 'customer', $data['as_of'] ?? null),
            'payables-aging' => $this->partners->aging($company, 'supplier', $data['as_of'] ?? null),
            'vat-return' => $this->taxes->vatReturn($company, $from, $to),
            'non-deductible' => $this->taxes->nonDeductible($company, $from, $to),
            default => abort(404, 'État introuvable.'),
        };

        if ($request->boolean('export')) {
            $this->authorize('reports.export');
            $this->audit->log('report.exported', null, ['report' => $slug]);
        }

        return response()->json(['data' => $report]);
    }
}
