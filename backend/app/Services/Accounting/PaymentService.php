<?php

namespace App\Services\Accounting;

use App\Exceptions\BusinessRuleException;
use App\Models\Account;
use App\Models\BankAccount;
use App\Models\Invoice;
use App\Models\Payment;
use App\Models\User;
use App\Services\Audit\AuditLogger;
use App\Support\Money;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Facades\DB;

class PaymentService
{
    public function __construct(
        private readonly JournalEntryService $entries,
        private readonly AccountResolver $resolver,
        private readonly AuditLogger $audit,
    ) {}

    /**
     * Enregistre un paiement de façon idempotente.
     *
     * @param  array{amount:mixed, paid_on:string, method:string, treasury_account_id:int, reference?:?string}  $data
     * @return array{0: Payment, 1: bool} le paiement et un booléen « créé maintenant »
     */
    public function register(Invoice $invoice, array $data, string $idempotencyKey, User $user): array
    {
        $existing = Payment::query()
    ->where('company_id', $user->company_id)
    ->where('idempotency_key', $idempotencyKey)
    ->first();
        if ($existing !== null) {
            return [$this->replay($existing, $invoice), false];
        }

        try {
            return [$this->create($invoice, $data, $idempotencyKey, $user), true];
        }catch (UniqueConstraintViolationException) {
    // Deux requêtes simultanées avec la même clé :
    // la seconde retrouve le paiement de la première.
    $existing = Payment::query()
        ->where('company_id', $user->company_id)
        ->where('idempotency_key', $idempotencyKey)
        ->firstOrFail();

    return [$this->replay($existing, $invoice), false];
}
    }

    private function replay(Payment $existing, Invoice $invoice): Payment
    {
        if ($existing->invoice_id !== $invoice->id) {
            throw new BusinessRuleException('Cette clé d\'idempotence a déjà servi pour une autre facture.', 'idempotency_conflict');
        }

        return $existing->load('invoice', 'treasuryAccount', 'bankAccount');
    }

    /** @param  array<string, mixed>  $data */
    private function create(Invoice $invoice, array $data, string $idempotencyKey, User $user): Payment
    {
        return DB::transaction(function () use ($invoice, $data, $idempotencyKey, $user): Payment {
            $locked = Invoice::query()->whereKey($invoice->getKey())->lockForUpdate()->firstOrFail();

            if ($locked->status !== Invoice::STATUS_POSTED) {
                throw new BusinessRuleException('Seule une facture validée et non soldée peut recevoir un paiement.', 'invoice_not_payable');
            }

            $amount = Money::toCents($data['amount']);
            if ($amount <= 0) {
                throw new BusinessRuleException('Le montant doit être positif.', 'invalid_amount');
            }
            if ($amount > $locked->amountDueCents()) {
                throw new BusinessRuleException(
                    'Le paiement dépasse le solde dû ('.Money::fromCents($locked->amountDueCents()).').',
                    'payment_exceeds_due'
                );
            }

            $isCustomer = $locked->type === Invoice::TYPE_CUSTOMER;
            [$treasury, $bank, $cardLast4, $payerLast4] = $this->resolveTreasury($data, $isCustomer);

            // Un règlement fournisseur sort de l'argent : refusé si le solde disponible est insuffisant.
            if (! $isCustomer) {
                $available = TreasuryBalance::cents($user->company_id, $treasury->id);
                if ($available < $amount) {
                    throw new BusinessRuleException(
                        'Solde insuffisant : disponible '.Money::fromCents($available).', paiement demandé '.Money::fromCents($amount).'.',
                        'insufficient_funds'
                    );
                }
            }

            $payment = Payment::create([
                'company_id' => $user->company_id,
                'invoice_id' => $locked->id,
                'treasury_account_id' => $treasury->id,
                'bank_account_id' => $bank?->id,
                'card_last4' => $cardLast4,
                'payer_account_last4' => $payerLast4,
                'amount' => Money::fromCents($amount),
                'paid_on' => $data['paid_on'],
                'method' => $data['method'],
                'reference' => $data['reference'] ?? null,
                'idempotency_key' => $idempotencyKey,
                'created_by' => $user->id,
            ]);

            $counterpart = $this->resolver->byCategory($isCustomer ? 'receivable' : 'payable');
            $amountStr = Money::fromCents($amount);

            $entry = $this->entries->createDraft([
                'journal_id' => $this->resolver->treasuryJournal($treasury)->id,
                'entry_date' => $data['paid_on'],
                'description' => ($isCustomer ? 'Encaissement' : 'Décaissement').' facture '.$locked->number,
                'lines' => $isCustomer
                    ? [
                        ['account_id' => $treasury->id, 'label' => $locked->number, 'debit' => $amountStr, 'credit' => 0],
                        ['account_id' => $counterpart->id, 'label' => $locked->number, 'debit' => 0, 'credit' => $amountStr],
                    ]
                    : [
                        ['account_id' => $counterpart->id, 'label' => $locked->number, 'debit' => $amountStr, 'credit' => 0],
                        ['account_id' => $treasury->id, 'label' => $locked->number, 'debit' => 0, 'credit' => $amountStr],
                    ],
            ], $user, 'payment', $payment->id);

            $entry = $this->entries->post($entry, $user);
            $payment->update(['journal_entry_id' => $entry->id]);

            $paid = Money::toCents($locked->amount_paid) + $amount;
            $locked->update([
                'amount_paid' => Money::fromCents($paid),
                'status' => $paid === Money::toCents($locked->total) ? Invoice::STATUS_PAID : Invoice::STATUS_POSTED,
            ]);

            $this->audit->log('payment.created', $payment, [
                'invoice' => $locked->number,
                'amount' => $amountStr,
            ], $user);

            return $payment->load('invoice', 'treasuryAccount', 'bankAccount');
        });
    }

    /**
     * Caisse (espèces) ou banque enregistrée dont le numéro saisi doit correspondre.
     * Seuls les 4 derniers chiffres d'une carte sont retenus : le numéro complet n'est jamais conservé.
     *
     * @param  array<string, mixed>  $data
     * @return array{0: Account, 1: ?BankAccount, 2: ?string, 3: ?string}
     */
    private function resolveTreasury(array $data, bool $isCustomer): array
    {
        if ($data['method'] === 'cash') {
            $cash = Account::query()
                ->whereKey($data['treasury_account_id'] ?? 0)
                ->where('category', 'cash')->where('is_active', true)->where('is_group', false)->first();
            if ($cash === null) {
                throw new BusinessRuleException('Choisissez un compte de caisse actif.', 'invalid_treasury_account');
            }

            return [$cash, null, null, null];
        }

        $bank = BankAccount::query()->lockForUpdate()->find($data['bank_account_id'] ?? 0);
        if ($bank === null || ! $bank->is_active) {
            throw new BusinessRuleException('Compte bancaire introuvable ou inactif.', 'bank_account_not_found');
        }
        $typed = BankAccount::normalize((string) ($data['bank_account_number'] ?? ''));
        $payerLast4 = null;
        if ($isCustomer) {
            // Encaissement : $bank est le compte de l'entreprise qui reçoit. Le compte du client n'a pas besoin
            // d'être enregistré : s'il est donné, seuls ses 4 derniers caractères sont conservés.
            $payerLast4 = $typed !== '' ? substr($typed, -4) : null;
        } elseif ($typed !== $bank->account_number) {
            // Règlement fournisseur : le compte débité doit bien être l'un des comptes de l'entreprise.
            throw new BusinessRuleException('Le numéro de compte bancaire saisi n\'existe pas pour la banque '.$bank->bank_name.'. Paiement refusé.', 'bank_account_number_mismatch');
        }

        $ledger = Account::query()->whereKey($bank->account_id)->where('is_active', true)->where('is_group', false)->first();
        if ($ledger === null) {
            throw new BusinessRuleException('Le compte comptable de cette banque est inactif.', 'invalid_treasury_account');
        }

        $last4 = null;
        if ($data['method'] === 'card') {
            $digits = preg_replace('/\D/', '', (string) ($data['card_number'] ?? '')) ?? '';
            if (! $this->luhn($digits)) {
                throw new BusinessRuleException('Numéro de carte invalide.', 'invalid_card_number');
            }
            $last4 = substr($digits, -4);
        }

        return [$ledger, $bank, $last4, $payerLast4];
    }

    private function luhn(string $digits): bool
    {
        $len = strlen($digits);
        if ($len < 13 || $len > 19) {
            return false;
        }
        $sum = 0;
        for ($i = 0; $i < $len; $i++) {
            $d = (int) $digits[$len - 1 - $i];
            if ($i % 2 === 1) {
                $d *= 2;
                if ($d > 9) {
                    $d -= 9;
                }
            }
            $sum += $d;
        }

        return $sum % 10 === 0;
    }
}
