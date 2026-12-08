import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Plus } from 'lucide-react'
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
import { ActiveBadge } from '@/components/ui/StatusBadges'
import { InlineAlert } from '@/components/feedback/States'
import { useToast } from '@/components/feedback/Toast'
import { useAuth } from '@/features/auth/AuthProvider'
import { accountsApi } from '@/features/accounts/api'
import { useBankAccountActions, useBankAccounts } from '@/features/bank-accounts/api'
import { applyApiErrors, errorMessage } from '@/lib/form-errors'
import { emptyToNull } from '@/lib/validation'
import { formatMoney, todayIso } from '@/lib/utils'
import type { BankAccount } from '@/types/api'

export const madagascarBanks = [
  'BNI Madagascar',
  'BOA Madagascar',
  'BFV-Société Générale',
  'BMOI',
  'MCB Madagascar',
  'SBM Madagascar',
  'Accès Banque Madagascar',
  'BGFIBank Madagascar',
]

const schema = z.object({
  bank_name: z.string().trim().min(1, 'Indiquez la banque.').max(100),
  holder_name: z.string().trim().max(150),
  account_number: z
    .string()
    .trim()
    .min(6, '6 caractères minimum.')
    .max(40)
    .regex(/^[0-9A-Za-z \-]+$/, 'Chiffres, lettres, espaces et tirets uniquement.'),
  account_id: z.string(),
  opening_balance: z.string().regex(/^\d*([.,]\d{0,2})?$/, 'Montant invalide.'),
  opening_date: z.string(),
})
type Values = z.infer<typeof schema>

/** Comptes bancaires de l'entreprise : leur solde vient du compte comptable de classe 5 qui leur est relié. */
export function BankAccountsPage({ embedded = false }: { embedded?: boolean }) {
  const { can } = useAuth()
  const query = useBankAccounts()
  const { update } = useBankAccountActions()
  const toast = useToast()
  const [creating, setCreating] = useState(false)

  const columns: Column<BankAccount>[] = [
    {
      key: 'bank',
      header: 'Banque',
      cell: (b) => <span className="font-medium">{b.bank_name}</span>,
    },
    { key: 'holder', header: 'Titulaire', cell: (b) => b.holder_name || '—' },
    {
      key: 'number',
      header: 'Numéro de compte',
      cell: (b) => <span className="tabular">{b.account_number_masked}</span>,
    },
    {
      key: 'ledger',
      header: 'Compte comptable',
      cell: (b) => (b.account ? `${b.account.code} — ${b.account.name}` : '—'),
    },
    {
      key: 'balance',
      header: 'Solde',
      align: 'right',
      cell: (b) => (
        <span className="font-semibold tabular">{b.balance ? formatMoney(b.balance) : '—'}</span>
      ),
    },
    { key: 'status', header: 'Statut', cell: (b) => <ActiveBadge active={b.is_active} /> },
    ...(can('payments.create')
      ? [
          {
            key: 'actions',
            header: 'Actions',
            align: 'right' as const,
            cell: (b: BankAccount) => (
              <Button
                variant="ghost"
                size="sm"
                loading={update.isPending}
                onClick={async () => {
                  try {
                    await update.mutateAsync({ id: b.id, input: { is_active: !b.is_active } })
                    toast.success(b.is_active ? 'Compte désactivé.' : 'Compte réactivé.')
                  } catch (error) {
                    toast.error(errorMessage(error))
                  }
                }}
              >
                {b.is_active ? 'Désactiver' : 'Réactiver'}
              </Button>
            ),
          },
        ]
      : []),
  ]

  return (
    <>
      {!embedded && (
        <PageHeader
          title="Comptes bancaires"
          description="Un paiement par banque exige un compte enregistré ici. Les règlements fournisseurs sont refusés si le solde est insuffisant."
        />
      )}
      <Card
        padded={false}
        actions={
          can('payments.create') && (
            <Button
              size="sm"
              icon={<Plus className="size-4" aria-hidden="true" />}
              onClick={() => setCreating(true)}
            >
              Nouveau compte bancaire
            </Button>
          )
        }
      >
        <DataTable
          caption="Liste des comptes bancaires"
          columns={columns}
          rows={query.data}
          rowKey={(b) => b.id}
          loading={query.isLoading}
          error={query.isError ? errorMessage(query.error) : null}
          onRetry={() => void query.refetch()}
          emptyTitle="Aucun compte bancaire"
          emptyDescription="Ajoutez votre banque pour pouvoir payer ou encaisser par virement, chèque ou carte."
        />
      </Card>
      {creating && <CreateModal onClose={() => setCreating(false)} />}
    </>
  )
}

function CreateModal({ onClose }: { onClose: () => void }) {
  const toast = useToast()
  const { create } = useBankAccountActions()
  const banks = useBankAccounts()
  const ledgers = accountsApi.useOptions({ is_active: 1, category: 'bank', is_group: 0 })
  const free = (ledgers.data ?? []).filter(
    (a) => !(banks.data ?? []).some((b) => b.account?.id === a.id),
  )
  const [formError, setFormError] = useState<string | null>(null)
  const {
    register,
    handleSubmit,
    setError,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      bank_name: '',
      holder_name: '',
      account_number: '',
      account_id: '',
      opening_balance: '',
      opening_date: todayIso(),
    },
  })
  const existing = watch('account_id') !== ''

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null)
    try {
      await create.mutateAsync({
        bank_name: values.bank_name,
        holder_name: emptyToNull(values.holder_name),
        account_number: values.account_number,
        account_id: values.account_id ? Number(values.account_id) : null,
        opening_balance:
          !existing && values.opening_balance ? values.opening_balance.replace(',', '.') : null,
        opening_date: !existing && values.opening_balance ? values.opening_date : null,
      })
      toast.success('Compte bancaire ajouté.')
      onClose()
    } catch (error) {
      setFormError(applyApiErrors(error, setError))
    }
  })

  return (
    <Modal
      open
      onClose={onClose}
      title="Nouveau compte bancaire"
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Annuler
          </Button>
          <Button type="submit" form="bank-form" loading={isSubmitting}>
            Enregistrer
          </Button>
        </>
      }
    >
      <form id="bank-form" onSubmit={onSubmit} noValidate className="space-y-4">
        {formError && <InlineAlert>{formError}</InlineAlert>}
        <FormField label="Banque" error={errors.bank_name?.message} required>
          {(c) => (
            <>
              <Input {...c} list="banks-list" {...register('bank_name')} />
              <datalist id="banks-list">
                {madagascarBanks.map((b) => (
                  <option key={b} value={b} />
                ))}
              </datalist>
            </>
          )}
        </FormField>
        <FormField label="Titulaire" error={errors.holder_name?.message}>
          {(c) => <Input {...c} {...register('holder_name')} />}
        </FormField>
        <FormField label="Numéro de compte" error={errors.account_number?.message} required>
          {(c) => <Input {...c} {...register('account_number')} />}
        </FormField>
        <FormField
          label="Compte comptable"
          error={errors.account_id?.message}
          hint="Par défaut, un sous-compte de 512 est créé automatiquement."
        >
          {(c) => (
            <Select {...c} {...register('account_id')}>
              <option value="">Créer automatiquement (recommandé)</option>
              {free.map((a) => (
                <option key={a.id} value={a.id}>
                  Utiliser {a.code} — {a.name}
                </option>
              ))}
            </Select>
          )}
        </FormField>
        {!existing && (
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField
              label="Solde d'ouverture"
              error={errors.opening_balance?.message}
              hint="Facultatif."
            >
              {(c) => (
                <Input
                  {...c}
                  inputMode="decimal"
                  className="text-right tabular"
                  {...register('opening_balance')}
                />
              )}
            </FormField>
            <FormField label="Date du solde" error={errors.opening_date?.message}>
              {(c) => <DatePicker {...c} {...register('opening_date')} />}
            </FormField>
          </div>
        )}
      </form>
    </Modal>
  )
}
