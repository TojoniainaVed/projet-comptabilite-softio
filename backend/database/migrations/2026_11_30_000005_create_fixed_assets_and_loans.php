<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('fixed_assets')) {
            Schema::create('fixed_assets', function (Blueprint $table): void {
                $table->engine = 'InnoDB';
                $table->id();
                $table->foreignId('company_id')->constrained()->cascadeOnDelete();
                $table->string('name', 150);
                $table->date('in_service_date');
                $table->decimal('cost', 18, 2);
                $table->decimal('residual_value', 18, 2)->default(0);
                $table->unsignedSmallInteger('duration_years');
                $table->foreignId('asset_account_id')->constrained('accounts')->restrictOnDelete();
                $table->foreignId('depreciation_account_id')->constrained('accounts')->restrictOnDelete();
                $table->foreignId('expense_account_id')->constrained('accounts')->restrictOnDelete();
                $table->boolean('is_active')->default(true);
                $table->timestamps();
            });
        }

        if (! Schema::hasTable('fixed_asset_postings')) {
            Schema::create('fixed_asset_postings', function (Blueprint $table): void {
                $table->engine = 'InnoDB';
                $table->id();
                $table->foreignId('fixed_asset_id')->constrained()->cascadeOnDelete();
                $table->unsignedSmallInteger('year');
                $table->decimal('amount', 18, 2);
                $table->foreignId('journal_entry_id')->constrained()->restrictOnDelete();
                $table->timestamps();

                $table->unique(['fixed_asset_id', 'year']);
            });
        }

        if (! Schema::hasTable('loans')) {
            Schema::create('loans', function (Blueprint $table): void {
                $table->engine = 'InnoDB';
                $table->id();
                $table->foreignId('company_id')->constrained()->cascadeOnDelete();
                $table->string('lender_name', 150);
                $table->decimal('principal', 18, 2);
                $table->decimal('annual_rate', 7, 4);
                $table->unsignedSmallInteger('term_months');
                $table->date('start_date');
                $table->string('repayment_type', 20)->default('annuity'); // annuity | constant_principal
                $table->foreignId('bank_account_id')->constrained('bank_accounts')->restrictOnDelete();
                $table->foreignId('loan_account_id')->constrained('accounts')->restrictOnDelete();
                $table->foreignId('interest_account_id')->constrained('accounts')->restrictOnDelete();
                $table->boolean('is_active')->default(true);
                $table->timestamps();
            });
        }

        if (! Schema::hasTable('loan_postings')) {
            Schema::create('loan_postings', function (Blueprint $table): void {
                $table->engine = 'InnoDB';
                $table->id();
                $table->foreignId('loan_id')->constrained()->cascadeOnDelete();
                // 0 = déblocage des fonds ; 1..n = échéances.
                $table->unsignedSmallInteger('installment_no');
                $table->foreignId('journal_entry_id')->constrained()->restrictOnDelete();
                $table->timestamps();

                $table->unique(['loan_id', 'installment_no']);
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('loan_postings');
        Schema::dropIfExists('loans');
        Schema::dropIfExists('fixed_asset_postings');
        Schema::dropIfExists('fixed_assets');
    }
};
