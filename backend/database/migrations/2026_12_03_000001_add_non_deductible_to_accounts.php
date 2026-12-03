<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** Part non déductible (en %) d'un compte de charges, utilisée par le rapport « Charges non déductibles ». */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('accounts', function (Blueprint $table) {
            if (! Schema::hasColumn('accounts', 'non_deductible_percent')) {
                $table->decimal('non_deductible_percent', 5, 2)->default(0);
            }
        });
    }

    public function down(): void
    {
        Schema::table('accounts', function (Blueprint $table) {
            if (Schema::hasColumn('accounts', 'non_deductible_percent')) {
                $table->dropColumn('non_deductible_percent');
            }
        });
    }
};
