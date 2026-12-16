<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

class Order extends Model
{
    public const PENDING = 'pending_payment';
    public const AWAITING = 'awaiting_verification';
    public const FAILED = 'payment_failed';
    public const PAID = 'paid';
    public const FULFILLED = 'fulfilled';
    public const CANCELLED = 'cancelled';
    public const REFUNDED = 'refunded';

    /** Allowed transitions: from => [to, ...] */
    public const TRANSITIONS = [
        self::PENDING => [self::PAID, self::FAILED, self::AWAITING, self::CANCELLED],
        self::FAILED => [self::PENDING, self::AWAITING, self::CANCELLED, self::PAID],
        self::AWAITING => [self::PAID, self::FAILED, self::CANCELLED],
        self::PAID => [self::FULFILLED, self::REFUNDED],
        self::FULFILLED => [self::REFUNDED],
        self::CANCELLED => [],
        self::REFUNDED => [],
    ];

    protected $fillable = [
        'number', 'customer_id', 'theme_id', 'status', 'currency', 'subtotal', 'discount_total', 'total',
        'coupon_id', 'coupon_code', 'idempotency_key', 'notes', 'meta', 'ip', 'user_agent',
        'placed_at', 'paid_at', 'fulfilled_at', 'cancelled_at',
    ];

    protected function casts(): array
    {
        return [
            'meta' => 'array',
            'subtotal' => 'integer',
            'discount_total' => 'integer',
            'total' => 'integer',
            'placed_at' => 'datetime',
            'paid_at' => 'datetime',
            'fulfilled_at' => 'datetime',
            'cancelled_at' => 'datetime',
        ];
    }

    public function customer(): BelongsTo
    {
        return $this->belongsTo(Customer::class);
    }

    public function design(): BelongsTo
    {
        return $this->belongsTo(Theme::class, 'theme_id');
    }

    public function coupon(): BelongsTo
    {
        return $this->belongsTo(Coupon::class);
    }

    public function items(): HasMany
    {
        return $this->hasMany(OrderItem::class);
    }

    public function payments(): HasMany
    {
        return $this->hasMany(Payment::class)->latest('id');
    }

    public function invitation(): HasOne
    {
        return $this->hasOne(Invitation::class);
    }

    public function canTransitionTo(string $status): bool
    {
        return in_array($status, self::TRANSITIONS[$this->status] ?? [], true);
    }

    public function isFinal(): bool
    {
        return in_array($this->status, [self::PAID, self::FULFILLED, self::CANCELLED, self::REFUNDED], true);
    }

    public static function nextNumber(): string
    {
        $year = now()->format('Y');
        $last = static::where('number', 'like', "WB-{$year}-%")->orderByDesc('id')->value('number');
        $seq = $last ? ((int) substr($last, -6)) + 1 : 1;

        return sprintf('WB-%s-%06d', $year, $seq);
    }

    public function toPublicArray(bool $withCustomer = false): array
    {
        $this->loadMissing(['items', 'payments', 'invitation', 'design']);

        return [
            'id' => $this->id,
            'number' => $this->number,
            'status' => $this->status,
            'currency' => $this->currency,
            'subtotal' => $this->subtotal,
            'discount_total' => $this->discount_total,
            'total' => $this->total,
            'coupon_code' => $this->coupon_code,
            'design' => $this->design ? ['slug' => $this->design->slug, 'name' => $this->design->name] : null,
            'items' => $this->items->map(fn (OrderItem $i) => [
                'type' => $i->type, 'name' => $i->name, 'unit_price' => $i->unit_price,
                'quantity' => $i->quantity, 'total' => $i->total,
            ])->values(),
            'payments' => $this->payments->map(fn (Payment $p) => [
                'id' => $p->id, 'gateway' => $p->gateway, 'status' => $p->status, 'amount' => $p->amount,
                'method' => $p->method, 'payer_reference' => $p->payer_reference,
                'gateway_txn_id' => $p->gateway_txn_id, 'failure_reason' => $p->failure_reason,
                'paid_at' => $p->paid_at?->toIso8601String(), 'created_at' => $p->created_at?->toIso8601String(),
            ])->values(),
            'invitation' => $this->invitation ? [
                'id' => $this->invitation->id,
                'slug' => $this->invitation->slug,
                'lifecycle' => $this->invitation->lifecycle,
            ] : null,
            'customer' => $withCustomer && $this->customer ? $this->customer->toPublicArray() : null,
            'notes' => $withCustomer ? $this->notes : null,
            'placed_at' => $this->placed_at?->toIso8601String(),
            'paid_at' => $this->paid_at?->toIso8601String(),
            'fulfilled_at' => $this->fulfilled_at?->toIso8601String(),
            'created_at' => $this->created_at?->toIso8601String(),
        ];
    }
}
