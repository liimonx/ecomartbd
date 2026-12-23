<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('orders', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->restrictOnDelete();
            $table->string('name');
            $table->string('email');
            $table->text('address');
            $table->string('status');
            $table->char('currency', 3);
            $table->bigInteger('total_minor');
            $table->timestamps();
            $table->index(['user_id', 'id']);
        });

        Schema::create('checkout_requests', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->restrictOnDelete();
            $table->uuid('idempotency_key');
            $table->unique(['user_id', 'idempotency_key']);
            $table->foreignId('order_id')->nullable()->unique()->constrained()->restrictOnDelete();
            $table->timestamp('created_at')->useCurrent();
        });

        Schema::create('order_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('order_id')->constrained()->restrictOnDelete();
            $table->string('sku');
            $table->jsonb('product_snapshot');
            $table->jsonb('variant_snapshot');
            $table->integer('quantity');
            $table->integer('unit_price_minor');
            $table->unique(['order_id', 'sku']);
        });

        Schema::create('inventory_movements', function (Blueprint $table) {
            $table->id();
            $table->foreignId('variant_id')->index()->constrained()->restrictOnDelete();
            $table->foreignId('order_item_id')->unique()->constrained()->restrictOnDelete();
            $table->integer('quantity_delta');
            $table->integer('stock_after');
            $table->timestamp('created_at')->useCurrent();
        });

        DB::statement('ALTER TABLE orders ADD CHECK (total_minor >= 0)');
        DB::statement('ALTER TABLE order_items ADD CHECK (quantity > 0 AND unit_price_minor >= 0)');
        DB::statement('ALTER TABLE inventory_movements ADD CHECK (quantity_delta < 0 AND stock_after >= 0)');

        DB::unprepared(<<<'SQL'
            CREATE OR REPLACE FUNCTION protect_order_item() RETURNS trigger LANGUAGE plpgsql AS $$
            BEGIN
                RAISE EXCEPTION 'Order item snapshots cannot be changed';
            END;
            $$;
            CREATE TRIGGER immutable_order_item BEFORE UPDATE OR DELETE ON order_items
            FOR EACH ROW EXECUTE FUNCTION protect_order_item();
        SQL);
    }

    public function down(): void
    {
        Schema::dropIfExists('inventory_movements');
        Schema::dropIfExists('order_items');
        DB::statement('DROP FUNCTION IF EXISTS protect_order_item()');
        Schema::dropIfExists('checkout_requests');
        Schema::dropIfExists('orders');
    }
};
