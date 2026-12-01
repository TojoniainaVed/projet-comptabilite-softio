<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasColumn('payments', 'payer_account_last4')) {
            Schema::table('payments', function (Blueprint $table): void {
                // Compte bancaire du client qui paie (facultatif) : seuls les 4 derniers caractères sont conservés.
                $table->string('payer_account_last4', 4)->nullable()->after('card_last4');
            });
        }
    }

    public function down(): void
    {
        Schema::table('payments', function (Blueprint $table): void {
            $table->dropColumn('payer_account_last4');
        });
    }
};
