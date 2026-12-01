<?php

namespace App\Services\Accounting;

use App\Exceptions\BusinessRuleException;
use App\Models\Account;
use App\Models\BankAccount;
use App\Models\User;
use App\Services\Audit\AuditLogger;
use App\Support\Money;
use Illuminate\Support\Facades\DB;

class BankAccountService
{
    public function __construct(
        private readonly JournalEntryService $entries,
        private readonly AccountResolver $resolver,
        private readonly AuditLogger $audit,
    ) {}

    /**
     * Crée un compte bancaire. Sans compte comptable indiqué, un sous-compte de 512 (5121, 5122…) est créé ;
     * avec un solde d'ouverture, une écriture validée (débit banque, crédit 110 report à nouveau) l'alimente.
     *
     * @param  array{bank_name:string, holder_name?:?string, account_number:string, account_id?:?int, opening_balance?:mixed, opening_date?:?string}  $data
     */
    public function create(array $data, User $user): BankAccount
    {
        return DB::transaction(function () use ($data, $user): BankAccount {
            $number = BankAccount::normalize($data['account_number']);
            if (strlen($number) < 6) {
                throw new BusinessRuleException('Le numéro de compte bancaire est trop court (6 caractères minimum).', 'invalid_account_number');
            }
            if (BankAccount::query()->where('account_number', $number)->exists()) {
                throw new BusinessRuleException('Ce numéro de compte bancaire existe déjà.', 'bank_account_exists');
            }

            $opening = Money::toCents($data['opening_balance'] ?? 0);

            if (! empty($data['account_id'])) {
                $ledger = Account::query()->whereKey($data['account_id'])
                    ->where('category', 'bank')->where('is_active', true)->where('is_group', false)->first();
                if ($ledger === null) {
                    throw new BusinessRuleException('Le compte comptable doit être un compte « Banque » actif.', 'invalid_ledger_account');
                }
                if (BankAccount::query()->where('account_id', $ledger->id)->exists()) {
                    throw new BusinessRuleException('Ce compte comptable est déjà relié à une autre banque.', 'ledger_account_taken');
                }
                if ($opening > 0) {
                    throw new BusinessRuleException('Un solde d\'ouverture ne peut être saisi que pour un nouveau compte comptable : le solde du compte choisi existe déjà.', 'opening_on_existing');
                }
            } else {
                $ledger = $this->createLedgerAccount($data['bank_name'], $number, $user);
            }

            $bank = BankAccount::create([
                'company_id' => $user->company_id,
                'account_id' => $ledger->id,
                'bank_name' => trim($data['bank_name']),
                'holder_name' => $data['holder_name'] ?? null,
                'account_number' => $number,
                'is_active' => true,
            ]);

            if ($opening > 0) {
                $this->postOpeningBalance($bank, $ledger, $opening, $data['opening_date'] ?? now()->toDateString(), $user);
            }

            $this->audit->log('bank_account.created', $bank, ['bank' => $bank->bank_name, 'number' => $bank->masked()], $user);

            return $bank->load('account');
        });
    }

    private function createLedgerAccount(string $bankName, string $number, User $user): Account
    {
        $parent = Account::query()->where('code', '512')->first();
        $n = 1;
        while (Account::query()->where('code', '512'.$n)->exists()) {
            $n++;
        }

        return Account::create([
            'company_id' => $user->company_id,
            'parent_id' => $parent?->id,
            'code' => '512'.$n,
            'name' => 'Banque '.trim($bankName).' - '.substr($number, -4),
            'type' => 'asset',
            'category' => 'bank',
            'is_group' => false,
            'is_active' => true,
        ]);
    }

    private function postOpeningBalance(BankAccount $bank, Account $ledger, int $cents, string $date, User $user): void
    {
        $retained = Account::query()->where('code', '110')->where('is_active', true)->where('is_group', false)->first();
        if ($retained === null) {
            throw new BusinessRuleException('Le compte 110 « Report à nouveau » est introuvable : chargez le plan comptable PCG 2005.', 'account_missing');
        }

        $amount = Money::fromCents($cents);
        $entry = $this->entries->createDraft([
            'journal_id' => $this->resolver->treasuryJournal($ledger)->id,
            'entry_date' => $date,
            'description' => 'Solde d\'ouverture '.$bank->bank_name,
            'lines' => [
                ['account_id' => $ledger->id, 'label' => 'Solde d\'ouverture', 'debit' => $amount, 'credit' => 0],
                ['account_id' => $retained->id, 'label' => 'Solde d\'ouverture', 'debit' => 0, 'credit' => $amount],
            ],
        ], $user, 'bank_account', $bank->id);

        $this->entries->post($entry, $user);
    }
}
