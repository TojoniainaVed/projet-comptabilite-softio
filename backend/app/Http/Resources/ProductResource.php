<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin \App\Models\Product */
class ProductResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $account = fn ($a) => $a ? ['id' => $a->id, 'code' => $a->code, 'name' => $a->name] : null;

        return [
            'id' => $this->id,
            'name' => $this->name,
            'kind' => $this->kind,
            'unit_price' => $this->unit_price,
            'tax_rate' => $this->tax_rate,
            'income_account_id' => $this->income_account_id,
            'expense_account_id' => $this->expense_account_id,
            'income_account' => $this->whenLoaded('incomeAccount', fn () => $account($this->incomeAccount)),
            'expense_account' => $this->whenLoaded('expenseAccount', fn () => $account($this->expenseAccount)),
            'is_active' => $this->is_active,
        ];
    }
}
