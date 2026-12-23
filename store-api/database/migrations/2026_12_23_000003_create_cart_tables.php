<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('carts', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->nullable()->unique()->constrained()->cascadeOnDelete();
            $table->uuid('guest_key')->nullable()->unique();
            $table->timestamps();
        });
        DB::statement('ALTER TABLE carts ADD CONSTRAINT one_cart_owner
            CHECK ((user_id IS NULL) <> (guest_key IS NULL))');

        Schema::create('cart_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('cart_id')->constrained()->cascadeOnDelete();
            $table->foreignId('variant_id')->index()->constrained()->restrictOnDelete();
            $table->bigInteger('quantity');
            $table->integer('quoted_price_minor');
            $table->unique(['cart_id', 'variant_id']);
            $table->timestamps();
        });
        DB::statement('ALTER TABLE cart_items ADD CONSTRAINT valid_cart_item
            CHECK (quantity > 0 AND quoted_price_minor >= 0)');
    }

    public function down(): void
    {
        Schema::dropIfExists('cart_items');
        Schema::dropIfExists('carts');
    }
};
