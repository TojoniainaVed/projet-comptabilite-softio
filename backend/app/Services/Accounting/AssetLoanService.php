<?php

namespace App\Services\Accounting;

use App\Exceptions\BusinessRuleException;
use App\Models\FixedAsset;
use App\Models\FixedAssetPosting;
use App\Models\Loan;
use App\Models\LoanPosting;
use App\Models\User;
use App\Services\Accounting\Schedules\DepreciationSchedule;
use App\Services\Accounting\Schedules\LoanSchedule;
use App\Services\Audit\AuditLogger;
use App\Support\Money;
use Illuminate\Support\Facades\DB;

/**
 * Plans d'amortissement et d'emprunt (calculés) et leur comptabilisation (écritures validées, une seule fois).
 */
class AssetLoanService
{
    public function __construct(
        private readonly JournalEntryService $entries,
        private readonly AccountResolver $resolver,
        private readonly AuditLogger $audit,
    ) {}

    /** @return list<array{year:int, months:int, amount:int, cumulative:int, net:int}> */
    public function depreciationPlan(FixedAsset $asset): array
    {
        return DepreciationSchedule::compute(
            Money::toCents($asset->cost),
            Money::toCents($asset->residual_value),
            $asset->duration_years,
            $asset->in_service_date->toDateString(),
        );
    }

    /** @return list<array{no:int, date:string, payment:int, principal:int, interest:int, balance:int}> */
    public function loanPlan(Loan $loan): array
    {
        return LoanSchedule::compute(
            Money::toCents($loan->principal),
            (float) $loan->annual_rate,
            $loan->term_months,
            $loan->start_date->toDateString(),
            $loan->repayment_type,
        );
    }

    /** Dotation de l'exercice : débit 681 (charge), crédit 28x (amortissement cumulé), au 31 décembre. */
    public function postDepreciation(FixedAsset $asset, int $year, User $user): FixedAssetPosting
    {
        return DB::transaction(function () use ($asset, $year, $user): FixedAssetPosting {
            $locked = FixedAsset::query()->whereKey($asset->id)->lockForUpdate()->firstOrFail();

            if (FixedAssetPosting::query()->where('fixed_asset_id', $locked->id)->where('year', $year)->exists()) {
                throw new BusinessRuleException("La dotation $year de ce bien est déjà comptabilisée.", 'already_posted');
            }

            $line = collect($this->depreciationPlan($locked))->firstWhere('year', $year);
            if ($line === null || $line['amount'] <= 0) {
                throw new BusinessRuleException("Aucune dotation à comptabiliser pour $year.", 'nothing_to_post');
            }

            $amount = Money::fromCents($line['amount']);
            $entry = $this->entries->createDraft([
                'journal_id' => $this->resolver->journalByType('general')->id,
                'entry_date' => "$year-12-31",
                'description' => "Dotation aux amortissements $year - {$locked->name}",
                'lines' => [
                    ['account_id' => $locked->expense_account_id, 'label' => $locked->name, 'debit' => $amount, 'credit' => 0],
                    ['account_id' => $locked->depreciation_account_id, 'label' => $locked->name, 'debit' => 0, 'credit' => $amount],
                ],
            ], $user, 'fixed_asset', $locked->id);
            $entry = $this->entries->post($entry, $user);

            $posting = FixedAssetPosting::create([
                'fixed_asset_id' => $locked->id, 'year' => $year, 'amount' => $amount, 'journal_entry_id' => $entry->id,
            ]);
            $this->audit->log('fixed_asset.depreciation_posted', $locked, ['year' => $year, 'amount' => $amount], $user);

            return $posting;
        });
    }

    /**
     * Déblocage (n° 0) : débit banque, crédit emprunt. Échéance n : débit emprunt (capital) et intérêts, crédit banque.
     * Une échéance exige le déblocage et l'échéance précédente, et un solde bancaire suffisant.
     */
    public function postLoanStep(Loan $loan, int $no, User $user): LoanPosting
    {
        return DB::transaction(function () use ($loan, $no, $user): LoanPosting {
            $locked = Loan::query()->whereKey($loan->id)->lockForUpdate()->firstOrFail();
            $bank = $locked->bankAccount()->firstOrFail();
            $plan = $this->loanPlan($locked);

            if ($no < 0 || $no > count($plan)) {
                throw new BusinessRuleException('Échéance inconnue.', 'unknown_installment');
            }
           $done = LoanPosting::query()->where('loan_id', $locked->id)->pluck('installment_no')->map(fn ($n) => (int) $n)->all();
            if (in_array($no, $done, true)) {
                throw new BusinessRuleException($no === 0 ? 'Le déblocage est déjà comptabilisé.' : "L'échéance $no est déjà comptabilisée.", 'already_posted');
            }
            if ($no > 0 && ! in_array($no - 1, $done, true)) {
                throw new BusinessRuleException($no === 1 ? 'Comptabilisez d\'abord le déblocage des fonds.' : 'Comptabilisez d\'abord l\'échéance '.($no - 1).'.', 'previous_step_missing');
            }

            if ($no === 0) {
                $amount = Money::fromCents(Money::toCents($locked->principal));
                $date = $locked->start_date->toDateString();
                $description = "Déblocage emprunt {$locked->lender_name}";
                $lines = [
                    ['account_id' => $bank->account_id, 'label' => $description, 'debit' => $amount, 'credit' => 0],
                    ['account_id' => $locked->loan_account_id, 'label' => $description, 'debit' => 0, 'credit' => $amount],
                ];
            } else {
                $row = $plan[$no - 1];
                $available = TreasuryBalance::cents($locked->company_id, $bank->account_id);
                if ($available < $row['payment']) {
                    throw new BusinessRuleException(
                        'Solde insuffisant : disponible '.Money::fromCents($available).', échéance '.Money::fromCents($row['payment']).'.',
                        'insufficient_funds'
                    );
                }
                $date = $row['date'];
                $description = "Échéance $no emprunt {$locked->lender_name}";
                $lines = [
                    ['account_id' => $locked->loan_account_id, 'label' => $description, 'debit' => Money::fromCents($row['principal']), 'credit' => 0],
                    ['account_id' => $locked->interest_account_id, 'label' => $description, 'debit' => Money::fromCents($row['interest']), 'credit' => 0],
                    ['account_id' => $bank->account_id, 'label' => $description, 'debit' => 0, 'credit' => Money::fromCents($row['payment'])],
                ];
                if ($row['interest'] === 0) {
                    unset($lines[1]);
                    $lines = array_values($lines);
                }
            }

            $entry = $this->entries->createDraft([
                'journal_id' => $this->resolver->journalByType('bank')->id,
                'entry_date' => $date,
                'description' => $description,
                'lines' => $lines,
            ], $user, 'loan', $locked->id);
            $entry = $this->entries->post($entry, $user);

            $posting = LoanPosting::create(['loan_id' => $locked->id, 'installment_no' => $no, 'journal_entry_id' => $entry->id]);
            $this->audit->log('loan.step_posted', $locked, ['step' => $no], $user);

            return $posting;
        });
    }
}
