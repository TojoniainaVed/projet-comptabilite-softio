import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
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

export interface ChartTemplate {
  key: string
  label: string
  description: string
  account_count: number
}

export interface ImportReport {
  created: number
  updated: number
  skipped: number
  errors: { line: number; code: string; message: string }[]
  preview: { code: string; name: string; type: string }[]
  dry_run: boolean
}

/** Référentiels de plan comptable disponibles (PCG 2005 Madagascar, PCG France). */
export const useChartTemplates = () =>
  useQuery({
    queryKey: ['accounts', 'templates'],
    queryFn: ({ signal }) => api.get<{ data: ChartTemplate[] }>('/accounts/templates', undefined, signal),
    select: (r) => r.data,
    staleTime: Infinity,
  })

function useRefreshAccounts() {
  const client = useQueryClient()
  return () =>
    Promise.all([
      client.invalidateQueries({ queryKey: ['accounts'] }),
      client.invalidateQueries({ queryKey: ['products'] }),
      client.invalidateQueries({ queryKey: ['payment-terms'] }),
    ])
}

/** Charge un référentiel de plan comptable (sans écraser les comptes existants). */
export function useLoadPcg() {
  const refresh = useRefreshAccounts()
  return useMutation({
    mutationFn: (template: string) =>
      api.post<{ data: { created: number; existing: number; total: number; label: string } }>(
        '/accounts/load-pcg',
        { template },
      ),
    onSuccess: refresh,
  })
}

/** Importe des comptes depuis un fichier Excel ou CSV ; `dryRun` vérifie sans enregistrer. */
export function useImportAccounts() {
  const refresh = useRefreshAccounts()
  return useMutation({
    mutationFn: ({ file, dryRun, update }: { file: File; dryRun: boolean; update: boolean }) => {
      const form = new FormData()
      form.append('file', file)
      form.append('dry_run', dryRun ? '1' : '0')
      form.append('update', update ? '1' : '0')
      return api.upload<{ data: ImportReport }>('/accounts/import', form)
    },
    onSuccess: (result) => (result.data.dry_run ? undefined : refresh()),
  })
}

/** Exporte le plan comptable complet en Excel : à modifier dans Excel puis à réimporter. */
export const downloadAccountsExcel = () =>
  api.download(
    '/accounts/export',
    `plan-comptable-${new Date().toISOString().slice(0, 10)}.xlsx`,
    undefined,
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  )

export const downloadImportTemplate = () =>
  api.download(
    '/accounts/import-template',
    'modele-import-plan-comptable.xlsx',
    undefined,
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  )

export const accountsApi = createResource<Account, AccountInput>(
  'accounts',
  '/accounts',
)