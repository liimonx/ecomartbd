<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        foreach (['products', 'variants'] as $table) {
            Schema::table($table, fn (Blueprint $schema) => $schema->bigInteger('catalog_version')->default(1));
        }
    }

    public function down(): void
    {
        foreach (['products', 'variants'] as $table) {
            Schema::table($table, fn (Blueprint $schema) => $schema->dropColumn('catalog_version'));
        }
    }
};
