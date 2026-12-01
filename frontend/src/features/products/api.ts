import { createResource } from '@/lib/resource'
import type { Product } from '@/types/api'

export interface ProductInput {
  name: string
  kind: 'goods' | 'service'
  unit_price: string
  tax_rate: string
  income_account_id: number | null
  expense_account_id: number | null
  is_active: boolean
}

export const productsApi = createResource<Product, ProductInput>('products', '/products')
