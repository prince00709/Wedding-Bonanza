<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class SupportMessage extends Model
{
    public const STATUSES = ['open', 'pending', 'resolved', 'closed'];

    public const PRIORITIES = ['low', 'normal', 'high', 'urgent'];

    protected $fillable = ['customer_id', 'name', 'email', 'subject', 'body', 'status', 'priority', 'assigned_to', 'last_reply_at'];

    protected function casts(): array
    {
        return ['last_reply_at' => 'datetime'];
    }

    public function customer(): BelongsTo
    {
        return $this->belongsTo(Customer::class);
    }

    public function assignee(): BelongsTo
    {
        return $this->belongsTo(User::class, 'assigned_to');
    }

    public function replies(): HasMany
    {
        return $this->hasMany(SupportReply::class)->oldest();
    }

    public function ticketNumber(): string
    {
        return sprintf('T-%05d', $this->id);
    }

    public function toAdminArray(): array
    {
        return [
            'id' => $this->id,
            'ticket' => $this->ticketNumber(),
            'name' => $this->name,
            'email' => $this->email,
            'subject' => $this->subject,
            'body' => $this->body,
            'status' => $this->status,
            'priority' => $this->priority ?? 'normal',
            'customer_id' => $this->customer_id,
            'assignee' => $this->relationLoaded('assignee') && $this->assignee ? ['id' => $this->assignee->id, 'name' => $this->assignee->name] : null,
            'replies_count' => $this->replies_count ?? null,
            'last_reply_at' => $this->last_reply_at?->toIso8601String(),
            'created_at' => $this->created_at?->toIso8601String(),
            'updated_at' => $this->updated_at?->toIso8601String(),
        ];
    }
}
