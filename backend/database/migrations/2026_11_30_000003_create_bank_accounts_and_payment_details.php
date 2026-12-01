<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('bank_accounts')) {
            Schema::create('bank_accounts', function (Blueprint $table): void {
                $table->engine = 'InnoDB';
                $table->id();
                $table->foreignId('company_id')->constrained()->cascadeOnDelete();
                // Compte comptable (classe 5) alimenté par les paiements et les écritures de cette banque.
                $table->foreignId('account_id')->constrained('accounts')->restrictOnDelete();
                $table->string('bank_name', 100);
                $table->string('holder_name', 150)->nullable();
                $table->string('account_number', 40);
                $table->boolean('is_active')->default(true);
                $table->timestamps();

                $table->unique(['company_id', 'account_number']);
                $table->unique('account_id');
            });
        }

        Schema::table('payments', function (Blueprint $table): void {
            if (! Schema::hasColumn('payments', 'bank_account_id')) {
                $table->foreignId('bank_account_id')->nullable()->after('treasury_account_id')
                    ->constrained('bank_accounts')->nullOnDelete();
            }
            // Seuls les 4 derniers chiffres d'une carte sont conservés, jamais le numéro complet.
            if (! Schema::hasColumn('payments', 'card_last4')) {
                $table->string('card_last4', 4)->nullable()->after('reference');
            }
        });
    }

    public function down(): void
    {
        Schema::table('payments', function (Blueprint $table): void {
            $table->dropConstrainedForeignId('bank_account_id');
            $table->dropColumn('card_last4');
        });
        Schema::dropIfExists('bank_accounts');
    }
};
