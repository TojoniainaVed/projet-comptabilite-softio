<?php

namespace App\Services\Accounting\Schedules;

/**
 * Plan d'amortissement linéaire, prorata par mois entiers à partir du mois de mise en service.
 * Montants en centimes entiers ; le cumul est arrondi à chaque année, donc le total retombe exactement sur la base.
 */
final class DepreciationSchedule
{
    /** @return list<array{year:int, months:int, amount:int, cumulative:int, net:int}> */
    public static function compute(int $cost, int $residual, int $years, string $inServiceDate): array
    {
        $base = max($cost - $residual, 0);
        $totalMonths = max($years, 1) * 12;
        $date = new \DateTimeImmutable($inServiceDate);
        $year = (int) $date->format('Y');
        $month = (int) $date->format('n');

        $rows = [];
        $elapsed = 0;
        $previous = 0;
        while ($elapsed < $totalMonths) {
            $months = min($year === (int) $date->format('Y') ? 13 - $month : 12, $totalMonths - $elapsed);
            $elapsed += $months;
            $cumulative = (int) round($base * $elapsed / $totalMonths);
            $rows[] = [
                'year' => $year,
                'months' => $months,
                'amount' => $cumulative - $previous,
                'cumulative' => $cumulative,
                'net' => $cost - $cumulative,
            ];
            $previous = $cumulative;
            $year++;
        }

        return $rows;
    }
}
