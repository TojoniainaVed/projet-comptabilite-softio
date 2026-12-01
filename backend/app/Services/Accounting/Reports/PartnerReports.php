<?php

namespace App\Services\Accounting\Reports;

use App\Models\Invoice;
use App\Support\Money;
use Carbon\Carbon;
use Illuminate\Support\Facades\DB;

/**
 * États par partenaire, calculés à partir des factures validées, des règlements et des avoirs validés.
 * Convention : le solde est toujours « ce qui reste à payer » (créance pour un client, dette pour un fournisseur).
 */
class PartnerReports
{
    private function invoices(int $companyId, string $type, ?int $partnerId)
    {
        return DB::table('invoices as i')
            ->join('partners as p', 'p.id', '=', 'i.partner_id')
            ->where('i.company_id', $companyId)
            ->where('i.type', $type)
            ->whereIn('i.status', [Invoice::STATUS_POSTED, Invoice::STATUS_PAID])
            ->when($partnerId, fn ($q) => $q->where('i.partner_id', $partnerId))
            ->select('i.id', 'i.partner_id', 'i.number', 'i.supplier_reference', 'i.invoice_date', 'i.due_date', 'i.total', 'p.name as partner_name');
    }

    /** @return array<int, array{date:string, ref:string, label:string, billed:int, settled:int, sort:int}> mouvements groupés par partenaire */
    private function movements(int $companyId, string $type, ?int $partnerId, ?string $to): array
    {
        $out = [];
        $names = [];

        foreach ($this->invoices($companyId, $type, $partnerId)->get() as $inv) {
            $names[$inv->partner_id] = $inv->partner_name;
            $out[$inv->partner_id][] = ['date' => (string) $inv->invoice_date, 'ref' => (string) ($inv->number ?: $inv->supplier_reference), 'label' => 'Facture', 'billed' => Money::toCents($inv->total), 'settled' => 0, 'sort' => 1];
        }

        $payments = DB::table('payments as pay')
            ->join('invoices as i', 'i.id', '=', 'pay.invoice_id')
            ->where('pay.company_id', $companyId)
            ->where('i.type', $type)
            ->when($partnerId, fn ($q) => $q->where('i.partner_id', $partnerId))
            ->select('i.partner_id', 'i.number', 'pay.paid_on', 'pay.amount', 'pay.method')
            ->get();
        foreach ($payments as $p) {
            $out[$p->partner_id][] = ['date' => (string) $p->paid_on, 'ref' => (string) $p->number, 'label' => 'Règlement ('.$p->method.')', 'billed' => 0, 'settled' => Money::toCents($p->amount), 'sort' => 2];
        }

        $notes = DB::table('credit_notes as c')
            ->where('c.company_id', $companyId)
            ->where('c.type', $type)
            ->where('c.status', 'posted')
            ->when($partnerId, fn ($q) => $q->where('c.partner_id', $partnerId))
            ->select('c.partner_id', 'c.number', 'c.supplier_reference', 'c.credit_note_date', 'c.total')
            ->get();
        foreach ($notes as $n) {
            $out[$n->partner_id][] = ['date' => (string) $n->credit_note_date, 'ref' => (string) ($n->number ?: $n->supplier_reference), 'label' => 'Avoir', 'billed' => 0, 'settled' => Money::toCents($n->total), 'sort' => 3];
        }

        // Noms des partenaires n'ayant que des avoirs/paiements (déjà couverts par les factures en pratique).
        $missing = array_diff(array_keys($out), array_keys($names));
        if ($missing !== []) {
            foreach (DB::table('partners')->where('company_id', $companyId)->whereIn('id', $missing)->get() as $p) {
                $names[$p->id] = $p->name;
            }
        }

        $result = [];
        foreach ($out as $pid => $list) {
            usort($list, fn ($a, $b) => [$a['date'], $a['sort']] <=> [$b['date'], $b['sort']]);
            $result[$pid] = ['name' => $names[$pid] ?? '—', 'items' => $list];
        }
        uasort($result, fn ($a, $b) => strcmp($a['name'], $b['name']));

        return $result;
    }

    /** Grand livre des partenaires ; avec $partnerId c'est le relevé d'un seul partenaire. */
    public function ledger(int $companyId, string $type, ?int $partnerId, ?string $from, ?string $to, bool $statement = false): array
    {
        $label = $type === 'supplier' ? 'fournisseurs' : 'clients';
        $title = $statement ? ($type === 'supplier' ? 'Relevé fournisseur' : 'Relevé client') : "Grand livre des $label";
        $period = match (true) {
            (bool) ($from && $to) => 'Du '.Carbon::parse($from)->format('d/m/Y').' au '.Carbon::parse($to)->format('d/m/Y'),
            (bool) $from => 'À partir du '.Carbon::parse($from)->format('d/m/Y'),
            (bool) $to => "Jusqu'au ".Carbon::parse($to)->format('d/m/Y'),
            default => 'Toutes les opérations',
        };

        $t = (new ReportTable($title, $period))
            ->column('date', 'Date', 'date')
            ->column('ref', 'Pièce')
            ->column('label', 'Libellé')
            ->column('billed', 'Facturé', 'amount')
            ->column('settled', 'Réglé / avoir', 'amount')
            ->column('balance', 'Solde restant dû', 'amount');

        $gb = $gs = 0;
        foreach ($this->movements($companyId, $type, $partnerId, $to) as $partner) {
            $open = 0;
            $rows = [];
            $b = $s = 0;
            foreach ($partner['items'] as $m) {
                if ($from && $m['date'] < $from) {
                    $open += $m['billed'] - $m['settled'];

                    continue;
                }
                if ($to && $m['date'] > $to) {
                    continue;
                }
                $rows[] = $m;
            }
            if ($rows === [] && $open === 0) {
                continue;
            }
            $t->row(['label' => $partner['name']], 'section');
            $balance = $open;
            if ($from) {
                $t->row(['label' => "Solde d'ouverture", 'balance' => $open], 'normal', 1);
            }
            foreach ($rows as $m) {
                $balance += $m['billed'] - $m['settled'];
                $b += $m['billed'];
                $s += $m['settled'];
                $t->row(['date' => $m['date'], 'ref' => $m['ref'], 'label' => $m['label'], 'billed' => $m['billed'] ?: null, 'settled' => $m['settled'] ?: null, 'balance' => $balance], 'normal', 1);
            }
            $t->row(['label' => 'Total '.$partner['name'], 'billed' => $b, 'settled' => $s, 'balance' => $balance], 'subtotal');
            $gb += $b;
            $gs += $s;
        }
        $t->row(['label' => 'TOTAL', 'billed' => $gb, 'settled' => $gs], 'grand');
        $t->note('Solde restant dû : positif = montant encore à encaisser (client) ou à payer (fournisseur). Seuls les documents validés sont pris en compte.');

        return $t->toArray();
    }

    /** Échéancier : restant dû par partenaire, classé par retard à la date choisie. */
    public function aging(int $companyId, string $type, ?string $asOf): array
    {
        $asOf = $asOf ?: now()->toDateString();
        $ref = Carbon::parse($asOf)->startOfDay();
        $title = $type === 'supplier' ? 'Échéancier fournisseurs' : 'Échéancier clients';

        $t = (new ReportTable($title, 'Situation au '.$ref->format('d/m/Y')))
            ->column('name', $type === 'supplier' ? 'Fournisseur / facture' : 'Client / facture')
            ->column('due', 'Échéance', 'date')
            ->column('b0', 'Non échu', 'amount')
            ->column('b1', '1 à 30 j', 'amount')
            ->column('b2', '31 à 60 j', 'amount')
            ->column('b3', '61 à 90 j', 'amount')
            ->column('b4', '> 90 j', 'amount')
            ->column('total', 'Total dû', 'amount');

        $paid = DB::table('payments')->where('company_id', $companyId)->whereDate('paid_on', '<=', $asOf)
            ->groupBy('invoice_id')->selectRaw('invoice_id, SUM(amount) as s')->pluck('s', 'invoice_id');
        $credits = DB::table('credit_notes')->where('company_id', $companyId)->where('status', 'posted')
            ->whereDate('credit_note_date', '<=', $asOf)
            ->groupBy('invoice_id')->selectRaw('invoice_id, SUM(total) as s')->pluck('s', 'invoice_id');

        $byPartner = [];
        foreach ($this->invoices($companyId, $type, null)->whereDate('i.invoice_date', '<=', $asOf)->orderBy('i.due_date')->get() as $inv) {
            $due = Money::toCents($inv->total) - Money::toCents($paid[$inv->id] ?? 0) - Money::toCents($credits[$inv->id] ?? 0);
            if ($due <= 0) {
                continue;
            }
            $dueDate = Carbon::parse($inv->due_date ?: $inv->invoice_date)->startOfDay();
            $late = $dueDate->lt($ref) ? (int) $dueDate->diffInDays($ref) : 0;
            $bucket = match (true) {
                $late === 0 => 0, $late <= 30 => 1, $late <= 60 => 2, $late <= 90 => 3, default => 4,
            };
            $byPartner[$inv->partner_id]['name'] = $inv->partner_name;
            $byPartner[$inv->partner_id]['rows'][] = [$inv, $due, $bucket, $dueDate->toDateString()];
        }
        uasort($byPartner, fn ($a, $b) => strcmp($a['name'], $b['name']));

        $grand = array_fill(0, 5, 0);
        foreach ($byPartner as $p) {
            $sub = array_fill(0, 5, 0);
            $t->row(['name' => $p['name']], 'section');
            foreach ($p['rows'] as [$inv, $due, $bucket, $dueDate]) {
                $sub[$bucket] += $due;
                $t->row(['name' => (string) ($inv->number ?: $inv->supplier_reference), 'due' => $dueDate, 'b'.$bucket => $due, 'total' => $due], 'normal', 1);
            }
            $row = ['name' => 'Total '.$p['name'], 'total' => array_sum($sub)];
            foreach ($sub as $i => $v) {
                $row['b'.$i] = $v;
                $grand[$i] += $v;
            }
            $t->row($row, 'subtotal');
        }
        $row = ['name' => 'TOTAL GÉNÉRAL', 'total' => array_sum($grand)];
        foreach ($grand as $i => $v) {
            $row['b'.$i] = $v;
        }
        $t->row($row, 'grand');
        $t->note('Le retard est compté en jours après la date d\'échéance. Les règlements et avoirs postérieurs à la date choisie sont ignorés.');

        return $t->toArray();
    }
}
