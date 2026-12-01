import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api-client'
import type { FixedAsset, Loan } from '@/types/api'

export interface FixedAssetInput {
  name: string
  in_service_date: string
  cost: string
  residual_value: string
  duration_years: number
  asset_account_id: number
  depreciation_account_id: number
  expense_account_id: number
}

export interface LoanInput {
  lender_name: string
  principal: string
  annual_rate: string
  term_months: number
  start_date: string
  repayment_type: 'annuity' | 'constant_principal'
  bank_account_id: number
  loan_account_id: number
  interest_account_id: number
}

export const useFixedAssets = () =>
  useQuery({
    queryKey: ['fixed-assets'],
    queryFn: ({ signal }) => api.get<{ data: FixedAsset[] }>('/fixed-assets', undefined, signal),
    select: (r) => r.data,
  })

export const useLoans = () =>
  useQuery({
    queryKey: ['loans'],
    queryFn: ({ signal }) => api.get<{ data: Loan[] }>('/loans', undefined, signal),
    select: (r) => r.data,
  })

/** Après une comptabilisation, les écritures, les rapports et les soldes bancaires changent. */
function useRefresh() {
  const client = useQueryClient()
  return () =>
    Promise.all(
      ['fixed-assets', 'loans', 'journal-entries', 'reports', 'bank-accounts', 'dashboard'].map((key) =>
        client.invalidateQueries({ queryKey: [key] }),
      ),
    )
}

export function useAssetActions() {
  const refresh = useRefresh()
  return {
    create: useMutation({
      mutationFn: (input: FixedAssetInput) => api.post<{ data: FixedAsset }>('/fixed-assets', input),
      onSuccess: refresh,
    }),
    postDepreciation: useMutation({
      mutationFn: ({ id, year }: { id: number; year: number }) =>
        api.post<{ data: FixedAsset }>(`/fixed-assets/${id}/depreciations/${year}`),
      onSuccess: refresh,
    }),
  }
}

export function useLoanActions() {
  const refresh = useRefresh()
  return {
    create: useMutation({
      mutationFn: (input: LoanInput) => api.post<{ data: Loan }>('/loans', input),
      onSuccess: refresh,
    }),
    postStep: useMutation({
      mutationFn: ({ id, no }: { id: number; no: number }) =>
        api.post<{ data: Loan }>(`/loans/${id}/steps/${no}`),
      onSuccess: refresh,
    }),
  }
}
