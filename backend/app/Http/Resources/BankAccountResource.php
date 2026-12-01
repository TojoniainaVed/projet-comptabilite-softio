<?php

namespace App\Http\Resources;

use App\Support\Money;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin \App\Models\BankAccount */
class BankAccountResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'bank_name' => $this->bank_name,
            'holder_name' => $this->holder_name,
            // Le numéro complet n'est jamais renvoyé : il sert uniquement à vérifier un paiement côté serveur.
            'account_number_masked' => $this->masked(),
            'account' => $this->whenLoaded('account', fn () => [
                'id' => $this->account->id, 'code' => $this->account->code, 'name' => $this->account->name,
            ]),
            'balance' => isset($this->resource->balance_cents) ? Money::fromCents($this->resource->balance_cents) : null,
            'is_active' => $this->is_active,
        ];
    }
}
