<?php

namespace App\Http\Controllers\Api\V1\Accounting;

use App\Exceptions\BusinessRuleException;
use App\Http\Controllers\Controller;
use App\Models\Account;
use App\Models\Loan;
use App\Services\Accounting\AssetLoanService;
use App\Services\Audit\AuditLogger;
use App\Support\Money;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

/** Emprunts. Lecture : entries.view ; saisie et comptabilisation : entries.create. */
class LoanController extends Controller
{
    public function __construct(
        private readonly AssetLoanService $service,
        private readonly AuditLogger $audit,
    ) {}

    public function index(): JsonResponse
    {
        $this->authorize('entries.view');

        $loans = Loan::query()->with(['bankAccount', 'loanAccount', 'interestAccount', 'postings'])->orderByDesc('start_date')->get();

        return response()->json(['data' => $loans->map(fn (Loan $l) => $this->present($l))->values()]);
    }

    public function store(Request $request): JsonResponse
    {
        $this->authorize('entries.create');

        $loan = Loan::create($this->validated($request) + ['company_id' => $request->user()->company_id, 'is_active' => true]);
        $this->audit->log('loan.created', $loan, ['lender' => $loan->lender_name]);

        return response()->json(['data' => $this->present($loan->load(['bankAccount', 'loanAccount', 'interestAccount', 'postings']))], 201);
    }

    public function update(Request $request, Loan $loan): JsonResponse
    {
        $this->authorize('entries.create');

        // Un emprunt dont une écriture existe ne change plus de conditions : seul son état reste modifiable.
        $loan->fill($loan->postings()->exists()
            ? $request->validate(['is_active' => ['sometimes', 'boolean']])
            : $this->validated($request) + $request->validate(['is_active' => ['sometimes', 'boolean']]));
        $loan->save();
        $this->audit->log('loan.updated', $loan, []);

        return response()->json(['data' => $this->present($loan->load(['bankAccount', 'loanAccount', 'interestAccount', 'postings']))]);
    }

    public function postStep(Request $request, Loan $loan, int $no): JsonResponse
    {
        $this->authorize('entries.create');

        $this->service->postLoanStep($loan, $no, $request->user());

        return response()->json(['data' => $this->present($loan->fresh(['bankAccount', 'loanAccount', 'interestAccount', 'postings']))]);
    }

    /** @return array<string, mixed> */
    private function validated(Request $request): array
    {
        $company = $request->user()->company_id;
        $data = $request->validate([
            'lender_name' => ['required', 'string', 'max:150'],
            'principal' => ['required', 'numeric', 'decimal:0,2', 'gt:0', 'max:9999999999999'],
            'annual_rate' => ['required', 'numeric', 'between:0,100'],
            'term_months' => ['required', 'integer', 'between:1,600'],
            'start_date' => ['required', 'date'],
            'repayment_type' => ['required', Rule::in(Loan::TYPES)],
            'bank_account_id' => ['required', 'integer', Rule::exists('bank_accounts', 'id')->where('company_id', $company)],
            'loan_account_id' => ['required', 'integer'],
            'interest_account_id' => ['required', 'integer'],
        ]);

        foreach (['loan_account_id' => ['16', 'Le compte d\'emprunt doit commencer par 16.'], 'interest_account_id' => ['66', 'Le compte d\'intérêts doit commencer par 66.']] as $key => [$prefix, $message]) {
            $account = Account::query()->where('is_active', true)->where('is_group', false)->find($data[$key]);
            if ($account === null || ! str_starts_with($account->code, $prefix)) {
                throw new BusinessRuleException($message, 'invalid_account');
            }
        }

        return $data;
    }

    /** @return array<string, mixed> */
    private function present(Loan $l): array
    {
        $done = $l->postings->pluck('installment_no')->map(fn ($n) => (int) $n)->all();
        $plan = collect($this->service->loanPlan($l))->map(fn (array $r) => [
            'no' => $r['no'],
            'date' => $r['date'],
            'payment' => Money::fromCents($r['payment']),
            'principal' => Money::fromCents($r['principal']),
            'interest' => Money::fromCents($r['interest']),
            'balance' => Money::fromCents($r['balance']),
            'posted' => in_array($r['no'], $done, true),
        ])->values();
        $acc = fn ($x) => $x ? ['id' => $x->id, 'code' => $x->code, 'name' => $x->name] : null;

        return [
            'id' => $l->id,
            'lender_name' => $l->lender_name,
            'principal' => $l->principal,
            'annual_rate' => $l->annual_rate,
            'term_months' => $l->term_months,
            'start_date' => $l->start_date->toDateString(),
            'repayment_type' => $l->repayment_type,
            'bank_account' => $l->bankAccount ? ['id' => $l->bankAccount->id, 'bank_name' => $l->bankAccount->bank_name, 'account_number_masked' => $l->bankAccount->masked()] : null,
            'bank_account_id' => $l->bank_account_id,
            'loan_account' => $acc($l->loanAccount),
            'interest_account' => $acc($l->interestAccount),
            'loan_account_id' => $l->loan_account_id,
            'interest_account_id' => $l->interest_account_id,
            'is_active' => $l->is_active,
            'locked' => $l->postings->isNotEmpty(),
            'disbursement_posted' => in_array(0, $done, true),
            'plan' => $plan,
        ];
    }
}
