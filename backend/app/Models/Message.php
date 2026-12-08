<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Message extends Model
{
    protected $fillable = ['company_id', 'sender_id', 'recipient_id', 'body', 'read_at'];

    protected $casts = ['read_at' => 'datetime'];
}
