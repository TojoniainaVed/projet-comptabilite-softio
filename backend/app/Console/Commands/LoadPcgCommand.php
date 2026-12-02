<?php

namespace App\Console\Commands;

use App\Models\Company;
use App\Services\Accounting\ChartOfAccountsLoader;
use App\Services\Accounting\CompanyAccountingBootstrap;
use Illuminate\Console\Command;

/** Charge le plan comptable PCG 2005 (Madagascar) pour une entreprise ou pour toutes, sans écraser l'existant. */
class LoadPcgCommand extends Command
{
    protected $signature = 'comptabilite:charger-pcg {company? : Identifiant de l\'entreprise (toutes par défaut)} {--plan=pcg2005-mg : Référentiel (pcg2005-mg ou pcg-fr)}';

    protected $description = 'Charge le plan comptable PCG 2005 de Madagascar, les produits et conditions de paiement de départ';

    public function handle(ChartOfAccountsLoader $loader, CompanyAccountingBootstrap $bootstrap): int
    {
        $companies = Company::query()->when($this->argument('company'), fn ($q, $id) => $q->whereKey($id))->get();

        foreach ($companies as $company) {
            $result = $loader->load($company, (string) $this->option('plan'));
            $bootstrap->ensurePaymentTerms($company);
            $bootstrap->ensureStarterProducts($company);
            $this->info("{$company->name} : {$result['created']} compte(s) créé(s), {$result['existing']} déjà présent(s).");
        }

        if ($companies->isEmpty()) {
            $this->warn('Aucune entreprise trouvée.');
        }

        return self::SUCCESS;
    }
}
