import { useState, type ReactNode } from 'react'
import { RotateCcw } from 'lucide-react'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { Checkbox } from '@/components/ui/Checkbox'
import { LoadingSpinner } from '@/components/ui/Spinner'
import { ErrorState } from '@/components/feedback/States'
import { useToast } from '@/components/feedback/Toast'
import { useAuth } from '@/features/auth/AuthProvider'
import { useCompanySettings, useUpdateInvoiceTemplate } from '@/features/settings/api'
import { InvoicePrintDocument } from '@/features/invoices/InvoicePrintDocument'
import {
  accentPalette,
  defaultInvoiceTemplate,
  fontLabels,
  mergeTemplate,
} from '@/features/invoices/invoiceTemplate'
import { errorMessage } from '@/lib/form-errors'
import { cn } from '@/lib/utils'
import type { Company, Invoice, InvoiceTemplate } from '@/types/api'

/** Facture fictive : l'aperçu ne dépend d'aucune donnée réelle. */
const sampleInvoice = {
  id: 0,
  type: 'customer',
  number: 'FAC-2026-0001',
  partner_id: 0,
  payment_term_id: null,
  invoice_date: '2026-11-30',
  due_date: '2026-12-30',
  currency: 'MGA',
  subtotal: '300000.00',
  tax_total: '60000.00',
  total: '360000.00',
  amount_paid: '100000.00',
  amount_due: '260000.00',
  notes: 'Merci de votre confiance. Paiement par virement ou mobile money.',
  partner: { name: 'Client exemple', address: 'Antananarivo', phone: '034 00 000 00', email: 'client@exemple.mg', tax_id: '' },
  lines: [
    { id: 1, description: 'Prestation de services', quantity: '2', unit_price: '100000.00', tax_rate: '20', net_amount: '200000.00' },
    { id: 2, description: 'Vente de marchandises', quantity: '1', unit_price: '100000.00', tax_rate: '20', net_amount: '100000.00' },
  ],
} as unknown as Invoice

const optionSets = {
  font_size: [['small', 'Petite'], ['normal', 'Normale'], ['large', 'Grande']],
  header_style: [['line', 'Trait coloré'], ['band', 'Bandeau coloré'], ['plain', 'Sans décoration']],
  logo_position: [['left', 'Gauche'], ['center', 'Centre'], ['right', 'Droite']],
  page_border: [['none', 'Aucune'], ['thin', 'Fine'], ['thick', 'Épaisse'], ['double', 'Double']],
  border_color: [['accent', 'Couleur principale'], ['gray', 'Gris'], ['black', 'Noir']],
  corner: [['square', 'Angles droits'], ['rounded', 'Angles arrondis']],
  table_style: [['lines', 'Lignes'], ['grid', 'Grille'], ['striped', 'Lignes alternées'], ['minimal', 'Épuré']],
} as const

export function InvoiceTemplatePanel() {
  const query = useCompanySettings()
  if (query.isLoading) return <LoadingSpinner />
  if (query.isError || !query.data) {
    return <ErrorState message={errorMessage(query.error)} onRetry={() => void query.refetch()} />
  }
  return <TemplateEditor company={query.data} />
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block space-y-1.5 text-xs font-medium text-ink-muted">
      {label}
      {children}
    </label>
  )
}

function TemplateEditor({ company }: { company: Company }) {
  const { can } = useAuth()
  const toast = useToast()
  const update = useUpdateInvoiceTemplate()
  const canEdit = can('companies.update')
  const saved = mergeTemplate(company.invoice_template)
  const [draft, setDraft] = useState<InvoiceTemplate>(saved)
  const dirty = JSON.stringify(draft) !== JSON.stringify(saved)
  const set = <K extends keyof InvoiceTemplate>(key: K, value: InvoiceTemplate[K]) =>
    setDraft((d) => ({ ...d, [key]: value }))

  const select = <K extends keyof typeof optionSets>(key: K, label: string) => (
    <Field label={label}>
      <Select
        value={draft[key]}
        disabled={!canEdit}
        onChange={(e) => set(key, e.target.value as InvoiceTemplate[K])}
      >
        {optionSets[key].map(([value, text]) => (
          <option key={value} value={value}>
            {text}
          </option>
        ))}
      </Select>
    </Field>
  )

  const save = async (input: Partial<InvoiceTemplate> & { reset?: boolean }, message: string) => {
    try {
      await update.mutateAsync(input)
      toast.success(message)
    } catch (error) {
      toast.error(errorMessage(error))
    }
  }

  return (
    <div className="grid gap-5 xl:grid-cols-[360px_1fr]">
      <Card
        title="Style de la facture"
        actions={
          canEdit && (
            <button
              type="button"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-muted hover:text-ink"
              onClick={() => {
                setDraft(defaultInvoiceTemplate)
                void save({ reset: true }, 'Modèle par défaut rétabli.')
              }}
            >
              <RotateCcw className="size-3.5" aria-hidden="true" />
              Rétablir par défaut
            </button>
          )
        }
      >
        <div className="space-y-4">
          <Field label="Couleur principale">
            <div className="flex flex-wrap items-center gap-2">
              {accentPalette.map((color) => (
                <button
                  key={color}
                  type="button"
                  disabled={!canEdit}
                  aria-label={`Couleur ${color}`}
                  aria-pressed={draft.accent_color === color}
                  onClick={() => set('accent_color', color)}
                  className={cn(
                    'size-7 rounded-full border-2 border-white ring-1 ring-line',
                    draft.accent_color === color && 'ring-2 ring-ink',
                  )}
                  style={{ background: color }}
                />
              ))}
              <input
                type="color"
                aria-label="Couleur personnalisée"
                disabled={!canEdit}
                value={draft.accent_color}
                onChange={(e) => set('accent_color', e.target.value.toUpperCase())}
                className="size-7 cursor-pointer rounded border border-line bg-transparent p-0"
              />
            </div>
          </Field>

          <div className="grid grid-cols-2 gap-3">
            <Field label="Police">
              <Select
                value={draft.font}
                disabled={!canEdit}
                onChange={(e) => set('font', e.target.value as InvoiceTemplate['font'])}
              >
                {Object.entries(fontLabels).map(([value, text]) => (
                  <option key={value} value={value}>
                    {text}
                  </option>
                ))}
              </Select>
            </Field>
            {select('font_size', 'Taille du texte')}
            {select('header_style', 'En-tête')}
            {select('logo_position', 'Position du logo')}
            {select('page_border', 'Bordure de la page')}
            {select('border_color', 'Couleur de la bordure')}
            {select('corner', 'Coins')}
            {select('table_style', 'Tableau des lignes')}
          </div>

          <div className="space-y-2">
            <p className="text-xs font-medium text-ink-muted">Éléments affichés</p>
            {(
              [
                ['show_logo', 'Logo'],
                ['show_payment_term', 'Condition de paiement'],
                ['show_notes', 'Notes'],
                ['show_payment_status', 'Montant payé et reste à payer'],
                ['show_barcode', 'Code-barres du numéro'],
              ] as const
            ).map(([key, label]) => (
              <Checkbox
                key={key}
                label={label}
                disabled={!canEdit}
                checked={draft[key]}
                onChange={(e) => set(key, e.target.checked)}
              />
            ))}
          </div>

          <Field label="Titre d'une facture client">
            <Input
              maxLength={40}
              disabled={!canEdit}
              value={draft.title_customer}
              onChange={(e) => set('title_customer', e.target.value)}
            />
          </Field>
          <Field label="Titre d'une facture fournisseur">
            <Input
              maxLength={40}
              disabled={!canEdit}
              value={draft.title_supplier}
              onChange={(e) => set('title_supplier', e.target.value)}
            />
          </Field>
          <Field label="Texte du pied de page">
            <Input
              maxLength={200}
              disabled={!canEdit}
              value={draft.footer_text}
              onChange={(e) => set('footer_text', e.target.value)}
            />
          </Field>

          {canEdit ? (
            <div className="flex gap-2">
              <Button
                loading={update.isPending}
                disabled={!dirty}
                onClick={() => void save(draft, 'Modèle de facture enregistré.')}
              >
                Enregistrer
              </Button>
              <Button variant="secondary" disabled={!dirty} onClick={() => setDraft(saved)}>
                Annuler
              </Button>
            </div>
          ) : (
            <p className="text-xs text-ink-muted">Vous n'avez pas le droit de modifier ce modèle.</p>
          )}
        </div>
      </Card>

      <Card title="Aperçu en direct">
        <p className="mb-3 text-xs text-ink-muted">
          Facture fictive : seule une vraie facture s'imprime, avec ce style.
        </p>
        <div className="overflow-x-auto rounded-lg bg-canvas p-4">
          <InvoicePrintDocument invoice={sampleInvoice} company={company} kind="customer" template={draft} preview />
        </div>
      </Card>
    </div>
  )
}
