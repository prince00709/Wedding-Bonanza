<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class OrderItem extends Model
{
    protected $fillable = ['order_id', 'type', 'theme_id', 'addon_id', 'name', 'unit_price', 'quantity', 'total'];

    protected function casts(): array
    {
        return ['unit_price' => 'integer', 'quantity' => 'integer', 'total' => 'integer'];
    }
}
