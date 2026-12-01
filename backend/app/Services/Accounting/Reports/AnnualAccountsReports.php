<?php

namespace App\Services\Accounting\Reports;

use App\Services\Accounting\PcgMadagascar;
use App\Services\Accounting\ReportService;
use App\Support\Money;
use Carbon\Carbon;
use Illuminate\Support\Facades\DB;

/**
 * Comptes annuels présentés selon la structure du PCG 2005 de Madagascar : bilan, compte de résultat par nature,
 * tableau des flux de trésorerie. Les montants viennent exclusivement des écritures validées.
 * Ce sont des états de gestion construits sur le plan de comptes ; ils ne remplacent pas les états certifiés.
 */
class AnnualAccountsReports
{
    public function __construct(private readonly ReportService $reports) {}

    /** @return array<int, array{debit:int,credit:int,code:string,name:string}> soldes cumulés par compte, en centimes */
    private function balances(int $companyId, ?string $from, ?string $to): array
    {
        $out = [];
        foreach ($this->reports->movements($companyId, $from, $to) as $row) {
            $out[(int) $row->id] = [
                'code' => (string) $row->code,
                'name' => (string) $row->name,
                'debit' => Money::toCents($row->debit),
                'credit' => Money::toCents($row->credit),
            ];
        }

        return $out;
    }

    private function shift(string $date): string
    {
        return Carbon::parse($date)->subYear()->toDateString();
    }

    // ------------------------------------------------------------------
    // Bilan
    // ------------------------------------------------------------------

    /** Section et libellé du poste d'un compte ; $net = débit − crédit. @return array{0:string,1:string} */
    private function balanceBucket(string $code, int $net): array
    {
        $two = (int) substr($code, 0, 2);

        switch ($code[0]) {
            case '1':
                return $two <= 14 ? ['equity', 'Capital, réserves et report à nouveau'] : ['noncurrent_liab', 'Provisions et emprunts à long terme'];
            case '2':
                return match (true) {
                    $two === 20 => ['noncurrent_asset', 'Immobilisations incorporelles'],
                    $two >= 21 && $two <= 23 => ['noncurrent_asset', 'Immobilisations corporelles'],
                    $two === 26 || $two === 27 => ['noncurrent_asset', 'Immobilisations financières'],
                    default => ['noncurrent_asset', 'Amortissements et pertes de valeur des immobilisations'],
                };
            case '3':
                return $two === 39 ? ['current_asset', 'Pertes de valeur sur stocks'] : ['current_asset', 'Stocks et en-cours'];
            case '4':
                if ($net >= 0) {
                    return ['current_asset', $two === 41 ? 'Clients et comptes rattachés' : 'Autres créances et comptes de tiers débiteurs'];
                }

                return ['current_liab', match (true) {
                    $two === 40 => 'Fournisseurs et comptes rattachés',
                    $two === 42 || $two === 43 => 'Personnel et organismes sociaux',
                    $two === 44 => 'État et collectivités publiques',
                    default => 'Autres dettes et comptes de tiers créditeurs',
                }];
            default: // classe 5
                return $net >= 0 ? ['current_asset', 'Trésorerie et équivalents de trésorerie'] : ['current_liab', 'Concours bancaires et trésorerie passive'];
        }
    }

    /** @return array{buckets: array<string, array<string,int>>, result:int} */
    private function bilanFigures(int $companyId, string $asOf): array
    {
        $buckets = [];
        $result = 0;

        foreach ($this->balances($companyId, null, $asOf) as $b) {
            $net = $b['debit'] - $b['credit'];
            if ($b['code'][0] === '6' || $b['code'][0] === '7') {
                $result -= $net; // produits (crédit) − charges (débit)

                continue;
            }
            if (! ctype_digit($b['code'][0]) || $b['code'][0] === '0' || $b['code'][0] > '7') {
                continue;
            }
            [$section, $label] = $this->balanceBucket($b['code'], $net);
            $amount = in_array($section, ['noncurrent_asset', 'current_asset'], true) ? $net : -$net;
            $buckets[$section][$label] = ($buckets[$section][$label] ?? 0) + $amount;
        }

        return ['buckets' => $buckets, 'result' => $result];
    }

    public function balanceSheet(int $companyId, string $asOf): array
    {
        $n = $this->bilanFigures($companyId, $asOf);
        $p = $this->bilanFigures($companyId, $this->shift($asOf));

        $t = (new ReportTable('Bilan', 'Au '.Carbon::parse($asOf)->format('d/m/Y').' — comparé au '.Carbon::parse($this->shift($asOf))->format('d/m/Y')))
            ->column('label', 'Poste')
            ->column('n', 'Exercice N', 'amount')
            ->column('p', 'Exercice N-1', 'amount');

        $sum = fn (array $f, string $section) => array_sum($f['buckets'][$section] ?? []);
        $emit = function (string $heading, array $sections) use ($t, $n, $p): array {
            $t->row(['label' => $heading], 'section');
            $tn = 0;
            $tp = 0;
            foreach ($sections as [$key, $title]) {
                $labels = array_unique([...array_keys($n['buckets'][$key] ?? []), ...array_keys($p['buckets'][$key] ?? [])]);
                sort($labels);
                if ($title !== null) {
                    $t->row(['label' => $title], 'subtitle', 1);
                }
                foreach ($labels as $label) {
                    $a = $n['buckets'][$key][$label] ?? 0;
                    $b = $p['buckets'][$key][$label] ?? 0;
                    $tn += $a;
                    $tp += $b;
                    $t->row(['label' => $label, 'n' => $a, 'p' => $b], 'normal', 2);
                }
            }

            return [$tn, $tp];
        };

        $t->row(['label' => 'ACTIF'], 'banner');
        [$a1n, $a1p] = $emit('Actifs non courants', [['noncurrent_asset', null]]);
        $t->row(['label' => 'Total actifs non courants', 'n' => $a1n, 'p' => $a1p], 'subtotal');
        [$a2n, $a2p] = $emit('Actifs courants', [['current_asset', null]]);
        $t->row(['label' => 'Total actifs courants', 'n' => $a2n, 'p' => $a2p], 'subtotal');
        $t->row(['label' => 'TOTAL ACTIF', 'n' => $a1n + $a2n, 'p' => $a1p + $a2p], 'total');

        $t->row(['label' => 'PASSIF'], 'banner');
        $t->row(['label' => 'Capitaux propres'], 'section');
        $eqLabels = array_unique([...array_keys($n['buckets']['equity'] ?? []), ...array_keys($p['buckets']['equity'] ?? [])]);
        $e1n = $e1p = 0;
        foreach ($eqLabels as $label) {
            $a = $n['buckets']['equity'][$label] ?? 0;
            $b = $p['buckets']['equity'][$label] ?? 0;
            $e1n += $a;
            $e1p += $b;
            $t->row(['label' => $label, 'n' => $a, 'p' => $b], 'normal', 2);
        }
        $t->row(['label' => 'Résultat de l\'exercice (non clôturé)', 'n' => $n['result'], 'p' => $p['result']], 'normal', 2);
        $e1n += $n['result'];
        $e1p += $p['result'];
        $t->row(['label' => 'Total capitaux propres', 'n' => $e1n, 'p' => $e1p], 'subtotal');
        [$l1n, $l1p] = $emit('Passifs non courants', [['noncurrent_liab', null]]);
        $t->row(['label' => 'Total passifs non courants', 'n' => $l1n, 'p' => $l1p], 'subtotal');
        [$l2n, $l2p] = $emit('Passifs courants', [['current_liab', null]]);
        $t->row(['label' => 'Total passifs courants', 'n' => $l2n, 'p' => $l2p], 'subtotal');
        $totalN = $e1n + $l1n + $l2n;
        $totalP = $e1p + $l1p + $l2p;
        $t->row(['label' => 'TOTAL CAPITAUX PROPRES ET PASSIFS', 'n' => $totalN, 'p' => $totalP], 'total');

        $t->summary(['balanced' => ($a1n + $a2n) === $totalN, 'total_assets' => Money::fromCents($a1n + $a2n)]);
        $t->note('Le résultat de l\'exercice est calculé à partir des classes 6 et 7 : la clôture comptable n\'est pas automatisée.');
        $t->note('Les soldes des comptes de tiers et de trésorerie sont classés à l\'actif ou au passif selon leur sens.');

        return $t->toArray();
    }

    // ------------------------------------------------------------------
    // Compte de résultat par nature
    // ------------------------------------------------------------------

    /** @return array<string, array<string,int>> section => poste => montant (produits +, charges +) */
    private function resultFigures(int $companyId, string $from, string $to): array
    {
        $out = [];
        foreach ($this->balances($companyId, $from, $to) as $b) {
            $code = $b['code'];
            if ($code[0] !== '6' && $code[0] !== '7') {
                continue;
            }
            $two = substr($code, 0, 2);
            $three = substr($code, 0, 3);
            $net = $b['debit'] - $b['credit'];
            $income = $code[0] === '7';
            $amount = $income ? -$net : $net;

            [$section, $label] = match (true) {
                $two === '70' => ['op_income', 'Ventes de produits, marchandises et prestations'],
                $two === '71' || $two === '72' => ['op_income', 'Production stockée et immobilisée'],
                $two === '74' => ['op_income', 'Subventions d\'exploitation'],
                $two === '75' => ['op_income', 'Autres produits opérationnels'],
                $three === '781' || $three === '785' => ['op_income', 'Reprises d\'exploitation'],
                $two === '76' || $three === '786' => ['fin_income', 'Produits financiers'],
                $two === '77' => ['ext_income', 'Éléments extraordinaires (produits)'],
                $two === '60' => ['op_expense', 'Achats consommés'],
                $two === '61' || $two === '62' => ['op_expense', 'Services extérieurs et autres services extérieurs'],
                $two === '63' => ['op_expense', 'Impôts, taxes et versements assimilés'],
                $two === '64' => ['op_expense', 'Charges de personnel'],
                $two === '65' => ['op_expense', 'Autres charges des activités ordinaires'],
                $two === '68' => ['op_expense', 'Dotations aux amortissements, provisions et pertes de valeur'],
                $two === '66' => ['fin_expense', 'Charges financières'],
                $two === '67' => ['ext_expense', 'Éléments extraordinaires (charges)'],
                $two === '69' => ['tax', 'Impôts sur les bénéfices'],
                default => $income ? ['op_income', 'Autres produits'] : ['op_expense', 'Autres charges'],
            };
            $out[$section][$label] = ($out[$section][$label] ?? 0) + $amount;
        }

        return $out;
    }

    public function incomeStatement(int $companyId, string $from, string $to): array
    {
        $n = $this->resultFigures($companyId, $from, $to);
        $p = $this->resultFigures($companyId, $this->shift($from), $this->shift($to));
        $fmt = fn (string $d) => Carbon::parse($d)->format('d/m/Y');

        $t = (new ReportTable('Compte de résultat (par nature)', 'Du '.$fmt($from).' au '.$fmt($to).' — comparé à la même période de l\'année précédente'))
            ->column('label', 'Poste')
            ->column('n', 'Exercice N', 'amount')
            ->column('p', 'Exercice N-1', 'amount');

        $block = function (string $heading, string $key) use ($t, $n, $p): array {
            $t->row(['label' => $heading], 'section');
            $labels = array_unique([...array_keys($n[$key] ?? []), ...array_keys($p[$key] ?? [])]);
            sort($labels);
            $tn = $tp = 0;
            foreach ($labels as $label) {
                $a = $n[$key][$label] ?? 0;
                $b = $p[$key][$label] ?? 0;
                $tn += $a;
                $tp += $b;
                $t->row(['label' => $label, 'n' => $a, 'p' => $b], 'normal', 1);
            }
            $t->row(['label' => 'Total '.mb_strtolower($heading), 'n' => $tn, 'p' => $tp], 'subtotal');

            return [$tn, $tp];
        };

        [$oin, $oip] = $block('Produits d\'exploitation', 'op_income');
        [$oen, $oep] = $block('Charges d\'exploitation', 'op_expense');
        $t->row(['label' => 'RÉSULTAT D\'EXPLOITATION', 'n' => $oin - $oen, 'p' => $oip - $oep], 'total');
        [$fin, $fip] = $block('Produits financiers', 'fin_income');
        [$fen, $fep] = $block('Charges financières', 'fin_expense');
        $t->row(['label' => 'RÉSULTAT FINANCIER', 'n' => $fin - $fen, 'p' => $fip - $fep], 'total');
        $ordN = $oin - $oen + $fin - $fen;
        $ordP = $oip - $oep + $fip - $fep;
        $t->row(['label' => 'RÉSULTAT DES ACTIVITÉS ORDINAIRES', 'n' => $ordN, 'p' => $ordP], 'total');
        [$xin, $xip] = $block('Produits extraordinaires', 'ext_income');
        [$xen, $xep] = $block('Charges extraordinaires', 'ext_expense');
        $t->row(['label' => 'RÉSULTAT EXTRAORDINAIRE', 'n' => $xin - $xen, 'p' => $xip - $xep], 'total');
        [$tn, $tp] = $block('Impôts sur les bénéfices', 'tax');
        $netN = $ordN + $xin - $xen - $tn;
        $netP = $ordP + $xip - $xep - $tp;
        $t->row(['label' => 'RÉSULTAT NET DE L\'EXERCICE', 'n' => $netN, 'p' => $netP], 'grand');
        $t->summary(['net_result' => Money::fromCents($netN)]);

        return $t->toArray();
    }

    // ------------------------------------------------------------------
    // Tableau des flux de trésorerie (méthode directe, d'après les écritures)
    // ------------------------------------------------------------------

    private function flowCategory(string $code): string
    {
        if ($code[0] === '2' || in_array(substr($code, 0, 3), ['404', '405', '462'], true)) {
            return 'investing';
        }
        if ($code[0] === '1' || substr($code, 0, 2) === '45') {
            return 'financing';
        }

        return 'operating';
    }

    public function cashFlow(int $companyId, string $from, string $to): array
    {
        $isTreasury = fn (string $code) => $code[0] === '5';

        $opening = 0;
        foreach ($this->balances($companyId, null, $this->shiftDay($from)) as $b) {
            if ($isTreasury($b['code'])) {
                $opening += $b['debit'] - $b['credit'];
            }
        }

        // Chaque ligne hors trésorerie d'une écriture qui touche la trésorerie contribue à hauteur de son opposé.
        $rows = DB::table('journal_entry_lines as l')
            ->join('journal_entries as e', 'e.id', '=', 'l.journal_entry_id')
            ->join('accounts as a', 'a.id', '=', 'l.account_id')
            ->where('e.company_id', $companyId)
            ->whereIn('e.status', ['posted', 'reversed'])
            ->whereDate('e.entry_date', '>=', $from)
            ->whereDate('e.entry_date', '<=', $to)
            ->whereIn('e.id', function ($q) use ($companyId) {
                $q->select('l2.journal_entry_id')->from('journal_entry_lines as l2')
                    ->join('accounts as a2', 'a2.id', '=', 'l2.account_id')
                    ->where('a2.company_id', $companyId)
                    ->where('a2.code', 'like', '5%');
            })
            ->where('a.code', 'not like', '5%')
            ->selectRaw('a.code as code, SUM(l.debit) as debit, SUM(l.credit) as credit')
            ->groupBy('a.code')->orderBy('a.code')->get();

        $flows = [];
        foreach ($rows as $r) {
            $code = (string) $r->code;
            $amount = Money::toCents($r->credit) - Money::toCents($r->debit);
            $group = substr($code, 0, 2);
            $label = PcgMadagascar::ACCOUNTS[$group] ?? 'Compte '.$group;
            $key = $this->flowCategory($code);
            $flows[$key][$label] = ($flows[$key][$label] ?? 0) + $amount;
        }

        $closing = 0;
        foreach ($this->balances($companyId, null, $to) as $b) {
            if ($isTreasury($b['code'])) {
                $closing += $b['debit'] - $b['credit'];
            }
        }

        $fmt = fn (string $d) => Carbon::parse($d)->format('d/m/Y');
        $t = (new ReportTable('Tableau des flux de trésorerie', 'Du '.$fmt($from).' au '.$fmt($to).' — méthode directe'))
            ->column('label', 'Flux')
            ->column('amount', 'Montant', 'amount');

        $t->row(['label' => 'Trésorerie à l\'ouverture', 'amount' => $opening], 'total');
        $total = 0;
        foreach (['operating' => 'Flux liés aux activités opérationnelles', 'investing' => 'Flux liés aux activités d\'investissement', 'financing' => 'Flux liés aux activités de financement'] as $key => $title) {
            $t->row(['label' => $title], 'section');
            $sub = 0;
            $lines = $flows[$key] ?? [];
            ksort($lines);
            foreach ($lines as $label => $amount) {
                $sub += $amount;
                $t->row(['label' => $label, 'amount' => $amount], 'normal', 1);
            }
            $total += $sub;
            $t->row(['label' => 'Total '.mb_strtolower($title), 'amount' => $sub], 'subtotal');
        }
        $t->row(['label' => 'VARIATION DE TRÉSORERIE DE LA PÉRIODE', 'amount' => $total], 'total');
        $t->row(['label' => 'TRÉSORERIE À LA CLÔTURE', 'amount' => $closing], 'grand');
        $t->summary(['consistent' => $opening + $total === $closing]);
        $t->note('Chaque flux est la contrepartie, dans les écritures validées, d\'un mouvement des comptes de classe 5.');
        if ($opening + $total !== $closing) {
            $t->note('Écart : des virements internes entre comptes de trésorerie ou des écritures sans contrepartie hors classe 5 expliquent la différence.');
        }

        return $t->toArray();
    }

    private function shiftDay(string $date): string
    {
        return Carbon::parse($date)->subDay()->toDateString();
    }
}
