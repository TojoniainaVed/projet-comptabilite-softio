<?php

namespace App\Services\Accounting\Reports;

use App\Support\Money;

/**
 * Structure commune de tous les états : titres, colonnes et lignes typées.
 * Le même format alimente l'écran, l'export CSV et l'impression.
 *
 * Types de colonne : text, amount, date. Styles de ligne : normal, section, subtotal, total.
 */
final class ReportTable
{
    /** @var list<array{key:string,label:string,type:string}> */
    private array $columns = [];

    /** @var list<array{style:string,indent:int,cells:array<string,?string>}> */
    private array $rows = [];

    /** @var list<string> */
    private array $notes = [];

    /** @var array<string, mixed> */
    private array $summary = [];

    public function __construct(private readonly string $title, private readonly string $subtitle = '') {}

    public function column(string $key, string $label, string $type = 'text'): self
    {
        $this->columns[] = ['key' => $key, 'label' => $label, 'type' => $type];

        return $this;
    }

    /** @param array<string, int|string|null> $cells montants en centimes (int) ou texte */
    public function row(array $cells, string $style = 'normal', int $indent = 0): self
    {
        $types = array_column($this->columns, 'type', 'key');
        $out = [];
        foreach ($this->columns as $column) {
            $value = $cells[$column['key']] ?? null;
            $out[$column['key']] = $value === null ? null
                : (($types[$column['key']] ?? 'text') === 'amount' && is_int($value) ? Money::fromCents($value) : (string) $value);
        }
        $this->rows[] = ['style' => $style, 'indent' => $indent, 'cells' => $out];

        return $this;
    }

    public function note(string $text): self
    {
        $this->notes[] = $text;

        return $this;
    }

    /** @param array<string, mixed> $summary */
    public function summary(array $summary): self
    {
        $this->summary = $summary;

        return $this;
    }

    /** @return array<string, mixed> */
    public function toArray(): array
    {
        return [
            'title' => $this->title,
            'subtitle' => $this->subtitle,
            'columns' => $this->columns,
            'rows' => $this->rows,
            'notes' => $this->notes,
            'summary' => $this->summary,
        ];
    }
}
