<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->string('role')->default('customer');
        });
        Schema::table('carts', function (Blueprint $table) {
            $table->uuid('quote_id')->nullable();
            $table->json('quote')->nullable();
        });
        Schema::table('orders', function (Blueprint $table) {
            $table->uuid('quote_id')->nullable();
            $table->bigInteger('subtotal_minor')->default(0);
            $table->bigInteger('shipping_minor')->default(0);
            $table->bigInteger('discount_minor')->default(0);
            $table->bigInteger('tax_minor')->default(0);
            $table->string('fulfillment_status')->default('unfulfilled')->index();
            $table->string('payment_status')->default('unpaid')->index();
            $table->string('payment_method')->default('test');
            $table->string('tracking_number')->nullable();
        });
        DB::statement('UPDATE orders SET subtotal_minor = total_minor');
        DB::statement('ALTER TABLE orders ADD CONSTRAINT valid_order_totals CHECK (
            subtotal_minor >= discount_minor AND discount_minor >= 0 AND shipping_minor >= 0 AND tax_minor >= 0
            AND total_minor = subtotal_minor - discount_minor + shipping_minor + tax_minor
        )');

        Schema::create('staff_actions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->index()->constrained()->restrictOnDelete();
            $table->string('action');
            $table->string('subject_type');
            $table->bigInteger('subject_id');
            $table->index(['subject_type', 'subject_id']);
            $table->string('reason');
            $table->jsonb('before');
            $table->jsonb('after');
            $table->timestamp('created_at')->useCurrent();
        });

        Schema::create('stock_adjustments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('staff_action_id')->constrained()->restrictOnDelete();
            $table->foreignId('variant_id')->index()->constrained()->restrictOnDelete();
            // A sale can be reversed only once. Manual corrections have no sale reference.
            $table->foreignId('inventory_movement_id')->nullable()->unique()->constrained()->restrictOnDelete();
            $table->integer('quantity_delta');
            $table->integer('stock_after');
            $table->timestamp('created_at')->useCurrent();
        });
        DB::statement('ALTER TABLE stock_adjustments ADD CHECK (quantity_delta <> 0 AND stock_after >= 0)');
    }

    public function down(): void
    {
        Schema::dropIfExists('stock_adjustments');
        Schema::dropIfExists('staff_actions');
        DB::statement('ALTER TABLE orders DROP CONSTRAINT valid_order_totals');
        Schema::table('orders', function (Blueprint $table) {
            $table->dropColumn(['quote_id', 'subtotal_minor', 'shipping_minor', 'discount_minor', 'tax_minor',
                'fulfillment_status', 'payment_status', 'payment_method', 'tracking_number']);
        });
        Schema::table('carts', fn (Blueprint $table) => $table->dropColumn(['quote_id', 'quote']));
        Schema::table('users', fn (Blueprint $table) => $table->dropColumn('role'));
    }
};
