<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Addon extends Model
{
    protected $fillable = ['key', 'name', 'description', 'price', 'is_active', 'sort_order'];

    protected function casts(): array
    {
        return ['price' => 'integer', 'is_active' => 'boolean', 'sort_order' => 'integer'];
    }

    public function scopeActive($query)
    {
        return $query->where('is_active', true)->orderBy('sort_order');
    }
}
