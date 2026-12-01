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
import { useAssetActions, useFixedAssets } from '@/features/assets/api'
import { applyApiErrors, errorMessage } from '@/lib/form-errors'
import { moneyString } from '@/lib/validation'
import { formatDate, formatMoney, todayIso } from '@/lib/utils'
import type { FixedAsset } from '@/types/api'

const schema = z.object({
  name: z.string().trim().min(1, 'La désignation est obligatoire.').max(150),
  in_service_date: z.string().min(1, 'Date obligatoire.'),
  cost: moneyString('Montant invalide.'),
  residual_value: moneyString('Montant invalide.'),
  duration_years: z.string().regex(/^\d{1,2}$/, 'Durée en années (1 à 50).'),
  asset_account_id: z.string().min(1, 'Choisissez le compte du bien.'),
  depreciation_account_id: z.string().min(1, 'Choisissez le compte d\'amortissement.'),
  expense_account_id: z.string().min(1, 'Choisissez le compte de dotation.'),
})
type Values = z.infer<typeof schema>

/** Immobilisations : saisie des biens, plan d'amortissement linéaire et comptabilisation année par année. */
export function FixedAssetsPage() {
  const { can } = useAuth()
  const query = useFixedAssets()
  const [creating, setCreating] = useState(false)
  const [planOf, setPlanOf] = useState<number | null>(null)
  const asset = query.data?.find((a) => a.id === planOf)

  const columns: Column<FixedAsset>[] = [
    { key: 'name', header: 'Bien', cell: (a) => <span className="font-medium">{a.name}</span> },
    { key: 'date', header: 'Mise en service', cell: (a) => formatDate(a.in_service_date) },
    { key: 'cost', header: 'Valeur d\'acquisition', align: 'right', cell: (a) => <span className="tabular">{formatMoney(a.cost)}</span> },
    { key: 'duration', header: 'Durée', align: 'right', cell: (a) => `${a.duration_years} an(s)` },
    { key: 'account', header: 'Compte', cell: (a) => (a.asset_account ? `${a.asset_account.code} — ${a.asset_account.name}` : '—') },
    {
      key: 'posted',
      header: 'Dotations comptabilisées',
      align: 'right',
      cell: (a) => `${a.plan.filter((p) => p.posted).length} / ${a.plan.length}`,
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      cell: (a) => (
        <Button variant="ghost" size="sm" icon={<ListChecks className="size-4" aria-hidden="true" />} onClick={() => setPlanOf(a.id)}>
          Plan d'amortissement
        </Button>
      ),
    },
  ]

  return (
    <>
      <PageHeader
        title="Immobilisations"
        description="Amortissement linéaire. Le bouton « Comptabiliser » écrit la dotation d'une année (débit 681, crédit 28x) ; rien ne s'écrit sans votre clic."
      />
      <Card
        padded={false}
        actions={
          can('entries.create') && (
            <Button size="sm" icon={<Plus className="size-4" aria-hidden="true" />} onClick={() => setCreating(true)}>
              Nouvelle immobilisation
            </Button>
          )
        }
      >
        <DataTable
          caption="Liste des immobilisations"
          columns={columns}
          rows={query.data}
          rowKey={(a) => a.id}
          loading={query.isLoading}
          error={query.isError ? errorMessage(query.error) : null}
          onRetry={() => void query.refetch()}
          emptyTitle="Aucune immobilisation"
          emptyDescription="Ajoutez un bien pour obtenir son plan d'amortissement."
        />
      </Card>
      {creating && <CreateModal onClose={() => setCreating(false)} />}
      {asset && <PlanModal asset={asset} onClose={() => setPlanOf(null)} />}
    </>
  )
}

function PlanModal({ asset, onClose }: { asset: FixedAsset; onClose: () => void }) {
  const { can } = useAuth()
  const toast = useToast()
  const { postDepreciation } = useAssetActions()
  const [error, setError] = useState<string | null>(null)

  return (
    <Modal open onClose={onClose} title={`Plan d'amortissement — ${asset.name}`} size="lg" footer={<Button variant="secondary" onClick={onClose}>Fermer</Button>}>
      {error && <InlineAlert>{error}</InlineAlert>}
      <div className="overflow-x-auto">
        <table className="w-full min-w-[520px] text-sm">
          <thead>
            <tr className="border-b border-line text-xs font-semibold tracking-wide text-ink-muted uppercase">
              <th className="px-3 py-2 text-left">Année</th>
              <th className="px-3 py-2 text-right">Mois</th>
              <th className="px-3 py-2 text-right">Dotation</th>
              <th className="px-3 py-2 text-right">Amort. cumulés</th>
              <th className="px-3 py-2 text-right">Valeur nette</th>
              <th className="px-3 py-2 text-right">Écriture</th>
            </tr>
          </thead>
          <tbody>
            {asset.plan.map((row) => (
              <tr key={row.year} className="border-b border-line/60">
                <td className="px-3 py-2 font-medium">{row.year}</td>
                <td className="px-3 py-2 text-right tabular">{row.months}</td>
                <td className="px-3 py-2 text-right tabular">{formatMoney(row.amount)}</td>
                <td className="px-3 py-2 text-right tabular">{formatMoney(row.cumulative)}</td>
                <td className="px-3 py-2 text-right tabular">{formatMoney(row.net)}</td>
                <td className="px-3 py-2 text-right">
                  {row.posted ? (
                    <span className="text-xs font-medium text-ink-muted">Comptabilisée</span>
                  ) : can('entries.create') ? (
                    <Button
                      size="sm"
                      variant="secondary"
                      loading={postDepreciation.isPending && postDepreciation.variables?.year === row.year}
                      onClick={async () => {
                        setError(null)
                        try {
                          await postDepreciation.mutateAsync({ id: asset.id, year: row.year })
                          toast.success(`Dotation ${row.year} comptabilisée.`)
                        } catch (e) {
                          setError(errorMessage(e))
                        }
                      }}
                    >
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
        Écriture au 31 décembre de l'année : débit {asset.expense_account?.code}, crédit {asset.depreciation_account?.code}.
      </p>
    </Modal>
  )
}

function CreateModal({ onClose }: { onClose: () => void }) {
  const toast = useToast()
  const { create } = useAssetActions()
  const assetAccounts = accountsApi.useOptions({ is_active: 1, type: 'asset', is_group: 0 })
  const depAccounts = accountsApi.useOptions({ is_active: 1, is_group: 0, class: '28' })
  const expAccounts = accountsApi.useOptions({ is_active: 1, type: 'expense', is_group: 0 })
  const [formError, setFormError] = useState<string | null>(null)
  const {
    register,
    handleSubmit,
    setError,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: '',
      in_service_date: todayIso(),
      cost: '',
      residual_value: '0',
      duration_years: '5',
      asset_account_id: '',
      depreciation_account_id: '',
      expense_account_id: '',
    },
  })

  /** Compte du bien choisi : le compte d'amortissement (280, 281, 282) et la dotation (681) sont proposés. */
  const suggest = (accountId: string) => {
    const account = assetAccounts.data?.find((a) => String(a.id) === accountId)
    if (!account) return
    const dep = depAccounts.data?.find((a) => a.code === `28${account.code.slice(1, 2)}`)
    if (dep) setValue('depreciation_account_id', String(dep.id))
    const exp = expAccounts.data?.find((a) => a.code === '681')
    if (exp) setValue('expense_account_id', String(exp.id))
  }

  const onSubmit = handleSubmit(async (v) => {
    setFormError(null)
    try {
      await create.mutateAsync({
        name: v.name,
        in_service_date: v.in_service_date,
        cost: v.cost.replace(',', '.'),
        residual_value: (v.residual_value || '0').replace(',', '.'),
        duration_years: Number(v.duration_years),
        asset_account_id: Number(v.asset_account_id),
        depreciation_account_id: Number(v.depreciation_account_id),
        expense_account_id: Number(v.expense_account_id),
      })
      toast.success('Immobilisation ajoutée.')
      onClose()
    } catch (error) {
      setFormError(applyApiErrors(error, setError))
    }
  })

  const accountOptions = (list?: { id: number; code: string; name: string }[]) =>
    list?.map((a) => (
      <option key={a.id} value={a.id}>
        {a.code} — {a.name}
      </option>
    ))

  return (
    <Modal
      open
      onClose={onClose}
      title="Nouvelle immobilisation"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Annuler</Button>
          <Button type="submit" form="asset-form" loading={isSubmitting}>Enregistrer</Button>
        </>
      }
    >
      <form id="asset-form" onSubmit={onSubmit} noValidate className="space-y-4">
        {formError && <InlineAlert>{formError}</InlineAlert>}
        <FormField label="Désignation" error={errors.name?.message} required>
          {(c) => <Input {...c} {...register('name')} />}
        </FormField>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="Date de mise en service" error={errors.in_service_date?.message} required>
            {(c) => <DatePicker {...c} {...register('in_service_date')} />}
          </FormField>
          <FormField label="Durée (années)" error={errors.duration_years?.message} required>
            {(c) => <Input {...c} inputMode="numeric" {...register('duration_years')} />}
          </FormField>
          <FormField label="Valeur d'acquisition" error={errors.cost?.message} required>
            {(c) => <Input {...c} inputMode="decimal" className="text-right tabular" {...register('cost')} />}
          </FormField>
          <FormField label="Valeur résiduelle" error={errors.residual_value?.message}>
            {(c) => <Input {...c} inputMode="decimal" className="text-right tabular" {...register('residual_value')} />}
          </FormField>
        </div>
        <FormField label="Compte du bien (classe 2)" error={errors.asset_account_id?.message} required>
          {(c) => (
            <Select {...c} {...register('asset_account_id', { onChange: (e) => suggest(e.target.value) })}>
              <option value="">Sélectionner…</option>
              {accountOptions(assetAccounts.data?.filter((a) => a.code.startsWith('2') && !a.code.startsWith('28') && !a.code.startsWith('29')))}
            </Select>
          )}
        </FormField>
        <FormField label="Compte d'amortissement (28x)" error={errors.depreciation_account_id?.message} required>
          {(c) => (
            <Select {...c} {...register('depreciation_account_id')}>
              <option value="">Sélectionner…</option>
              {accountOptions(depAccounts.data)}
            </Select>
          )}
        </FormField>
        <FormField label="Compte de dotation (68x)" error={errors.expense_account_id?.message} required>
          {(c) => (
            <Select {...c} {...register('expense_account_id')}>
              <option value="">Sélectionner…</option>
              {accountOptions(expAccounts.data?.filter((a) => a.code.startsWith('68')))}
            </Select>
          )}
        </FormField>
      </form>
    </Modal>
  )
}
