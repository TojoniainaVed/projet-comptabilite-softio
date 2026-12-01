import { useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api-client'

export interface StatementColumn {
  key: string
  label: string
  type: 'text' | 'amount' | 'date'
}

export interface StatementRow {
  style: 'normal' | 'section' | 'subtitle' | 'banner' | 'subtotal' | 'total' | 'grand'
  indent: number
  cells: Record<string, string | null>
}

export interface Statement {
  title: string
  subtitle: string
  columns: StatementColumn[]
  rows: StatementRow[]
  notes: string[]
  summary: Record<string, unknown>
}

export interface StatementParams {
  from?: string
  to?: string
  as_of?: string
  class?: string
  year?: string
  partner_type?: string
  partner_id?: string
}

export const useStatement = (slug: string, params: StatementParams, enabled = true) =>
  useQuery({
    queryKey: ['reports', 'statement', slug, params],
    queryFn: ({ signal }) =>
      api.get<{ data: Statement }>(`/reports/statements/${slug}`, { ...params }, signal),
    select: (r) => r.data,
    enabled,
  })

const csvCell = (value: string) => `"${value.replace(/"/g, '""')}"`

/** Construit le CSV (UTF-8 avec BOM, séparateur « ; ») de l'état affiché. */
export function statementToCsv(statement: Statement): string {
  const lines = [statement.columns.map((c) => csvCell(c.label)).join(';')]
  for (const row of statement.rows) {
    lines.push(
      statement.columns
        .map((c) => {
          const v = row.cells[c.key] ?? ''
          return c.type === 'amount' ? v.replace('.', ',') : csvCell(v)
        })
        .join(';'),
    )
  }
  return '\uFEFF' + lines.join('\r\n')
}
