<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class PaymentEvent extends Model
{
    public $timestamps = false;

    protected $fillable = ['payment_id', 'type', 'payload', 'verified', 'created_at'];

    protected function casts(): array
    {
        return ['payload' => 'array', 'verified' => 'boolean', 'created_at' => 'datetime'];
    }
}
