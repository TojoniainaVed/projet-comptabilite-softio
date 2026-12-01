<?php

namespace App\Services\Accounting\Reports;

use App\Models\FixedAsset;
use App\Models\Loan;
use App\Services\Accounting\AssetLoanService;
use Carbon\Carbon;

/** Tableau d'amortissement des immobilisations et analyse des emprunts. */
class AssetLoanReports
{
    public function __construct(private readonly AssetLoanService $service) {}

    public function depreciation(?int $year): array
    {
        $t = (new ReportTable("Tableau d'amortissement", $year ? "Exercice $year" : 'Plan complet de chaque bien'))
            ->column('label', 'Bien / année')
            ->column('gross', 'Valeur brute', 'amount')
            ->column('open', 'Amort. à l\'ouverture', 'amount')
            ->column('amount', 'Dotation', 'amount')
            ->column('close', 'Amort. cumulés', 'amount')
            ->column('net', 'Valeur nette', 'amount')
            ->column('status', 'Comptabilisé');

        $tg = $td = $tc = $tn = 0;
        foreach (FixedAsset::query()->with('postings')->where('is_active', true)->orderBy('name')->get() as $asset) {
            $posted = $asset->postings->pluck('year')->all();
            $plan = $this->service->depreciationPlan($asset);
            $cost = (int) round(((float) $asset->cost) * 100);
            $t->row(['label' => $asset->name.' — '.$asset->in_service_date->format('d/m/Y').', '.$asset->duration_years.' an(s)'], 'section');

            $prev = 0;
            $shown = false;
            foreach ($plan as $row) {
                if ($year === null || $row['year'] === $year) {
                    $shown = true;
                    $t->row([
                        'label' => (string) $row['year'], 'gross' => $cost, 'open' => $prev, 'amount' => $row['amount'],
                        'close' => $row['cumulative'], 'net' => $row['net'],
                        'status' => in_array($row['year'], $posted, true) ? 'Oui' : 'Non',
                    ], 'normal', 1);
                    if ($year !== null) {
                        $tg += $cost;
                        $td += $prev;
                        $tc += $row['cumulative'];
                        $tn += $row['net'];
                    }
                }
                $prev = $row['cumulative'];
            }
            if (! $shown) {
                $t->row(['label' => $year ? "Aucune dotation en $year" : 'Aucune dotation'], 'subtitle', 1);
            }
        }
        if ($year !== null) {
            $dotation = 0;
            foreach (FixedAsset::query()->where('is_active', true)->get() as $asset) {
                foreach ($this->service->depreciationPlan($asset) as $row) {
                    if ($row['year'] === $year) {
                        $dotation += $row['amount'];
                    }
                }
            }
            $t->row(['label' => 'TOTAL '.$year, 'gross' => $tg, 'open' => $td, 'amount' => $dotation, 'close' => $tc, 'net' => $tn], 'grand');
        }
        $t->note('Amortissement linéaire, prorata par mois entiers la première année. La colonne « Comptabilisé » indique si la dotation est dans les écritures.');

        return $t->toArray();
    }

    public function loans(): array
    {
        $t = (new ReportTable('Analyse des emprunts', 'Échéancier, intérêts et capital restant dû'))
            ->column('label', 'Échéance')
            ->column('date', 'Date', 'date')
            ->column('payment', 'Mensualité', 'amount')
            ->column('principal', 'Capital', 'amount')
            ->column('interest', 'Intérêts', 'amount')
            ->column('balance', 'Capital restant dû', 'amount')
            ->column('status', 'Comptabilisée');

        foreach (Loan::query()->with('postings')->where('is_active', true)->orderBy('start_date')->get() as $loan) {
            $done = $loan->postings->pluck('installment_no')->all();
            $plan = $this->service->loanPlan($loan);
            $type = $loan->repayment_type === 'annuity' ? 'annuités constantes' : 'amortissement constant';
            $t->row(['label' => $loan->lender_name.' — '.number_format((float) $loan->principal, 2, ',', ' ').', '.rtrim(rtrim((string) $loan->annual_rate, '0'), '.').' %, '.$loan->term_months.' mois, '.$type], 'section');
            $t->row(['label' => 'Déblocage', 'date' => $loan->start_date->toDateString(), 'status' => in_array(0, $done, true) ? 'Oui' : 'Non'], 'normal', 1);

            $sumPay = $sumPrin = $sumInt = 0;
            $paidPrin = 0;
            foreach ($plan as $r) {
                $sumPay += $r['payment'];
                $sumPrin += $r['principal'];
                $sumInt += $r['interest'];
                if (in_array($r['no'], $done, true)) {
                    $paidPrin += $r['principal'];
                }
                $t->row([
                    'label' => 'Échéance '.$r['no'], 'date' => $r['date'], 'payment' => $r['payment'], 'principal' => $r['principal'],
                    'interest' => $r['interest'], 'balance' => $r['balance'], 'status' => in_array($r['no'], $done, true) ? 'Oui' : 'Non',
                ], 'normal', 1);
            }
            $t->row(['label' => 'Total', 'payment' => $sumPay, 'principal' => $sumPrin, 'interest' => $sumInt], 'subtotal');
            $t->row(['label' => 'Capital déjà remboursé (comptabilisé)', 'principal' => $paidPrin], 'subtitle', 1);
        }
        $t->note('Les échéances sont calculées mensuellement ; « Comptabilisée » indique si l\'écriture existe.');

        return $t->toArray();
    }
}
