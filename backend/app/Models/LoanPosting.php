<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class LoanPosting extends Model
{
    protected $fillable = ['loan_id', 'installment_no', 'journal_entry_id'];
}
