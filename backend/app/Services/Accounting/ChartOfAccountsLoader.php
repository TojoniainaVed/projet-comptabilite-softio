<?php

namespace App\Services\Accounting;

use App\Models\Account;
use App\Models\Company;

/**
 * Charge le plan de comptes recommandé d'un référentiel (PCG 2005 de Madagascar par défaut, PCG français).
 *
 * Idempotent : un compte dont le code existe déjà n'est jamais écrasé (intitulé, statut et rôle restent
 * ceux de l'entreprise) ; seul un rattachement manquant à son compte parent est complété.
 * Opère hors contexte d'authentification : le company_id est donc explicite.
 */
class ChartOfAccountsLoader
{
    /** @return array{created:int,existing:int,total:int} */
    public function load(Company $company, string $template = ChartTemplates::DEFAULT): array
    {
        $created = 0;
        $existing = 0;
        $ids = [];

        $accounts = Account::withoutGlobalScopes()->where('company_id', $company->id)->get()->keyBy('code');

        foreach (ChartTemplates::rows($template) as $row) {
            $account = $accounts->get($row['code']);

            if ($account === null) {
                $account = Account::withoutGlobalScopes()->create([
                    'company_id' => $company->id,
                    'parent_id' => $row['parent'] !== null ? ($ids[$row['parent']] ?? null) : null,
                    'code' => $row['code'],
                    'name' => $row['name'],
                    'type' => $row['type'],
                    'category' => $row['category'],
                    'is_group' => $row['is_group'],
                    'is_active' => true,
                ]);
                $created++;
            } else {
                $existing++;
                // Un compte déjà présent (ancien plan simplifié) est rattaché à sa place dans la hiérarchie.
                if ($account->parent_id === null && $row['parent'] !== null && isset($ids[$row['parent']])) {
                    $account->parent_id = $ids[$row['parent']];
                }
                if ($row['is_group'] && ! $account->is_group && $account->category === null) {
                    $account->is_group = true;
                }
                if ($account->isDirty()) {
                    $account->save();
                }
            }

            $ids[$row['code']] = $account->id;
        }

        return ['created' => $created, 'existing' => $existing, 'total' => count($ids)];
    }
}
