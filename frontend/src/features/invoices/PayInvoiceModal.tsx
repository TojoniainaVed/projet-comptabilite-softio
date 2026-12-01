import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Modal } from '@/components/ui/Modal'
import { Button } from '@/components/ui/Button'
import { FormField } from '@/components/ui/FormField'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { DatePicker } from '@/components/ui/DatePicker'
import { InlineAlert } from '@/components/feedback/States'
import { useToast } from '@/components/feedback/Toast'
import { applyApiErrors } from '@/lib/form-errors'
import { emptyToNull, normalizeMoney, positiveMoney } from '@/lib/validation'
import { formatMoney, todayIso } from '@/lib/utils'
import { accountsApi } from '@/features/accounts/api'
import { useBankAccounts } from '@/features/bank-accounts/api'
import { useInvoiceActions } from '@/features/invoices/api'
import type { Invoice } from '@/types/api'

const schema = z.object({
  amount: positiveMoney(),
  paid_on: z.string().min(1, 'Date obligatoire.'),
  channel: z.enum(['cash', 'bank']),
  method: z.enum(['bank_transfer', 'cash', 'check', 'card']),
  treasury_account_id: z.string(),
  bank_account_id: z.string(),
  bank_account_number: z.string().max(40),
  card_number: z.string().max(25),
  reference: z.string().max(100),
})
type Values = z.infer<typeof schema>

/** Contrôle de Luhn : détecte une faute de frappe dans un numéro de carte avant l'envoi. */
function luhnValid(value: string): boolean {
  const digits = value.replace(/\D/g, '')
  if (digits.length < 13 || digits.length > 19) return false
  let sum = 0
  for (let i = 0; i < digits.length; i++) {
    let d = Number(digits[digits.length - 1 - i])
    if (i % 2 === 1) {
      d *= 2
      if (d > 9) d -= 9
    }
    sum += d
  }
  return sum % 10 === 0
}

/**
 * Enregistrement d'un règlement. Une clé d'idempotence unique est générée à l'ouverture du formulaire
 * et conservée tant que le paiement n'a pas abouti : un double clic ou une nouvelle tentative après une
 * coupure réseau ne peut donc jamais créer deux paiements.
 */
export function PayInvoiceModal({
  invoice,
  open,
  onClose,
}: {
  invoice: Invoice
  open: boolean
  onClose: () => void
}) {
  // Monté seulement à l'ouverture : chaque ouverture repart d'un formulaire neuf et d'une nouvelle clé.
  return open ? <PayInvoiceForm invoice={invoice} onClose={onClose} /> : null
}

function PayInvoiceForm({ invoice, onClose }: { invoice: Invoice; onClose: () => void }) {
  const toast = useToast()
  const { pay } = useInvoiceActions()
  const accounts = accountsApi.useOptions({ is_active: 1, category: 'cash', is_group: 0 })
  const banks = useBankAccounts(true)
  const [idempotencyKey] = useState(() => crypto.randomUUID())
  const [formError, setFormError] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    setError,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      amount: invoice.amount_due,
      paid_on: todayIso(),
      channel: 'bank',
      method: 'bank_transfer',
      treasury_account_id: '',
      bank_account_id: '',
      bank_account_number: '',
      card_number: '',
      reference: '',
    },
  })
  const channel = watch('channel')
  const method = watch('method')
  const bankId = watch('bank_account_id')
  const selectedBank = (banks.data ?? []).find((b) => String(b.id) === bankId)
  const isSupplier = invoice.type === 'supplier'

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null)
    if (values.channel === 'cash' && !values.treasury_account_id) {
      setError('treasury_account_id', { message: 'Choisissez une caisse.' })
      return
    }
    if (values.channel === 'bank') {
      if (!values.bank_account_id) {
        setError('bank_account_id', { message: 'Choisissez la banque.' })
        return
      }
      if (isSupplier && !values.bank_account_number.trim()) {
        setError('bank_account_number', { message: 'Saisissez le numéro de compte bancaire.' })
        return
      }
      if (values.method === 'card' && !luhnValid(values.card_number)) {
        setError('card_number', { message: 'Numéro de carte invalide.' })
        return
      }
    }
    try {
      await pay.mutateAsync({
        id: invoice.id,
        key: idempotencyKey,
        body: {
          amount: normalizeMoney(values.amount),
          paid_on: values.paid_on,
          method: values.channel === 'cash' ? 'cash' : values.method,
          treasury_account_id: values.channel === 'cash' ? Number(values.treasury_account_id) : null,
          bank_account_id: values.channel === 'bank' ? Number(values.bank_account_id) : null,
          bank_account_number: values.channel === 'bank' ? values.bank_account_number : null,
          card_number: values.channel === 'bank' && values.method === 'card' ? values.card_number : null,
          reference: emptyToNull(values.reference),
        },
      })
      toast.success('Paiement enregistré.')
      onClose()
    } catch (error) {
      setFormError(applyApiErrors(error, setError))
    }
  })

  return (
    <Modal
      open
      onClose={onClose}
      title="Enregistrer un paiement"
      description={`Reste dû : ${formatMoney(invoice.amount_due, invoice.currency)}`}
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Annuler
          </Button>
          <Button type="submit" form="pay-form" loading={isSubmitting}>
            Enregistrer
          </Button>
        </>
      }
    >
      <form id="pay-form" onSubmit={onSubmit} noValidate className="space-y-4">
        {formError && <InlineAlert>{formError}</InlineAlert>}
        <FormField label="Montant" error={errors.amount?.message} required>
          {(c) => (
            <Input
              inputMode="decimal"
              className="text-right tabular"
              {...c}
              {...register('amount')}
            />
          )}
        </FormField>
        <FormField label="Date du paiement" error={errors.paid_on?.message} required>
          {(c) => <DatePicker {...c} {...register('paid_on')} />}
        </FormField>
        <FormField label="Payer par" error={errors.channel?.message} required>
          {(c) => (
            <Select
              {...c}
              {...register('channel', {
                onChange: (e) => setValue('method', e.target.value === 'cash' ? 'cash' : 'bank_transfer'),
              })}
            >
              <option value="bank">Banque</option>
              <option value="cash">Caisse (espèces)</option>
            </Select>
          )}
        </FormField>
        {channel === 'cash' ? (
          <FormField label="Caisse" error={errors.treasury_account_id?.message} required>
            {(c) => (
              <Select {...c} {...register('treasury_account_id')}>
                <option value="">Sélectionner…</option>
                {(accounts.data ?? []).map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.code} — {a.name}
                  </option>
                ))}
              </Select>
            )}
          </FormField>
        ) : (
          <>
            <FormField label="Mode de paiement" error={errors.method?.message} required>
              {(c) => (
                <Select {...c} {...register('method')}>
                  <option value="bank_transfer">Virement</option>
                  <option value="check">Chèque</option>
                  <option value="card">Carte bancaire</option>
                </Select>
              )}
            </FormField>
            <FormField
              label={isSupplier ? 'Banque qui paie (votre compte)' : 'Banque qui reçoit (votre compte)'}
              error={errors.bank_account_id?.message}
              required
            >
              {(c) => (
                <Select {...c} {...register('bank_account_id')}>
                  <option value="">Sélectionner…</option>
                  {(banks.data ?? []).map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.bank_name} — {b.account_number_masked}
                    </option>
                  ))}
                </Select>
              )}
            </FormField>
            {banks.data?.length === 0 && (
              <InlineAlert>
                Aucun compte bancaire enregistré : ajoutez-en un dans Trésorerie, Comptes bancaires.
              </InlineAlert>
            )}
            <FormField
              label={
                isSupplier
                  ? 'Numéro de votre compte bancaire'
                  : 'Numéro de compte du client (facultatif)'
              }
              error={errors.bank_account_number?.message}
              required={isSupplier}
              hint={
                isSupplier
                  ? selectedBank?.balance
                    ? `Solde disponible : ${formatMoney(selectedBank.balance, invoice.currency)}. Le paiement est refusé si le numéro est inconnu ou le solde insuffisant.`
                    : 'Le paiement est refusé si ce numéro ne correspond pas à la banque choisie.'
                  : 'Le client n\'a rien à enregistrer. Si vous le saisissez, seuls les 4 derniers caractères sont conservés.'
              }
            >
              {(c) => <Input {...c} autoComplete="off" {...register('bank_account_number')} />}
            </FormField>
            {method === 'card' && (
              <FormField
                label="Numéro de carte"
                error={errors.card_number?.message}
                required
                hint="Seuls les 4 derniers chiffres sont conservés."
              >
                {(c) => (
                  <Input {...c} inputMode="numeric" autoComplete="off" maxLength={23} {...register('card_number')} />
                )}
              </FormField>
            )}
          </>
        )}
        <FormField label="Référence" error={errors.reference?.message}>
          {(c) => <Input {...c} {...register('reference')} />}
        </FormField>
      </form>
    </Modal>
  )
}
