<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class SupportReply extends Model
{
    protected $fillable = ['support_message_id', 'user_id', 'body', 'is_internal', 'attachments', 'emailed'];

    protected function casts(): array
    {
        return [
            'is_internal' => 'boolean',
            'emailed' => 'boolean',
            'attachments' => 'array',
        ];
    }

    public function ticket(): BelongsTo
    {
        return $this->belongsTo(SupportMessage::class, 'support_message_id');
    }

    public function author(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    public function toAdminArray(): array
    {
        return [
            'id' => $this->id,
            'body' => $this->body,
            'is_internal' => $this->is_internal,
            'emailed' => $this->emailed,
            'attachments' => $this->attachments ?? [],
            'author' => $this->author ? ['id' => $this->author->id, 'name' => $this->author->name] : null,
            'created_at' => $this->created_at?->toIso8601String(),
        ];
    }
}
