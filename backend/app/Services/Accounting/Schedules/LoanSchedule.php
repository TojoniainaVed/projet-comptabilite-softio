<?php

namespace App\Services\Accounting\Schedules;

/**
 * Tableau d'amortissement d'un emprunt à échéances mensuelles : annuités constantes ou amortissement constant du capital.
 * Montants en centimes entiers ; la dernière échéance solde exactement le capital restant dû.
 */
final class LoanSchedule
{
    /** @return list<array{no:int, date:string, payment:int, principal:int, interest:int, balance:int}> */
    public static function compute(int $principal, float $annualRate, int $termMonths, string $startDate, string $type): array
    {
        $n = max($termMonths, 1);
        $r = $annualRate / 100 / 12;
        $balance = $principal;
        $annuity = $r > 0 ? (int) round($principal * $r / (1 - (1 + $r) ** -$n)) : intdiv($principal, $n);
        $constant = intdiv($principal, $n);

        $rows = [];
        for ($k = 1; $k <= $n; $k++) {
            $interest = (int) round($balance * $r);
            if ($k === $n) {
                $capital = $balance;
            } elseif ($type === 'constant_principal') {
                $capital = $constant;
            } else {
                $capital = max($annuity - $interest, 0);
            }
            $balance -= $capital;
            $rows[] = [
                'no' => $k,
                'date' => self::addMonths($startDate, $k),
                'payment' => $capital + $interest,
                'principal' => $capital,
                'interest' => $interest,
                'balance' => $balance,
            ];
        }

        return $rows;
    }

    /** Ajoute des mois en gardant le même jour (ramené au dernier jour du mois si besoin). */
    public static function addMonths(string $date, int $months): string
    {
        $d = new \DateTimeImmutable($date);
        $day = (int) $d->format('j');
        $first = $d->modify('first day of this month')->modify("+$months months");
        $last = (int) $first->format('t');

        return $first->setDate((int) $first->format('Y'), (int) $first->format('n'), min($day, $last))->format('Y-m-d');
    }
}
