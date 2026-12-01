<?php

namespace App\Services\Accounting;

use App\Support\Money;
use Illuminate\Support\Facades\DB;

/** Solde d'un compte de trésorerie, calculé sur les écritures validées (statuts posted et reversed). */
class TreasuryBalance
{
    public static function cents(int $companyId, int $accountId): int
    {
        $row = DB::table('journal_entry_lines as l')
            ->join('journal_entries as e', 'e.id', '=', 'l.journal_entry_id')
            ->where('e.company_id', $companyId)
            ->where('l.account_id', $accountId)
            ->whereIn('e.status', ['posted', 'reversed'])
            ->selectRaw('COALESCE(SUM(l.debit), 0) as d, COALESCE(SUM(l.credit), 0) as c')
            ->first();

        return Money::toCents($row->d) - Money::toCents($row->c);
    }

    /** @param  list<int>  $accountIds  @return array<int, int> */
    public static function centsFor(int $companyId, array $accountIds): array
    {
        $out = array_fill_keys($accountIds, 0);
        if ($accountIds === []) {
            return $out;
        }

        $rows = DB::table('journal_entry_lines as l')
            ->join('journal_entries as e', 'e.id', '=', 'l.journal_entry_id')
            ->where('e.company_id', $companyId)
            ->whereIn('l.account_id', $accountIds)
            ->whereIn('e.status', ['posted', 'reversed'])
            ->groupBy('l.account_id')
            ->selectRaw('l.account_id as id, SUM(l.debit) as d, SUM(l.credit) as c')
            ->get();

        foreach ($rows as $r) {
            $out[(int) $r->id] = Money::toCents($r->d) - Money::toCents($r->c);
        }

        return $out;
    }
}
