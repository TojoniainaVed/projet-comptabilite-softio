<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class FixedAssetPosting extends Model
{
    protected $fillable = ['fixed_asset_id', 'year', 'amount', 'journal_entry_id'];
}
