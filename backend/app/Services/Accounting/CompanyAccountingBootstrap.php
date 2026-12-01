<?php

namespace App\Services\Accounting;

use App\Models\Company;
use App\Models\FiscalYear;
use App\Models\Journal;
use App\Models\Account;
use App\Models\PaymentTerm;
use App\Models\Product;
use App\Models\Tax;

/**
 * Prépare la comptabilité d'une nouvelle entreprise : plan comptable de départ, journaux et exercice courant.
 *
 * Le plan de comptes chargé est le plan recommandé du PCG 2005 de Madagascar (classes 1 à 7) ;
 * chaque entreprise l'adapte ensuite à ses besoins.
 * Opère hors contexte d'authentification : les modèles sont donc créés avec un company_id explicite.
 */
class CompanyAccountingBootstrap
{
    /** @var list<array{0:string,1:int,2:bool}> nom, jours, fin de mois */
    public const PAYMENT_TERMS = [
        ['Paiement immédiat', 0, false],
        ['10 jours', 10, false],
        ['15 jours', 15, false],
        ['30 jours', 30, false],
        ['45 jours', 45, false],
        ['60 jours', 60, false],
        ['30 jours fin de mois', 30, true],
        ['45 jours fin de mois', 45, true],
    ];

    /** @var list<array{0:string,1:string,2:?string,3:?string}> nom, nature, compte de produit, compte de charge */
    public const STARTER_PRODUCTS = [
        ['Vente de produits finis', 'goods', '701', null],
        ['Vente de marchandises', 'goods', '707', '607'],
        ['Vente de travaux', 'service', '704', null],
        ['Vente d\'études', 'service', '705', '617'],
        ['Prestation de services', 'service', '706', '622'],
        ['Produits des activités annexes', 'service', '708', null],
        ['Matières premières', 'goods', null, '601'],
        ['Fournitures de bureau', 'goods', null, '606'],
        ['Location', 'service', '758', '613'],
        ['Entretien et réparations', 'service', null, '615'],
        ['Assurances', 'service', null, '616'],
        ['Honoraires', 'service', null, '622'],
        ['Publicité', 'service', null, '623'],
        ['Télécommunications', 'service', null, '626'],
        ['Frais bancaires', 'service', null, '627'],
    ];

    /** @var list<array{0:string,1:string,2:string}> */
    private const JOURNALS = [
        ['VEN', 'Journal des ventes', 'sales'],
        ['ACH', 'Journal des achats', 'purchases'],
        ['BNK', 'Journal de banque', 'bank'],
        ['CSH', 'Journal de caisse', 'cash'],
        ['OD', 'Opérations diverses', 'general'],
    ];

    /** Conditions de paiement proposées par défaut (sans écraser celles de l'entreprise). */
    public function ensurePaymentTerms(Company $company): void
    {
        foreach (self::PAYMENT_TERMS as [$name, $days, $endOfMonth]) {
            PaymentTerm::withoutGlobalScopes()->firstOrCreate(
                ['company_id' => $company->id, 'name' => $name],
                ['days' => $days, 'end_of_month' => $endOfMonth, 'is_active' => true],
            );
        }
    }

    /** Produits et services de départ, chacun relié à son compte du PCG 2005 (classe 7 ou classe 6). */
    public function ensureStarterProducts(Company $company): void
    {
        $accounts = Account::withoutGlobalScopes()->where('company_id', $company->id)->pluck('id', 'code');

        foreach (self::STARTER_PRODUCTS as [$name, $kind, $income, $expense]) {
            Product::withoutGlobalScopes()->firstOrCreate(
                ['company_id' => $company->id, 'name' => $name],
                [
                    'kind' => $kind,
                    'unit_price' => 0,
                    'tax_rate' => 20,
                    'income_account_id' => $income !== null ? ($accounts[$income] ?? null) : null,
                    'expense_account_id' => $expense !== null ? ($accounts[$expense] ?? null) : null,
                    'is_active' => true,
                ],
            );
        }
    }

    public function run(Company $company, ?int $year = null): void
    {
        $year ??= (int) now()->format('Y');

        (new ChartOfAccountsLoader)->load($company);

        foreach (self::JOURNALS as [$code, $name, $type]) {
            Journal::withoutGlobalScopes()->firstOrCreate(
                ['company_id' => $company->id, 'code' => $code],
                ['name' => $name, 'type' => $type, 'is_active' => true],
            );
        }

        foreach ([['TVA 20 % (ventes)', 'sales'], ['TVA 20 % (achats)', 'purchases']] as [$name, $scope]) {
            Tax::withoutGlobalScopes()->firstOrCreate(
                ['company_id' => $company->id, 'name' => $name, 'scope' => $scope],
                ['rate' => 20, 'is_active' => true],
            );
        }

        $this->ensurePaymentTerms($company);
        $this->ensureStarterProducts($company);

        FiscalYear::withoutGlobalScopes()->firstOrCreate(
            ['company_id' => $company->id, 'name' => (string) $year],
            ['starts_on' => "$year-01-01", 'ends_on' => "$year-12-31", 'status' => FiscalYear::STATUS_OPEN],
        );
    }
}
