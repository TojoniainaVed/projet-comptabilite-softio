<?php

namespace App\Http\Controllers\Api\V1\Accounting;

use App\Http\Controllers\Controller;
use App\Http\Resources\BankAccountResource;
use App\Models\BankAccount;
use App\Services\Accounting\BankAccountService;
use App\Services\Accounting\TreasuryBalance;
use App\Services\Audit\AuditLogger;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/** Comptes bancaires de l'entreprise. Lecture : payments.view ; création et modification : payments.create. */
class BankAccountController extends Controller
{
    public function __construct(
        private readonly BankAccountService $service,
        private readonly AuditLogger $audit,
    ) {}

    public function index(Request $request): JsonResponse
    {
        $this->authorize('payments.view');

        $banks = BankAccount::query()
            ->with('account')
            ->when($request->has('is_active'), fn ($q) => $q->where('is_active', $request->boolean('is_active')))
            ->orderBy('bank_name')->orderBy('id')->get();

        $balances = TreasuryBalance::centsFor($request->user()->company_id, $banks->pluck('account_id')->all());
        foreach ($banks as $bank) {
            $bank->balance_cents = $balances[$bank->account_id] ?? 0;
        }

        return response()->json(['data' => BankAccountResource::collection($banks)->resolve($request)]);
    }

    public function store(Request $request): JsonResponse
    {
        $this->authorize('payments.create');

        $data = $request->validate([
            'bank_name' => ['required', 'string', 'max:100'],
            'holder_name' => ['nullable', 'string', 'max:150'],
            'account_number' => ['required', 'string', 'max:40'],
            'account_id' => ['nullable', 'integer'],
            'opening_balance' => ['nullable', 'numeric', 'decimal:0,2', 'min:0', 'max:9999999999999'],
            'opening_date' => ['nullable', 'date'],
        ]);

        $bank = $this->service->create($data, $request->user());
        $bank->balance_cents = TreasuryBalance::cents($request->user()->company_id, $bank->account_id);

        return BankAccountResource::make($bank)->response()->setStatusCode(201);
    }

    public function update(Request $request, BankAccount $bankAccount): BankAccountResource
    {
        $this->authorize('payments.create');

        $data = $request->validate([
            'bank_name' => ['sometimes', 'required', 'string', 'max:100'],
            'holder_name' => ['sometimes', 'nullable', 'string', 'max:150'],
            'is_active' => ['sometimes', 'boolean'],
        ]);

        $bankAccount->fill($data);
        $changed = array_keys($bankAccount->getDirty());
        $bankAccount->save();
        if ($changed !== []) {
            $this->audit->log('bank_account.updated', $bankAccount, ['fields' => $changed]);
        }
        $bankAccount->load('account');
        $bankAccount->balance_cents = TreasuryBalance::cents($request->user()->company_id, $bankAccount->account_id);

        return BankAccountResource::make($bankAccount);
    }
}
