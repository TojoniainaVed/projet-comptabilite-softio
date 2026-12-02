<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** Document d'origine (PDF ou image) rattaché à une facture enregistrée, conservé comme justificatif. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('invoices', function (Blueprint $table) {
            if (! Schema::hasColumn('invoices', 'document_path')) {
                $table->string('document_path')->nullable();
            }
            if (! Schema::hasColumn('invoices', 'document_name')) {
                $table->string('document_name', 255)->nullable();
            }
            if (! Schema::hasColumn('invoices', 'document_mime')) {
                $table->string('document_mime', 100)->nullable();
            }
            if (! Schema::hasColumn('invoices', 'document_size')) {
                $table->unsignedInteger('document_size')->nullable();
            }
        });
    }

    public function down(): void
    {
        Schema::table('invoices', function (Blueprint $table) {
            foreach (['document_path', 'document_name', 'document_mime', 'document_size'] as $column) {
                if (Schema::hasColumn('invoices', $column)) {
                    $table->dropColumn($column);
                }
            }
        });
    }
};
