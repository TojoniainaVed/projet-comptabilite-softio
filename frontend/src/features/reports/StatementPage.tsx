import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Download, Printer, SlidersHorizontal } from 'lucide-react'
import { PageHeader } from '@/components/ui/PageHeader'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Select } from '@/components/ui/Select'
import { DatePicker } from '@/components/ui/DatePicker'
import { LoadingSpinner } from '@/components/ui/Spinner'
import { ErrorState, InlineAlert } from '@/components/feedback/States'
import { useToast } from '@/components/feedback/Toast'
import { useAuth } from '@/features/auth/AuthProvider'
import { customersApi, suppliersApi } from '@/features/partners/api'
import { api } from '@/lib/api-client'
import { errorMessage } from '@/lib/form-errors'
import { cn, formatDate, formatNumber } from '@/lib/utils'
import { findReport } from '@/features/reports/catalog'
import { NonDeductibleModal } from '@/features/reports/NonDeductibleModal'
import { presetRange, periodPresetLabels, accountClassLabels, type PeriodPreset } from '@/features/reports/periods'
import {
  statementToCsv,
  useStatement,
  type StatementParams,
  type StatementRow,
} from '@/features/reports/statements'
import './reports.css'

const rowClass: Record<StatementRow['style'], string> = {
  normal: '',
  section: 'bg-canvas font-semibold text-ink',
  subtitle: 'font-medium text-ink-muted',
  banner: 'bg-brand-50 font-bold tracking-wide text-brand-700 uppercase',
  subtotal: 'border-t border-line font-semibold',
  total: 'border-t border-line bg-canvas font-bold',
  grand: 'border-t-2 border-ink bg-brand-50 font-bold',
}

/** Page unique de tous les états tabulaires : filtres, tableau, notes, export CSV et impression. */
export function StatementPage() {
  const { slug = '' } = useParams()
  const entry = findReport(slug)
  const { can } = useAuth()
  const toast = useToast()
  const year = presetRange('year')
  const [from, setFrom] = useState(entry?.kind === 'ledger' ? '' : year.from)
  const [to, setTo] = useState(entry?.kind === 'ledger' ? '' : year.to)
  const [asOf, setAsOf] = useState(year.to)
  const [cls, setCls] = useState('')
  const [yearFilter, setYearFilter] = useState('')
  const [partnerType, setPartnerType] = useState('customer')
  const [partnerId, setPartnerId] = useState('')
  const [marking, setMarking] = useState(false)
  const customers = customersApi.useOptions()
  const suppliers = suppliersApi.useOptions()
  const partnerChoices = (entry?.kind === 'customer' || partnerType === 'customer' ? customers.data : suppliers.data) ?? []

  const params: StatementParams =
    entry?.kind === 'none'
      ? {}
      : entry?.kind === 'partners' || entry?.kind === 'customer'
        ? {
            from: from || undefined,
            to: to || undefined,
            partner_type: entry.kind === 'partners' ? partnerType : undefined,
            partner_id: partnerId || undefined,
          }
      : entry?.kind === 'year'
        ? { year: yearFilter || undefined }
        : entry?.kind === 'asof'
      ? { as_of: asOf }
      : { from: from || undefined, to: to || undefined, class: entry?.kind === 'ledger' ? cls || undefined : undefined }
  const needsPartner = entry?.kind === 'customer' && !partnerId
  const query = useStatement(slug, params, Boolean(entry?.ready) && !needsPartner)

  if (!entry || !entry.ready) {
    return (
      <>
        <PageHeader title={entry?.label ?? 'Rapport'} />
        <InlineAlert>Ce rapport n'est pas encore disponible.</InlineAlert>
        <Link to="/reports" className="mt-4 inline-block text-sm font-medium text-brand-700 hover:underline">
          Retour aux rapports
        </Link>
      </>
    )
  }

  const statement = query.data

  const exportCsv = async () => {
    if (!statement) return
    try {
      // Le serveur vérifie le droit d'export et journalise l'opération.
      await api.get(`/reports/statements/${slug}`, { ...params, export: 1 })
      const url = URL.createObjectURL(
        new Blob([statementToCsv(statement)], { type: 'text/csv;charset=utf-8;' }),
      )
      const link = document.createElement('a')
      link.href = url
      link.download = `${slug}.csv`
      document.body.appendChild(link)
      link.click()
      link.remove()
      URL.revokeObjectURL(url)
    } catch (error) {
      toast.error(errorMessage(error))
    }
  }

  return (
    <>
      <PageHeader
        title={entry.label}
        description={entry.description}
        breadcrumbs={[{ label: 'Rapports', to: '/reports' }, { label: entry.label }]}
        actions={
          <>
            {slug === 'non-deductible' && can('accounts.update') && (
              <Button
                icon={<SlidersHorizontal className="size-4" aria-hidden="true" />}
                onClick={() => setMarking(true)}
              >
                Paramétrer les comptes
              </Button>
            )}
            {can('reports.export') && (
              <Button
                variant="secondary"
                icon={<Download className="size-4" aria-hidden="true" />}
                disabled={!statement}
                onClick={() => void exportCsv()}
              >
                Exporter (CSV)
              </Button>
            )}
            <Button
              variant="secondary"
              icon={<Printer className="size-4" aria-hidden="true" />}
              onClick={() => window.print()}
            >
              Imprimer
            </Button>
          </>
        }
      />

      <Card className="mb-5 print:hidden">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {entry.kind === 'year' ? (
            <label className="space-y-1.5 text-xs font-medium text-ink-muted">
              Exercice
              <Select value={yearFilter} onChange={(e) => setYearFilter(e.target.value)}>
                <option value="">Plan complet</option>
                {Array.from({ length: 10 }, (_, i) => new Date().getFullYear() + 2 - i).map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </Select>
            </label>
          ) : entry.kind === 'none' ? null : entry.kind === 'asof' ? (
            <label className="space-y-1.5 text-xs font-medium text-ink-muted">
              Situation au
              <DatePicker value={asOf} onChange={(e) => setAsOf(e.target.value)} />
            </label>
          ) : (
            <>
              <label className="space-y-1.5 text-xs font-medium text-ink-muted">
                Date de début
                <DatePicker value={from} onChange={(e) => setFrom(e.target.value)} />
              </label>
              <label className="space-y-1.5 text-xs font-medium text-ink-muted">
                Date de fin
                <DatePicker value={to} onChange={(e) => setTo(e.target.value)} />
              </label>
            </>
          )}
          {entry.kind === 'partners' && (
            <label className="space-y-1.5 text-xs font-medium text-ink-muted">
              Type de partenaire
              <Select
                value={partnerType}
                onChange={(e) => {
                  setPartnerType(e.target.value)
                  setPartnerId('')
                }}
              >
                <option value="customer">Clients</option>
                <option value="supplier">Fournisseurs</option>
              </Select>
            </label>
          )}
          {(entry.kind === 'partners' || entry.kind === 'customer') && (
            <label className="space-y-1.5 text-xs font-medium text-ink-muted">
              {entry.kind === 'customer' ? 'Client' : 'Partenaire (facultatif)'}
              <Select value={partnerId} onChange={(e) => setPartnerId(e.target.value)}>
                <option value="">{entry.kind === 'customer' ? 'Choisir un client…' : 'Tous'}</option>
                {partnerChoices.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </Select>
            </label>
          )}
          {entry.kind === 'ledger' && (
            <label className="space-y-1.5 text-xs font-medium text-ink-muted">
              Classe de comptes
              <Select value={cls} onChange={(e) => setCls(e.target.value)}>
                <option value="">Toutes les classes</option>
                {Object.entries(accountClassLabels).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </Select>
            </label>
          )}
        </div>
        {entry.kind !== 'asof' && entry.kind !== 'year' && entry.kind !== 'none' && (
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-ink-muted">Périodes rapides :</span>
            {(Object.keys(periodPresetLabels) as PeriodPreset[]).map((preset) => {
              const range = presetRange(preset)
              const active = from === range.from && to === range.to
              return (
                <button
                  key={preset}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    setFrom(range.from)
                    setTo(range.to)
                  }}
                  className={cn(
                    'rounded-full border px-3 py-1 text-xs font-medium transition-colors',
                    active
                      ? 'border-brand-600 bg-brand-50 text-brand-700'
                      : 'border-line bg-surface text-ink-muted hover:bg-canvas hover:text-ink',
                  )}
                >
                  {periodPresetLabels[preset]}
                </button>
              )
            })}
          </div>
        )}
      </Card>

      {needsPartner ? (
        <InlineAlert>Choisissez un client pour afficher son relevé.</InlineAlert>
      ) : query.isLoading ? (
        <LoadingSpinner />
      ) : query.isError ? (
        <ErrorState message={errorMessage(query.error)} onRetry={() => void query.refetch()} />
      ) : statement ? (
        <div className="report-print-area">
          <div className="mb-3 hidden print:block">
            <h1 className="text-lg font-semibold">Softio Comptabilité · {statement.title}</h1>
            <p className="text-sm">{statement.subtitle}</p>
          </div>
          <Card padded={false}>
            <div className="border-b border-line px-4 py-3 print:hidden">
              <h2 className="text-sm font-semibold">{statement.title}</h2>
              <p className="text-xs text-ink-muted">{statement.subtitle}</p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-sm">
                <caption className="sr-only">{statement.title}</caption>
                <thead>
                  <tr className="border-b border-line text-xs font-semibold tracking-wide text-ink-muted uppercase">
                    {statement.columns.map((c) => (
                      <th
                        key={c.key}
                        scope="col"
                        className={cn('px-4 py-2.5', c.type === 'amount' ? 'text-right' : 'text-left')}
                      >
                        {c.label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {statement.rows.map((row, i) => (
                    <tr key={i} className={cn('border-b border-line/60', rowClass[row.style])}>
                      {statement.columns.map((c, ci) => {
                        const v = row.cells[c.key]
                        return (
                          <td
                            key={c.key}
                            className={cn(
                              'px-4 py-2',
                              c.type === 'amount' && 'tabular text-right',
                            )}
                            style={ci === 0 || (ci === 1 && !row.cells[statement.columns[0].key]) ? { paddingLeft: `${16 + row.indent * 20}px` } : undefined}
                          >
                            {v == null || v === ''
                              ? ''
                              : c.type === 'amount'
                                ? formatNumber(v)
                                : c.type === 'date'
                                  ? formatDate(v)
                                  : v}
                          </td>
                        )
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {statement.rows.length === 0 && (
              <p className="p-6 text-center text-sm text-ink-muted">
                Aucune écriture validée sur cette période.
              </p>
            )}
          </Card>
          {statement.summary.balanced === false && (
            <InlineAlert>L'état n'est pas équilibré : vérifiez les écritures de la période.</InlineAlert>
          )}
          {statement.notes.length > 0 && (
            <ul className="mt-3 list-disc space-y-1 pl-5 text-xs text-ink-muted">
              {statement.notes.map((n) => (
                <li key={n}>{n}</li>
              ))}
            </ul>
          )}
        </div>
      ) : null}
      <NonDeductibleModal open={marking} onClose={() => setMarking(false)} />
    </>
  )
}
