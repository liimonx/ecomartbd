<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class BkashPayment extends Model
{
    protected $fillable = ['order_id', 'reference'];
}
