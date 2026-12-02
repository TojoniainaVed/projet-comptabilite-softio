import { useState, type ComponentProps } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Pencil, Plus } from 'lucide-react'
import { z } from 'zod'
import { PageHeader } from '@/components/ui/PageHeader'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { Modal } from '@/components/ui/Modal'
import { FormField } from '@/components/ui/FormField'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { Checkbox } from '@/components/ui/Checkbox'
import { ActiveBadge } from '@/components/ui/StatusBadges'
import { InlineAlert } from '@/components/feedback/States'
import { useToast } from '@/components/feedback/Toast'
import { useAuth } from '@/features/auth/AuthProvider'
import { accountsApi } from '@/features/accounts/api'
import { productsApi } from '@/features/products/api'
import { applyApiErrors, errorMessage } from '@/lib/form-errors'
import { moneyString } from '@/lib/validation'
import { formatNumber } from '@/lib/utils'
import type { Product } from '@/types/api'

const kindLabels: Record<Product['kind'], string> = { goods: 'Produit', service: 'Service' }

const schema = z.object({
  name: z.string().trim().min(1, 'Le nom est obligatoire.').max(150),
  kind: z.enum(['goods', 'service']),
  unit_price: moneyString('Prix invalide.'),
  tax_rate: moneyString('Taux invalide.').refine((v) => {
    const n = Number(v.replace(',', '.'))
    return n >= 0 && n <= 100
  }, 'Entre 0 et 100.'),
  income_account_id: z.string(),
  expense_account_id: z.string(),
  is_active: z.boolean(),
})
type Values = z.infer<typeof schema>

/** Catalogue : chaque produit ou service est relié à son compte de produit (classe 7) et à son compte de charge (classe 6). */
export function ProductsPage() {
  const { can } = useAuth()
  const query = productsApi.useList({ per_page: 100 })
  const [editing, setEditing] = useState<Product | 'new' | null>(null)

  const columns: Column<Product>[] = [
    { key: 'name', header: 'Nom', cell: (p) => <span className="font-medium">{p.name}</span> },
    { key: 'kind', header: 'Nature', cell: (p) => kindLabels[p.kind] },
    {
      key: 'price',
      header: 'Prix unitaire',
      align: 'right',
      cell: (p) => <span className="tabular">{formatNumber(p.unit_price)}</span>,
    },
    { key: 'tax', header: 'TVA %', align: 'right', cell: (p) => <span className="tabular">{p.tax_rate}</span> },
    {
      key: 'income',
      header: 'Compte de produit (vente)',
      cell: (p) =>
        p.income_account ? `${p.income_account.code} — ${p.income_account.name}` : '—',
    },
    {
      key: 'expense',
      header: 'Compte de charge (achat)',
      cell: (p) =>
        p.expense_account ? `${p.expense_account.code} — ${p.expense_account.name}` : '—',
    },
    { key: 'status', header: 'Statut', cell: (p) => <ActiveBadge active={p.is_active} /> },
    ...(can('invoices.update')
      ? [
          {
            key: 'actions',
            header: 'Actions',
            align: 'right' as const,
            cell: (p: Product) => (
              <Button
                variant="ghost"
                size="sm"
                icon={<Pencil className="size-4" aria-hidden="true" />}
                onClick={() => setEditing(p)}
                aria-label={`Modifier ${p.name}`}
              >
                Modifier
              </Button>
            ),
          },
        ]
      : []),
  ]

  return (
    <>
      <PageHeader
        title="Produits et services"
        description="Le produit choisi sur une facture renseigne automatiquement son compte comptable, son prix et sa TVA."
      />
      <Card
        padded={false}
        actions={
          can('invoices.create') && (
            <Button
              size="sm"
              icon={<Plus className="size-4" aria-hidden="true" />}
              onClick={() => setEditing('new')}
            >
              Nouveau produit
            </Button>
          )
        }
      >
        <DataTable
          caption="Liste des produits et services"
          columns={columns}
          rows={query.data?.data}
          rowKey={(p) => p.id}
          loading={query.isLoading}
          error={query.isError ? errorMessage(query.error) : null}
          onRetry={() => void query.refetch()}
          emptyTitle="Aucun produit"
          emptyDescription="Chargez un plan comptable depuis Paramètres, onglet Plan comptable, pour obtenir les produits de départ."
        />
      </Card>
      <ProductModal product={editing} onClose={() => setEditing(null)} />
    </>
  )
}

function ProductModal(props: ComponentProps<typeof ProductModalBody>) {
  return props.product === null ? null : <ProductModalBody {...props} />
}

function ProductModalBody({
  product,
  onClose,
}: {
  product: Product | 'new' | null
  onClose: () => void
}) {
  const toast = useToast()
  const create = productsApi.useCreate()
  const update = productsApi.useUpdate()
  const incomeAccounts = accountsApi.useOptions({ is_active: 1, type: 'income', is_group: 0 })
  const expenseAccounts = accountsApi.useOptions({ is_active: 1, type: 'expense', is_group: 0 })
  const [formError, setFormError] = useState<string | null>(null)
  const editing = product !== null && product !== 'new' ? product : null
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: editing
      ? {
          name: editing.name,
          kind: editing.kind,
          unit_price: editing.unit_price,
          tax_rate: editing.tax_rate,
          income_account_id: editing.income_account_id ? String(editing.income_account_id) : '',
          expense_account_id: editing.expense_account_id ? String(editing.expense_account_id) : '',
          is_active: editing.is_active,
        }
      : {
          name: '',
          kind: 'service',
          unit_price: '0',
          tax_rate: '20',
          income_account_id: '',
          expense_account_id: '',
          is_active: true,
        },
  })

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null)
    const input = {
      name: values.name,
      kind: values.kind,
      unit_price: values.unit_price.replace(',', '.'),
      tax_rate: values.tax_rate.replace(',', '.'),
      income_account_id: values.income_account_id ? Number(values.income_account_id) : null,
      expense_account_id: values.expense_account_id ? Number(values.expense_account_id) : null,
      is_active: values.is_active,
    }
    try {
      if (editing) await update.mutateAsync({ id: editing.id, input })
      else await create.mutateAsync(input)
      toast.success('Produit enregistré.')
      onClose()
    } catch (error) {
      setFormError(applyApiErrors(error, setError))
    }
  })

  return (
    <Modal
      open={product !== null}
      onClose={onClose}
      title={editing ? 'Modifier le produit' : 'Nouveau produit ou service'}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Annuler
          </Button>
          <Button type="submit" form="product-form" loading={isSubmitting}>
            Enregistrer
          </Button>
        </>
      }
    >
      <form id="product-form" onSubmit={onSubmit} noValidate className="space-y-4">
        {formError && <InlineAlert>{formError}</InlineAlert>}
        <FormField label="Nom" error={errors.name?.message} required>
          {(c) => <Input {...c} {...register('name')} />}
        </FormField>
        <div className="grid gap-4 sm:grid-cols-3">
          <FormField label="Nature" error={errors.kind?.message} required>
            {(c) => (
              <Select {...c} {...register('kind')}>
                <option value="goods">Produit</option>
                <option value="service">Service</option>
              </Select>
            )}
          </FormField>
          <FormField label="Prix unitaire" error={errors.unit_price?.message} required>
            {(c) => <Input {...c} inputMode="decimal" {...register('unit_price')} />}
          </FormField>
          <FormField label="TVA %" error={errors.tax_rate?.message} required>
            {(c) => <Input {...c} inputMode="decimal" {...register('tax_rate')} />}
          </FormField>
        </div>
        <FormField
          label="Compte de produit (classe 7, utilisé en vente)"
          error={errors.income_account_id?.message}
        >
          {(c) => (
            <Select {...c} {...register('income_account_id')}>
              <option value="">Aucun</option>
              {incomeAccounts.data?.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.code} — {a.name}
                </option>
              ))}
            </Select>
          )}
        </FormField>
        <FormField
          label="Compte de charge (classe 6, utilisé en achat)"
          error={errors.expense_account_id?.message}
        >
          {(c) => (
            <Select {...c} {...register('expense_account_id')}>
              <option value="">Aucun</option>
              {expenseAccounts.data?.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.code} — {a.name}
                </option>
              ))}
            </Select>
          )}
        </FormField>
        <Checkbox label="Produit actif" {...register('is_active')} />
      </form>
    </Modal>
  )
}
