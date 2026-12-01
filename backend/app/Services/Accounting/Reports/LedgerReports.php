<?php

namespace App\Services\Accounting\Reports;

use App\Services\Accounting\ReportService;
use App\Support\Money;
use Carbon\Carbon;
use Illuminate\Support\Facades\DB;

/** Balance générale à six colonnes et grand livre général (tous les comptes mouvementés). */
class LedgerReports
{
    public function __construct(private readonly ReportService $reports) {}

    private function subtitle(?string $from, ?string $to): string
    {
        $f = $from ? Carbon::parse($from)->format('d/m/Y') : null;
        $t = $to ? Carbon::parse($to)->format('d/m/Y') : null;

        return match (true) {
            $f && $t => "Du $f au $t",
            (bool) $f => "À partir du $f",
            (bool) $t => "Jusqu'au $t",
            default => 'Toutes les écritures validées',
        };
    }

    public function trialBalance(int $companyId, ?string $from, ?string $to): array
    {
        $before = [];
        if ($from) {
            foreach ($this->reports->movements($companyId, null, Carbon::parse($from)->subDay()->toDateString()) as $r) {
                $before[$r->id] = Money::toCents($r->debit) - Money::toCents($r->credit);
            }
        }

        $accounts = [];
        foreach ($this->reports->movements($companyId, $from, $to) as $r) {
            $accounts[$r->id] = ['code' => $r->code, 'name' => $r->name, 'd' => Money::toCents($r->debit), 'c' => Money::toCents($r->credit)];
        }
        // Comptes sans mouvement dans la période mais avec un solde d'ouverture.
        foreach ($this->reports->movements($companyId, null, $from ? Carbon::parse($from)->subDay()->toDateString() : null) as $r) {
            if ($from && ! isset($accounts[$r->id]) && ($before[$r->id] ?? 0) !== 0) {
                $accounts[$r->id] = ['code' => $r->code, 'name' => $r->name, 'd' => 0, 'c' => 0];
            }
        }
        uasort($accounts, fn ($a, $b) => strcmp($a['code'], $b['code']));

        $t = (new ReportTable('Balance générale', $this->subtitle($from, $to)))
            ->column('code', 'Compte')
            ->column('name', 'Intitulé')
            ->column('open_d', 'Ouverture débit', 'amount')
            ->column('open_c', 'Ouverture crédit', 'amount')
            ->column('mov_d', 'Mouvements débit', 'amount')
            ->column('mov_c', 'Mouvements crédit', 'amount')
            ->column('close_d', 'Solde débiteur', 'amount')
            ->column('close_c', 'Solde créditeur', 'amount');

        $tot = array_fill_keys(['od', 'oc', 'md', 'mc', 'cd', 'cc'], 0);
        $cls = [];
        $flush = function () use (&$cls, $t): void {
            if ($cls === []) {
                return;
            }
            $t->row(['name' => 'Total classe '.$cls['n'], 'open_d' => $cls['od'], 'open_c' => $cls['oc'], 'mov_d' => $cls['md'], 'mov_c' => $cls['mc'], 'close_d' => $cls['cd'], 'close_c' => $cls['cc']], 'subtotal');
        };

        foreach ($accounts as $id => $a) {
            $digit = $a['code'][0];
            if ($cls === [] || $cls['n'] !== $digit) {
                $flush();
                $cls = ['n' => $digit, 'od' => 0, 'oc' => 0, 'md' => 0, 'mc' => 0, 'cd' => 0, 'cc' => 0];
                $t->row(['name' => 'Classe '.$digit], 'section');
            }
            $open = $before[$id] ?? 0;
            $close = $open + $a['d'] - $a['c'];
            $v = [
                'od' => max($open, 0), 'oc' => max(-$open, 0), 'md' => $a['d'], 'mc' => $a['c'],
                'cd' => max($close, 0), 'cc' => max(-$close, 0),
            ];
            foreach ($v as $k => $x) {
                $cls[$k] += $x;
                $tot[$k] += $x;
            }
            $t->row(['code' => $a['code'], 'name' => $a['name'], 'open_d' => $v['od'], 'open_c' => $v['oc'], 'mov_d' => $v['md'], 'mov_c' => $v['mc'], 'close_d' => $v['cd'], 'close_c' => $v['cc']], 'normal', 1);
        }
        $flush();
        $t->row(['name' => 'TOTAL GÉNÉRAL', 'open_d' => $tot['od'], 'open_c' => $tot['oc'], 'mov_d' => $tot['md'], 'mov_c' => $tot['mc'], 'close_d' => $tot['cd'], 'close_c' => $tot['cc']], 'grand');
        $t->summary(['balanced' => $tot['md'] === $tot['mc'] && $tot['cd'] === $tot['cc']]);

        return $t->toArray();
    }

    public function generalLedger(int $companyId, ?string $from, ?string $to, ?string $class = null): array
    {
        $base = fn () => DB::table('journal_entry_lines as l')
            ->join('journal_entries as e', 'e.id', '=', 'l.journal_entry_id')
            ->join('accounts as a', 'a.id', '=', 'l.account_id')
            ->where('e.company_id', $companyId)
            ->where('a.company_id', $companyId)
            ->whereIn('e.status', ['posted', 'reversed'])
            ->when($class, fn ($q) => $q->where('a.code', 'like', $class.'%'));

        $opening = [];
        if ($from) {
            foreach ($base()->whereDate('e.entry_date', '<', $from)->groupBy('a.id')
                ->selectRaw('a.id as id, SUM(l.debit) as d, SUM(l.credit) as c')->get() as $r) {
                $opening[$r->id] = Money::toCents($r->d) - Money::toCents($r->c);
            }
        }

        $lines = $base()
            ->when($from, fn ($q) => $q->whereDate('e.entry_date', '>=', $from))
            ->when($to, fn ($q) => $q->whereDate('e.entry_date', '<=', $to))
            ->orderBy('a.code')->orderBy('e.entry_date')->orderBy('e.id')->orderBy('l.id')
            ->selectRaw('a.id as account_id, a.code, a.name, e.entry_date, e.reference, e.description, l.label, l.debit, l.credit')
            ->get()->groupBy('account_id');

        $t = (new ReportTable('Grand livre général', $this->subtitle($from, $to).($class ? " — classe $class" : '')))
            ->column('date', 'Date', 'date')
            ->column('reference', 'Pièce')
            ->column('label', 'Libellé')
            ->column('debit', 'Débit', 'amount')
            ->column('credit', 'Crédit', 'amount')
            ->column('balance', 'Solde', 'amount');

        $accounts = [];
        foreach ($lines as $id => $group) {
            $first = $group->first();
            $accounts[] = [$id, $first->code, $first->name, $group];
        }
        // Comptes sans mouvement dans la période mais avec un solde d'ouverture.
        foreach ($opening as $id => $amount) {
            if ($amount !== 0 && ! $lines->has($id)) {
                $acc = DB::table('accounts')->where('company_id', $companyId)->find($id);
                if ($acc) {
                    $accounts[] = [$id, $acc->code, $acc->name, collect()];
                }
            }
        }
        usort($accounts, fn ($a, $b) => strcmp($a[1], $b[1]));

        $gd = $gc = 0;
        foreach ($accounts as [$id, $code, $name, $group]) {
            $t->row(['date' => null, 'reference' => $code, 'label' => $name], 'section');
            $balance = $opening[$id] ?? 0;
            if ($from) {
                $t->row(['label' => 'Solde d\'ouverture', 'balance' => $balance], 'normal', 1);
            }
            $d = $c = 0;
            foreach ($group as $row) {
                $dd = Money::toCents($row->debit);
                $cc = Money::toCents($row->credit);
                $d += $dd;
                $c += $cc;
                $balance += $dd - $cc;
                $t->row([
                    'date' => (string) $row->entry_date, 'reference' => $row->reference,
                    'label' => $row->label ?: $row->description, 'debit' => $dd, 'credit' => $cc, 'balance' => $balance,
                ], 'normal', 1);
            }
            $gd += $d;
            $gc += $c;
            $t->row(['label' => "Total $code", 'debit' => $d, 'credit' => $c, 'balance' => $balance], 'subtotal');
        }
        $t->row(['label' => 'TOTAL GÉNÉRAL', 'debit' => $gd, 'credit' => $gc], 'grand');

        return $t->toArray();
    }
}
