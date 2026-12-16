<?php

namespace App\Models;

use App\Support\LoginAppearanceDefaults;
use Illuminate\Database\Eloquent\Model;

class LoginAppearance extends Model
{
    protected $fillable = [
        'status',
        'config',
    ];

    protected function casts(): array
    {
        return [
            'config' => 'array',
        ];
    }

    public static function current(): self
    {
        return static::query()->firstOrCreate([], [
            'status' => 'draft',
            'config' => LoginAppearanceDefaults::config(),
        ]);
    }

    public function resolvedConfig(): array
    {
        return LoginAppearanceDefaults::merge($this->config);
    }
}
