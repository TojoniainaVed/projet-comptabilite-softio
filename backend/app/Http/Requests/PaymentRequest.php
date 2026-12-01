<?php

namespace App\Http\Requests;

use App\Models\Payment;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class PaymentRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'amount' => ['required', 'numeric', 'decimal:0,2', 'gt:0', 'max:9999999999999'],
            'paid_on' => ['required', 'date'],
            'method' => ['required', Rule::in(Payment::METHODS)],
            // Espèces : compte de caisse. Virement, chèque ou carte : compte bancaire enregistré, dont le numéro est vérifié.
            'treasury_account_id' => ['required_if:method,cash', 'nullable', 'integer', Rule::exists('accounts', 'id')->where('company_id', $this->user()->company_id)],
            'bank_account_id' => ['required_unless:method,cash', 'nullable', 'integer', Rule::exists('bank_accounts', 'id')->where('company_id', $this->user()->company_id)],
            // Facture fournisseur : numéro de VOTRE compte, vérifié. Facture client : numéro du compte du client, facultatif.
            'bank_account_number' => ['nullable', 'string', 'max:40'],
            'card_number' => ['required_if:method,card', 'nullable', 'string', 'max:25'],
            'reference' => ['nullable', 'string', 'max:100'],
        ];
    }
}
