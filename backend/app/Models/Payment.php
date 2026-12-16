<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Payment extends Model
{
    protected $fillable = [
        'order_id', 'gateway', 'gateway_txn_id', 'status', 'amount', 'currency', 'method',
        'payer_reference', 'paid_at', 'failure_reason', 'raw',
    ];

    protected function casts(): array
    {
        return ['amount' => 'integer', 'raw' => 'array', 'paid_at' => 'datetime'];
    }

    public function order(): BelongsTo
    {
        return $this->belongsTo(Order::class);
    }

    public function events(): HasMany
    {
        return $this->hasMany(PaymentEvent::class);
    }

    public function log(string $type, array $payload = [], bool $verified = false): void
    {
        $redacted = collect($payload)->except(['store_passwd', 'store_password', 'card_no', 'card_number', 'cvv'])->all();
        $this->events()->create(['type' => $type, 'payload' => $redacted, 'verified' => $verified, 'created_at' => now()]);
    }
}
