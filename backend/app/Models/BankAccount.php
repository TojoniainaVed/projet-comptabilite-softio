<?php

namespace App\Models;

use App\Models\Concerns\BelongsToCompany;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** Compte bancaire de l'entreprise, relié à un compte comptable de classe 5. */
class BankAccount extends Model
{
    use BelongsToCompany;

    protected $fillable = ['company_id', 'account_id', 'bank_name', 'holder_name', 'account_number', 'is_active'];

    protected $casts = ['is_active' => 'boolean'];

    public function account(): BelongsTo
    {
        return $this->belongsTo(Account::class);
    }

    /** Numéro normalisé (majuscules, sans espaces ni tirets) pour comparer ce qui est saisi à ce qui est enregistré. */
    public static function normalize(string $number): string
    {
        return strtoupper(preg_replace('/[^0-9A-Za-z]/', '', $number) ?? '');
    }

    public function masked(): string
    {
        $n = $this->account_number;

        return '•••• '.substr($n, -4);
    }
}
