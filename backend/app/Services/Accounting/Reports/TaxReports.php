<?php

namespace App\Services\Accounting\Reports;

use App\Models\Account;
use App\Models\Invoice;
use App\Services\Accounting\ReportService;
use App\Support\Money;
use Carbon\Carbon;
use Illuminate\Support\Facades\DB;

/**
 * États fiscaux calculés à partir des écritures validées : déclaration de TVA et charges non déductibles.
 * Ce sont des états de travail pour préparer la déclaration ; ils ne remplacent pas la déclaration officielle.
 */
class TaxReports
{
    public function __construct(private readonly ReportService $reports) {}

    private function fmt(string $date): string
    {
        return Carbon::parse($date)->format('d/m/Y');
    }

    /** TVA collectée, TVA déductible et TVA à payer sur la période, puis détail par taux d'après les factures. */
    public function vatReturn(int $companyId, string $from, string $to): array
    {
        $collected = [];
        $deductible = [];
        foreach ($this->reports->movements($companyId, $from, $to) as $row) {
            $debit = Money::toCents($row->debit);
            $credit = Money::toCents($row->credit);
            if ($row->category === 'vat_collected') {
                $collected[] = [$row->code.' — '.$row->name, $credit - $debit];
            } elseif ($row->category === 'vat_deductible') {
                $deductible[] = [$row->code.' — '.$row->name, $debit - $credit];
            }
        }

        $t = (new ReportTable('Déclaration de TVA', 'Du '.$this->fmt($from).' au '.$this->fmt($to)))
            ->column('label', 'Libellé')
            ->column('base', 'Base HT', 'amount')
            ->column('vat', 'TVA', 'amount');

        $sumCollected = array_sum(array_column($collected, 1));
        $sumDeductible = array_sum(array_column($deductible, 1));

        $t->row(['label' => 'TVA collectée (comptes de TVA collectée)'], 'section');
        foreach ($collected as [$label, $amount]) {
            $t->row(['label' => $label, 'vat' => $amount], 'normal', 1);
        }
        $t->row(['label' => 'Total TVA collectée', 'vat' => $sumCollected], 'subtotal');

        $t->row(['label' => 'TVA déductible (comptes de TVA déductible)'], 'section');
        foreach ($deductible as [$label, $amount]) {
            $t->row(['label' => $label, 'vat' => $amount], 'normal', 1);
        }
        $t->row(['label' => 'Total TVA déductible', 'vat' => $sumDeductible], 'subtotal');

        $net = $sumCollected - $sumDeductible;
        $t->row(['label' => $net >= 0 ? 'TVA À PAYER' : 'CRÉDIT DE TVA À REPORTER', 'vat' => abs($net)], 'grand');

        // Détail par taux, d'après les lignes des factures validées de la période.
        $lines = DB::table('invoice_lines as l')
            ->join('invoices as i', 'i.id', '=', 'l.invoice_id')
            ->where('i.company_id', $companyId)
            ->whereIn('i.status', [Invoice::STATUS_POSTED, Invoice::STATUS_PAID])
            ->whereDate('i.invoice_date', '>=', $from)
            ->whereDate('i.invoice_date', '<=', $to)
            ->groupBy('i.type', 'l.tax_rate')
            ->orderBy('l.tax_rate')
            ->selectRaw('i.type as type, l.tax_rate as rate, SUM(l.net_amount) as base, SUM(l.tax_amount) as vat')
            ->get();

        $t->row(['label' => 'Détail par taux d\'après les factures validées'], 'banner');
        foreach (['customer' => 'Ventes (factures clients)', 'supplier' => 'Achats (factures fournisseurs)'] as $type => $title) {
            $t->row(['label' => $title], 'section');
            $base = $vat = 0;
            foreach ($lines->where('type', $type) as $l) {
                $b = Money::toCents($l->base);
                $v = Money::toCents($l->vat);
                $base += $b;
                $vat += $v;
                $rate = rtrim(rtrim(number_format((float) $l->rate, 2, ',', ''), '0'), ',');
                $t->row(['label' => ((float) $l->rate) > 0 ? "Taux de $rate %" : 'Exonéré ou taux zéro', 'base' => $b, 'vat' => $v], 'normal', 1);
            }
            $t->row(['label' => 'Total '.($type === 'customer' ? 'ventes' : 'achats'), 'base' => $base, 'vat' => $vat], 'subtotal');
        }

        $t->note('Le montant à payer est calculé à partir des écritures comptables : il fait foi. Le détail par taux vient des factures validées de la période et ne tient pas compte des avoirs.');
        if ($collected === [] && $deductible === []) {
            $t->note('Aucun compte de TVA n\'a de mouvement sur la période, ou aucun compte n\'a le rôle « TVA collectée » ou « TVA déductible » (Plan comptable, colonne Rôle).');
        }
        $t->summary(['collected' => Money::fromCents($sumCollected), 'deductible' => Money::fromCents($sumDeductible), 'net' => Money::fromCents($net)]);

        return $t->toArray();
    }

    /** Charges dont une part n'est pas déductible, et passage du résultat comptable au résultat fiscal. */
    public function nonDeductible(int $companyId, string $from, string $to): array
    {
        $percents = Account::withoutGlobalScopes()
            ->where('company_id', $companyId)->where('non_deductible_percent', '>', 0)
            ->pluck('non_deductible_percent', 'id')->all();

        $result = 0;
        $flagged = [];
        foreach ($this->reports->movements($companyId, $from, $to) as $row) {
            $net = Money::toCents($row->debit) - Money::toCents($row->credit);
            $first = (string) ($row->code[0] ?? '');
            if ($first === '6' || $first === '7') {
                $result -= $net;
            }
            if (isset($percents[$row->id]) && $row->type === 'expense' && $net !== 0) {
                $pct = (float) $percents[$row->id];
                $flagged[] = [$row->code.' — '.$row->name, $net, $pct, (int) round($net * $pct / 100)];
            }
        }

        $t = (new ReportTable('Charges non déductibles', 'Du '.$this->fmt($from).' au '.$this->fmt($to)))
            ->column('label', 'Compte de charges')
            ->column('charge', 'Charge de la période', 'amount')
            ->column('percent', 'Part non déductible')
            ->column('amount', 'Montant à réintégrer', 'amount');

        $t->row(['label' => 'Comptes avec une part non déductible'], 'section');
        $total = 0;
        foreach ($flagged as [$label, $net, $pct, $nd]) {
            $total += $nd;
            $t->row(['label' => $label, 'charge' => $net, 'percent' => rtrim(rtrim(number_format($pct, 2, ',', ''), '0'), ',').' %', 'amount' => $nd], 'normal', 1);
        }
        $t->row(['label' => 'Total des charges non déductibles', 'amount' => $total], 'subtotal');

        $t->row(['label' => 'Passage au résultat fiscal'], 'section');
        $t->row(['label' => 'Résultat comptable de la période', 'amount' => $result], 'normal', 1);
        $t->row(['label' => '+ Charges non déductibles à réintégrer', 'amount' => $total], 'normal', 1);
        $t->row(['label' => 'RÉSULTAT FISCAL (avant reports déficitaires et abattements)', 'amount' => $result + $total], 'grand');

        if ($flagged === []) {
            $t->note('Aucune charge non déductible sur la période. Utilisez « Paramétrer les comptes » pour indiquer, compte par compte, la part non déductible (par exemple 100 % pour les amendes).');
        }
        $t->note('État indicatif : l\'impôt dépend aussi des règles propres à votre situation (déficits reportés, abattements, taux).');
        $t->summary(['non_deductible' => Money::fromCents($total), 'accounting_result' => Money::fromCents($result), 'tax_result' => Money::fromCents($result + $total)]);

        return $t->toArray();
    }
}
