<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin \App\Models\Payment */
class PaymentResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'invoice' => $this->whenLoaded('invoice', fn () => [
                'id' => $this->invoice->id,
                'number' => $this->invoice->number,
                'type' => $this->invoice->type,
            ]),
            'invoice_id' => $this->invoice_id,
            'treasury_account' => $this->whenLoaded('treasuryAccount', fn () => [
                'id' => $this->treasuryAccount->id,
                'code' => $this->treasuryAccount->code,
                'name' => $this->treasuryAccount->name,
            ]),
            'bank_account' => $this->whenLoaded('bankAccount', fn () => $this->bankAccount ? [
                'id' => $this->bankAccount->id,
                'bank_name' => $this->bankAccount->bank_name,
                'account_number_masked' => $this->bankAccount->masked(),
            ] : null),
            'card_last4' => $this->card_last4,
            'payer_account_last4' => $this->payer_account_last4,
            'amount' => $this->amount,
            'paid_on' => $this->paid_on->toDateString(),
            'method' => $this->method,
            'reference' => $this->reference,
            'journal_entry_id' => $this->journal_entry_id,
            'created_at' => $this->created_at?->toIso8601String(),
        ];
    }
}
