<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        foreach (['products', 'collections'] as $name) {
            Schema::create($name, function (Blueprint $table) use ($name) {
                $table->id();
                $table->string('slug')->unique();
                $table->string('name');
                if ($name === 'products') {
                    $table->text('description');
                }
                $table->boolean('published')->default(false);
                $table->index(['published', 'id']);
                $table->timestamps();
            });
        }

        Schema::create('variants', function (Blueprint $table) {
            $table->id();
            $table->foreignId('product_id')->constrained()->cascadeOnDelete();
            $table->string('sku')->unique();
            $table->string('name');
            $table->string('value');
            $table->integer('position');
            $table->unique(['product_id', 'position']);
            $table->integer('price_minor');
            $table->integer('regular_price_minor')->nullable();
            $table->integer('stock')->default(0);
            $table->timestamps();
        });

        DB::statement('ALTER TABLE variants ADD CONSTRAINT valid_variant CHECK (
            stock >= 0 AND position >= 0 AND price_minor >= 0
            AND (regular_price_minor IS NULL OR regular_price_minor > price_minor)
        )');

        Schema::create('product_images', function (Blueprint $table) {
            $table->id();
            $table->foreignId('product_id')->constrained()->cascadeOnDelete();
            $table->text('path');
            $table->integer('position');
            $table->unique(['product_id', 'position']);
        });

        Schema::create('collection_product', function (Blueprint $table) {
            $table->foreignId('collection_id')->constrained()->cascadeOnDelete();
            $table->foreignId('product_id')->index()->constrained()->cascadeOnDelete();
            $table->integer('position');
            $table->primary(['collection_id', 'product_id']);
            $table->index(['collection_id', 'position']);
        });

        Schema::create('related_products', function (Blueprint $table) {
            $table->foreignId('product_id')->constrained()->cascadeOnDelete();
            $table->foreignId('related_id')->index()->constrained('products')->cascadeOnDelete();
            $table->integer('position');
            $table->primary(['product_id', 'related_id']);
            $table->index(['product_id', 'position']);
        });
    }

    public function down(): void
    {
        foreach (['related_products', 'collection_product', 'product_images', 'variants', 'collections', 'products'] as $name) {
            Schema::dropIfExists($name);
        }
    }
};
