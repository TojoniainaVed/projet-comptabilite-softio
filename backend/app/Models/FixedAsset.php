<?php

namespace App\Models;

use App\Models\Concerns\BelongsToCompany;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/** Immobilisation amortie de façon linéaire ; chaque dotation annuelle peut être comptabilisée une seule fois. */
class FixedAsset extends Model
{
    use BelongsToCompany;

    protected $fillable = [
        'company_id', 'name', 'in_service_date', 'cost', 'residual_value', 'duration_years',
        'asset_account_id', 'depreciation_account_id', 'expense_account_id', 'is_active',
    ];

    protected $casts = [
        'in_service_date' => 'date',
        'cost' => 'decimal:2',
        'residual_value' => 'decimal:2',
        'is_active' => 'boolean',
    ];

    public function assetAccount(): BelongsTo
    {
        return $this->belongsTo(Account::class, 'asset_account_id');
    }

    public function depreciationAccount(): BelongsTo
    {
        return $this->belongsTo(Account::class, 'depreciation_account_id');
    }

    public function expenseAccount(): BelongsTo
    {
        return $this->belongsTo(Account::class, 'expense_account_id');
    }

    public function postings(): HasMany
    {
        return $this->hasMany(FixedAssetPosting::class);
    }
}
