<?php

namespace App\Http\Controllers\Api\V1\Accounting;

use App\Http\Controllers\Controller;
use App\Http\Resources\ProductResource;
use App\Models\Product;
use App\Services\Audit\AuditLogger;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Validation\Rule;

/**
 * Catalogue de produits et services. Lecture : invoices.view ; écriture : invoices.create / invoices.update.
 * Le compte de produit doit être un compte de produits (classe 7), le compte de charge un compte de charges (classe 6).
 */
class ProductController extends Controller
{
    public function __construct(private readonly AuditLogger $audit) {}

    public function index(Request $request): AnonymousResourceCollection
    {
        $this->authorize('invoices.view');

        $query = Product::query()
            ->with(['incomeAccount', 'expenseAccount'])
            ->when($request->string('search')->trim()->value(), fn ($q, $term) => $q->where('name', 'like', $this->like($term)))
            ->when($request->has('is_active'), fn ($q) => $q->where('is_active', $request->boolean('is_active')))
            ->orderBy('name');

        return $this->listResponse($request, $query, ProductResource::class);
    }

    public function store(Request $request): JsonResponse
    {
        $this->authorize('invoices.create');

        $product = Product::create($this->validated($request) + ['company_id' => $request->user()->company_id]);
        $this->audit->log('product.created', $product, ['name' => $product->name]);

        return ProductResource::make($product->load(['incomeAccount', 'expenseAccount']))->response()->setStatusCode(201);
    }

    public function update(Request $request, Product $product): ProductResource
    {
        $this->authorize('invoices.update');

        $product->fill($this->validated($request, $product));
        $changed = array_keys($product->getDirty());
        $product->save();

        if ($changed !== []) {
            $this->audit->log('product.updated', $product, ['fields' => $changed]);
        }

        return ProductResource::make($product->load(['incomeAccount', 'expenseAccount']));
    }

    /** @return array<string, mixed> */
    private function validated(Request $request, ?Product $product = null): array
    {
        $company = $request->user()->company_id;
        $account = fn (string $type) => [
            'nullable', 'integer',
            Rule::exists('accounts', 'id')->where('company_id', $company)->where('type', $type)->where('is_group', false),
        ];

        return $request->validate([
            'name' => [
                'required', 'string', 'max:150',
                Rule::unique('products', 'name')->where('company_id', $company)->ignore($product?->id),
            ],
            'kind' => ['required', Rule::in(Product::KINDS)],
            'unit_price' => ['required', 'numeric', 'decimal:0,2', 'min:0', 'max:9999999999999'],
            'tax_rate' => ['required', 'numeric', 'decimal:0,2', 'between:0,100'],
            'income_account_id' => $account('income'),
            'expense_account_id' => $account('expense'),
            'is_active' => ['sometimes', 'boolean'],
        ]);
    }
}
