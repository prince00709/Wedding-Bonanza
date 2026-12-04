<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class CoupleDetail extends Model
{
    protected $fillable = [
        'invitation_id',
        'bride_first_name',
        'bride_last_name',
        'bride_full_name',
        'bride_bio',
        'bride_photo',
        'groom_first_name',
        'groom_last_name',
        'groom_full_name',
        'groom_bio',
        'groom_photo',
        'couple_story',
    ];

    public function invitation(): BelongsTo
    {
        return $this->belongsTo(Invitation::class);
    }
}
