<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Réexécutable : si une exécution précédente s'est arrêtée à mi-chemin, seul ce qui manque est créé.
        if (! Schema::hasTable('products')) {
        Schema::create('products', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('company_id')->constrained()->cascadeOnDelete();
            $table->string('name', 150);
            $table->string('kind', 10)->default('service'); // goods | service
            $table->decimal('unit_price', 18, 2)->default(0);
            $table->decimal('tax_rate', 5, 2)->default(0);
            // Compte de produit (classe 7) utilisé en vente, compte de charge (classe 6) utilisé en achat.
            $table->foreignId('income_account_id')->nullable()->constrained('accounts')->nullOnDelete();
            $table->foreignId('expense_account_id')->nullable()->constrained('accounts')->nullOnDelete();
            $table->boolean('is_active')->default(true);
            $table->timestamps();

            $table->unique(['company_id', 'name']);
        });
        }

        if (! Schema::hasColumn('invoices', 'payment_term_id')) {
            Schema::table('invoices', function (Blueprint $table): void {
                $table->foreignId('payment_term_id')->nullable()->after('partner_id')
                    ->constrained('payment_terms')->nullOnDelete();
            });
        }

        if (! Schema::hasColumn('invoice_lines', 'product_id')) {
            Schema::table('invoice_lines', function (Blueprint $table): void {
                $table->foreignId('product_id')->nullable()->after('account_id')
                    ->constrained('products')->nullOnDelete();
            });
        }
    }

    public function down(): void
    {
        Schema::table('invoice_lines', function (Blueprint $table): void {
            $table->dropConstrainedForeignId('product_id');
        });
        Schema::table('invoices', function (Blueprint $table): void {
            $table->dropConstrainedForeignId('payment_term_id');
        });
        Schema::dropIfExists('products');
    }
};
