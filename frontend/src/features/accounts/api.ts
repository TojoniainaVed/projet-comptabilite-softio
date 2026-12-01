import { useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api-client'
import { createResource } from '@/lib/resource'
import type { Account, AccountType } from '@/types/api'

export interface AccountInput {
  code: string
  name: string
  type: AccountType
  category: string | null
  parent_id: number | null
  is_group: boolean
  is_active: boolean
}

/** Charge le plan comptable PCG 2005 (sans écraser les comptes existants). */
export function useLoadPcg() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: () =>
      api.post<{ data: { created: number; existing: number; total: number } }>('/accounts/load-pcg'),
    onSuccess: () =>
      Promise.all([
        client.invalidateQueries({ queryKey: ['accounts'] }),
        client.invalidateQueries({ queryKey: ['products'] }),
        client.invalidateQueries({ queryKey: ['payment-terms'] }),
      ]),
  })
}

export const accountsApi = createResource<Account, AccountInput>(
  'accounts',
  '/accounts',
)