<?php

namespace App\Services\Accounting;

use App\Exceptions\BusinessRuleException;

/** Référentiels de plan comptable proposés à l'entreprise (Madagascar par défaut). */
final class ChartTemplates
{
    public const DEFAULT = 'pcg2005-mg';

    /** @return array<string, array{label:string,description:string,class:class-string}> */
    public static function all(): array
    {
        return [
            'pcg2005-mg' => [
                'label' => 'PCG 2005 — Madagascar',
                'description' => 'Plan Comptable Général 2005 (arrêté n° 025/2005). TVA : comptes 4456 et 4457.',
                'class' => PcgMadagascar::class,
            ],
            'pcg-fr' => [
                'label' => 'PCG — France',
                'description' => 'Plan Comptable Général français (ANC 2014-03). TVA : comptes 44566 et 44571.',
                'class' => PcgFrance::class,
            ],
        ];
    }

    /** @return list<array{code:string,name:string,type:string,category:?string,parent:?string,is_group:bool}> */
    public static function rows(string $key): array
    {
        $templates = self::all();
        if (! isset($templates[$key])) {
            throw new BusinessRuleException('Référentiel de plan comptable inconnu.', 'unknown_chart_template');
        }

        return $templates[$key]['class']::all();
    }

    public static function label(string $key): string
    {
        return self::all()[$key]['label'] ?? $key;
    }
}
