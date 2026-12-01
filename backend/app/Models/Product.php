<?php

namespace App\Models;

use App\Models\Concerns\BelongsToCompany;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** Produit ou service vendu/acheté, relié à ses comptes comptables (produit en vente, charge en achat). */
class Product extends Model
{
    use BelongsToCompany;

    public const KINDS = ['goods', 'service'];

    protected $fillable = [
        'company_id', 'name', 'kind', 'unit_price', 'tax_rate',
        'income_account_id', 'expense_account_id', 'is_active',
    ];

    protected $casts = [
        'unit_price' => 'decimal:2',
        'tax_rate' => 'decimal:2',
        'is_active' => 'boolean',
    ];

    public function incomeAccount(): BelongsTo
    {
        return $this->belongsTo(Account::class, 'income_account_id');
    }

    public function expenseAccount(): BelongsTo
    {
        return $this->belongsTo(Account::class, 'expense_account_id');
    }
}
