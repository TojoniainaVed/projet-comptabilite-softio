import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { ListChecks, Plus } from 'lucide-react'
import { z } from 'zod'
import { PageHeader } from '@/components/ui/PageHeader'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { Modal } from '@/components/ui/Modal'
import { FormField } from '@/components/ui/FormField'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { DatePicker } from '@/components/ui/DatePicker'
import { InlineAlert } from '@/components/feedback/States'
import { useToast } from '@/components/feedback/Toast'
import { useAuth } from '@/features/auth/AuthProvider'
import { accountsApi } from '@/features/accounts/api'
import { useBankAccounts } from '@/features/bank-accounts/api'
import { useLoanActions, useLoans } from '@/features/assets/api'
import { applyApiErrors, errorMessage } from '@/lib/form-errors'
import { moneyString } from '@/lib/validation'
import { formatDate, formatMoney, todayIso } from '@/lib/utils'
import type { Loan } from '@/types/api'

const typeLabels: Record<Loan['repayment_type'], string> = {
  annuity: 'Annuités constantes',
  constant_principal: 'Amortissement constant',
}

const schema = z.object({
  lender_name: z.string().trim().min(1, 'Indiquez le prêteur.').max(150),
  principal: moneyString('Montant invalide.'),
  annual_rate: z.string().regex(/^\d{1,3}([.,]\d{1,4})?$/, 'Taux invalide.'),
  term_months: z.string().regex(/^\d{1,3}$/, 'Durée en mois.'),
  start_date: z.string().min(1, 'Date obligatoire.'),
  repayment_type: z.enum(['annuity', 'constant_principal']),
  bank_account_id: z.string().min(1, 'Choisissez la banque.'),
  loan_account_id: z.string().min(1, 'Choisissez le compte d\'emprunt.'),
  interest_account_id: z.string().min(1, 'Choisissez le compte d\'intérêts.'),
})
type Values = z.infer<typeof schema>

/** Emprunts : saisie, échéancier mensuel, et comptabilisation du déblocage puis de chaque échéance. */
export function LoansPage() {
  const { can } = useAuth()
  const query = useLoans()
  const [creating, setCreating] = useState(false)
  const [planOf, setPlanOf] = useState<number | null>(null)
  const loan = query.data?.find((l) => l.id === planOf)

  const columns: Column<Loan>[] = [
    { key: 'lender', header: 'Prêteur', cell: (l) => <span className="font-medium">{l.lender_name}</span> },
    { key: 'principal', header: 'Capital', align: 'right', cell: (l) => <span className="tabular">{formatMoney(l.principal)}</span> },
    { key: 'rate', header: 'Taux annuel', align: 'right', cell: (l) => `${Number(l.annual_rate)} %` },
    { key: 'term', header: 'Durée', align: 'right', cell: (l) => `${l.term_months} mois` },
    { key: 'type', header: 'Remboursement', cell: (l) => typeLabels[l.repayment_type] },
    { key: 'start', header: 'Déblocage', cell: (l) => formatDate(l.start_date) },
    {
      key: 'posted',
      header: 'Échéances comptabilisées',
      align: 'right',
      cell: (l) => `${l.plan.filter((p) => p.posted).length} / ${l.plan.length}`,
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      cell: (l) => (
        <Button variant="ghost" size="sm" icon={<ListChecks className="size-4" aria-hidden="true" />} onClick={() => setPlanOf(l.id)}>
          Échéancier
        </Button>
      ),
    },
  ]

  return (
    <>
      <PageHeader
        title="Emprunts"
        description="Le bouton « Comptabiliser » écrit le déblocage (débit banque, crédit 16x) puis chaque échéance (capital et intérêts contre la banque). Rien ne s'écrit sans votre clic."
      />
      <Card
        padded={false}
        actions={
          can('entries.create') && (
            <Button size="sm" icon={<Plus className="size-4" aria-hidden="true" />} onClick={() => setCreating(true)}>
              Nouvel emprunt
            </Button>
          )
        }
      >
        <DataTable
          caption="Liste des emprunts"
          columns={columns}
          rows={query.data}
          rowKey={(l) => l.id}
          loading={query.isLoading}
          error={query.isError ? errorMessage(query.error) : null}
          onRetry={() => void query.refetch()}
          emptyTitle="Aucun emprunt"
          emptyDescription="Ajoutez un emprunt pour obtenir son échéancier."
        />
      </Card>
      {creating && <CreateModal onClose={() => setCreating(false)} />}
      {loan && <PlanModal loan={loan} onClose={() => setPlanOf(null)} />}
    </>
  )
}

function PlanModal({ loan, onClose }: { loan: Loan; onClose: () => void }) {
  const { can } = useAuth()
  const toast = useToast()
  const { postStep } = useLoanActions()
  const [error, setError] = useState<string | null>(null)
  const canPost = can('entries.create')
  const nextNo = (loan.plan.find((p) => !p.posted)?.no ?? 0)
  const totalInterest = loan.plan.reduce((sum, p) => sum + Number(p.interest), 0)

  const post = async (no: number, message: string) => {
    setError(null)
    try {
      await postStep.mutateAsync({ id: loan.id, no })
      toast.success(message)
    } catch (e) {
      setError(errorMessage(e))
    }
  }

  return (
    <Modal open onClose={onClose} title={`Échéancier — ${loan.lender_name}`} size="lg" footer={<Button variant="secondary" onClick={onClose}>Fermer</Button>}>
      {error && <InlineAlert>{error}</InlineAlert>}
      <div className="mb-3 flex flex-wrap items-center gap-3 text-sm">
        <span>Total des intérêts : <strong className="tabular">{formatMoney(totalInterest.toFixed(2))}</strong></span>
        {loan.disbursement_posted ? (
          <span className="text-xs font-medium text-ink-muted">Déblocage comptabilisé</span>
        ) : (
          canPost && (
            <Button size="sm" variant="secondary" loading={postStep.isPending && postStep.variables?.no === 0} onClick={() => void post(0, 'Déblocage comptabilisé.')}>
              Comptabiliser le déblocage
            </Button>
          )
        )}
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] text-sm">
          <thead>
            <tr className="border-b border-line text-xs font-semibold tracking-wide text-ink-muted uppercase">
              <th className="px-3 py-2 text-left">N°</th>
              <th className="px-3 py-2 text-left">Date</th>
              <th className="px-3 py-2 text-right">Mensualité</th>
              <th className="px-3 py-2 text-right">Capital</th>
              <th className="px-3 py-2 text-right">Intérêts</th>
              <th className="px-3 py-2 text-right">Restant dû</th>
              <th className="px-3 py-2 text-right">Écriture</th>
            </tr>
          </thead>
          <tbody>
            {loan.plan.map((row) => (
              <tr key={row.no} className="border-b border-line/60">
                <td className="px-3 py-2 font-medium">{row.no}</td>
                <td className="px-3 py-2">{formatDate(row.date)}</td>
                <td className="px-3 py-2 text-right tabular">{formatMoney(row.payment)}</td>
                <td className="px-3 py-2 text-right tabular">{formatMoney(row.principal)}</td>
                <td className="px-3 py-2 text-right tabular">{formatMoney(row.interest)}</td>
                <td className="px-3 py-2 text-right tabular">{formatMoney(row.balance)}</td>
                <td className="px-3 py-2 text-right">
                  {row.posted ? (
                    <span className="text-xs font-medium text-ink-muted">Comptabilisée</span>
                  ) : canPost && loan.disbursement_posted && row.no === nextNo ? (
                    <Button size="sm" variant="secondary" loading={postStep.isPending && postStep.variables?.no === row.no} onClick={() => void post(row.no, `Échéance ${row.no} comptabilisée.`)}>
                      Comptabiliser
                    </Button>
                  ) : (
                    '—'
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-xs text-ink-muted">
        Les échéances se comptabilisent dans l'ordre, après le déblocage, et seulement si le solde de la banque est suffisant.
      </p>
    </Modal>
  )
}

function CreateModal({ onClose }: { onClose: () => void }) {
  const toast = useToast()
  const { create } = useLoanActions()
  const banks = useBankAccounts(true)
  const loanAccounts = accountsApi.useOptions({ is_active: 1, is_group: 0, class: '16' })
  const interestAccounts = accountsApi.useOptions({ is_active: 1, is_group: 0, class: '66' })
  const [formError, setFormError] = useState<string | null>(null)
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      lender_name: '',
      principal: '',
      annual_rate: '',
      term_months: '12',
      start_date: todayIso(),
      repayment_type: 'annuity',
      bank_account_id: '',
      loan_account_id: '',
      interest_account_id: '',
    },
  })

  const onSubmit = handleSubmit(async (v) => {
    setFormError(null)
    try {
      await create.mutateAsync({
        lender_name: v.lender_name,
        principal: v.principal.replace(',', '.'),
        annual_rate: v.annual_rate.replace(',', '.'),
        term_months: Number(v.term_months),
        start_date: v.start_date,
        repayment_type: v.repayment_type,
        bank_account_id: Number(v.bank_account_id),
        loan_account_id: Number(v.loan_account_id),
        interest_account_id: Number(v.interest_account_id),
      })
      toast.success('Emprunt ajouté.')
      onClose()
    } catch (error) {
      setFormError(applyApiErrors(error, setError))
    }
  })

  const options = (list?: { id: number; code: string; name: string }[]) =>
    list?.map((a) => (
      <option key={a.id} value={a.id}>
        {a.code} — {a.name}
      </option>
    ))

  return (
    <Modal
      open
      onClose={onClose}
      title="Nouvel emprunt"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Annuler</Button>
          <Button type="submit" form="loan-form" loading={isSubmitting}>Enregistrer</Button>
        </>
      }
    >
      <form id="loan-form" onSubmit={onSubmit} noValidate className="space-y-4">
        {formError && <InlineAlert>{formError}</InlineAlert>}
        <FormField label="Prêteur" error={errors.lender_name?.message} required>
          {(c) => <Input {...c} {...register('lender_name')} />}
        </FormField>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="Capital emprunté" error={errors.principal?.message} required>
            {(c) => <Input {...c} inputMode="decimal" className="text-right tabular" {...register('principal')} />}
          </FormField>
          <FormField label="Taux annuel (%)" error={errors.annual_rate?.message} required>
            {(c) => <Input {...c} inputMode="decimal" className="text-right tabular" {...register('annual_rate')} />}
          </FormField>
          <FormField label="Durée (mois)" error={errors.term_months?.message} required>
            {(c) => <Input {...c} inputMode="numeric" {...register('term_months')} />}
          </FormField>
          <FormField label="Date de déblocage" error={errors.start_date?.message} required>
            {(c) => <DatePicker {...c} {...register('start_date')} />}
          </FormField>
        </div>
        <FormField label="Type de remboursement" error={errors.repayment_type?.message} required>
          {(c) => (
            <Select {...c} {...register('repayment_type')}>
              <option value="annuity">Annuités constantes (mensualité fixe)</option>
              <option value="constant_principal">Amortissement constant du capital</option>
            </Select>
          )}
        </FormField>
        <FormField label="Banque (réception et remboursement)" error={errors.bank_account_id?.message} required>
          {(c) => (
            <Select {...c} {...register('bank_account_id')}>
              <option value="">Sélectionner…</option>
              {banks.data?.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.bank_name} — {b.account_number_masked}
                </option>
              ))}
            </Select>
          )}
        </FormField>
        <FormField label="Compte d'emprunt (16x)" error={errors.loan_account_id?.message} required>
          {(c) => (
            <Select {...c} {...register('loan_account_id')}>
              <option value="">Sélectionner…</option>
              {options(loanAccounts.data)}
            </Select>
          )}
        </FormField>
        <FormField label="Compte d'intérêts (66x)" error={errors.interest_account_id?.message} required>
          {(c) => (
            <Select {...c} {...register('interest_account_id')}>
              <option value="">Sélectionner…</option>
              {options(interestAccounts.data)}
            </Select>
          )}
        </FormField>
      </form>
    </Modal>
  )
}
