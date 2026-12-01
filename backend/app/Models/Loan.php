<?php

namespace App\Models;

use App\Models\Concerns\BelongsToCompany;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Loan extends Model
{
    use BelongsToCompany;

    public const TYPES = ['annuity', 'constant_principal'];

    protected $fillable = [
        'company_id', 'lender_name', 'principal', 'annual_rate', 'term_months', 'start_date', 'repayment_type',
        'bank_account_id', 'loan_account_id', 'interest_account_id', 'is_active',
    ];

    protected $casts = [
        'start_date' => 'date',
        'principal' => 'decimal:2',
        'annual_rate' => 'decimal:4',
        'is_active' => 'boolean',
    ];

    public function bankAccount(): BelongsTo
    {
        return $this->belongsTo(BankAccount::class);
    }

    public function loanAccount(): BelongsTo
    {
        return $this->belongsTo(Account::class, 'loan_account_id');
    }

    public function interestAccount(): BelongsTo
    {
        return $this->belongsTo(Account::class, 'interest_account_id');
    }

    public function postings(): HasMany
    {
        return $this->hasMany(LoanPosting::class);
    }
}
