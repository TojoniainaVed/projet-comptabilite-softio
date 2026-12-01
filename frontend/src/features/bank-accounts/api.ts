import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api-client'
import type { BankAccount } from '@/types/api'

export interface BankAccountInput {
  bank_name: string
  holder_name: string | null
  account_number: string
  account_id: number | null
  opening_balance: string | null
  opening_date: string | null
}

export const useBankAccounts = (activeOnly = false) =>
  useQuery({
    queryKey: ['bank-accounts', activeOnly],
    queryFn: ({ signal }) =>
      api.get<{ data: BankAccount[] }>('/bank-accounts', activeOnly ? { is_active: 1 } : undefined, signal),
    select: (r) => r.data,
  })

export function useBankAccountActions() {
  const client = useQueryClient()
  const refresh = () =>
    Promise.all([
      client.invalidateQueries({ queryKey: ['bank-accounts'] }),
      client.invalidateQueries({ queryKey: ['accounts'] }),
      client.invalidateQueries({ queryKey: ['journal-entries'] }),
      client.invalidateQueries({ queryKey: ['reports'] }),
    ])
  return {
    create: useMutation({
      mutationFn: (input: BankAccountInput) => api.post<{ data: BankAccount }>('/bank-accounts', input),
      onSuccess: refresh,
    }),
    update: useMutation({
      mutationFn: ({ id, input }: { id: number; input: Partial<BankAccount> }) =>
        api.put<{ data: BankAccount }>(`/bank-accounts/${id}`, input),
      onSuccess: refresh,
    }),
  }
}
