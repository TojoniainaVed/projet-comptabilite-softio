import { useEffect, useRef } from 'react'
import JsBarcode from 'jsbarcode'
import type { Company, Invoice, InvoiceTemplate, InvoiceType } from '@/types/api'
import { formatDate, formatMoney, formatNumber } from '@/lib/utils'
import { paymentTermsApi } from '@/features/settings/api'
import { mergeTemplate, templateData, templateStyle } from '@/features/invoices/invoiceTemplate'
import './InvoicePrintDocument.css'

interface Props {
  invoice: Invoice
  company?: Company
  kind: InvoiceType
  /** Modèle à appliquer (aperçu des réglages) ; sinon celui de l'entreprise. */
  template?: InvoiceTemplate
  /** Aperçu à l'écran (le document est sinon réservé à l'impression). */
  preview?: boolean
}

export function InvoicePrintDocument({ invoice, company, kind, template, preview }: Props) {
  const t = mergeTemplate(template ?? company?.invoice_template)
  const terms = paymentTermsApi.useOptions({})
  const termName = terms.data?.find((term) => term.id === invoice.payment_term_id)?.name
  const isCustomer = kind === 'customer'
  const partner = invoice.partner
  const barcodeRef = useRef<SVGSVGElement>(null)

  const barcodeValue = invoice.number?.trim() || ''

  useEffect(() => {
    if (!barcodeRef.current || !barcodeValue) return

    JsBarcode(barcodeRef.current, barcodeValue, {
      format: 'CODE128',
      width: 1.6,
      height: 45,
      displayValue: true,
      fontSize: 12,
      fontOptions: 'bold',
      textMargin: 5,
      margin: 0,
      background: '#ffffff',
      lineColor: '#222222',
    })
  }, [barcodeValue])

  return (
    <article
      className={`invoice-print-document${preview ? ' is-preview' : ''}`}
      style={templateStyle(t)}
      {...templateData(t)}
    >
      <header className="print-header">
        <div className="print-company">
          {t.show_logo && (
            <img src="/images/logo-softio.png" alt="Logo Softio" className="print-logo" />
          )}

          <h2>{company?.legal_name || company?.name || 'Entreprise'}</h2>

          {company?.address && <p>{company.address}</p>}
          {company?.phone && <p>Tél. : {company.phone}</p>}
          {company?.email && <p>{company.email}</p>}
          {company?.tax_id && <p>NIF : {company.tax_id}</p>}
        </div>

        <div className="print-invoice-title">
          <h1>{isCustomer ? t.title_customer : t.title_supplier}</h1>

          <strong>{invoice.number || 'BROUILLON'}</strong>

          <p>Date : {formatDate(invoice.invoice_date)}</p>
          <p>Échéance : {formatDate(invoice.due_date)}</p>
          {t.show_payment_term && termName && <p>Conditions : {termName}</p>}

          {invoice.supplier_reference && <p>Référence : {invoice.supplier_reference}</p>}
        </div>
      </header>

      <section className="print-partner">
        <h3>{isCustomer ? 'FACTURÉ À' : 'FOURNISSEUR'}</h3>

        <strong>{partner?.name || 'Non renseigné'}</strong>

        {partner?.address && <p>{partner.address}</p>}
        {partner?.phone && <p>Tél. : {partner.phone}</p>}
        {partner?.email && <p>{partner.email}</p>}
        {partner?.tax_id && <p>NIF : {partner.tax_id}</p>}
      </section>

      <table className="print-lines">
        <thead>
          <tr>
            <th>Description</th>
            <th>Quantité</th>
            <th>Prix unitaire</th>
            <th>TVA</th>
            <th>Total HT</th>
          </tr>
        </thead>

        <tbody>
          {(invoice.lines ?? []).map((line) => (
            <tr key={line.id}>
              <td>{line.description}</td>

              <td className="print-number">{formatNumber(line.quantity)}</td>

              <td className="print-number">{formatMoney(line.unit_price, invoice.currency)}</td>

              <td className="print-number">{formatNumber(line.tax_rate)} %</td>

              <td className="print-number">{formatMoney(line.net_amount, invoice.currency)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <section className="print-bottom">
        <div className="print-notes">
          {t.show_notes && invoice.notes && (
            <>
              <h3>Notes</h3>
              <p>{invoice.notes}</p>
            </>
          )}
        </div>

        <dl className="print-totals">
          <div>
            <dt>Total HT</dt>
            <dd>{formatMoney(invoice.subtotal, invoice.currency)}</dd>
          </div>

          <div>
            <dt>TVA</dt>
            <dd>{formatMoney(invoice.tax_total, invoice.currency)}</dd>
          </div>

          <div className="print-grand-total">
            <dt>Total TTC</dt>
            <dd>{formatMoney(invoice.total, invoice.currency)}</dd>
          </div>

          {t.show_payment_status && (
            <>
              <div>
                <dt>Montant payé</dt>
                <dd>{formatMoney(invoice.amount_paid, invoice.currency)}</dd>
              </div>

              <div className="print-balance">
                <dt>Reste à payer</dt>
                <dd>{formatMoney(invoice.amount_due, invoice.currency)}</dd>
              </div>
            </>
          )}
        </dl>
      </section>

      {t.show_barcode && barcodeValue && (
        <section className="print-barcode">
          <svg ref={barcodeRef} />
          <p>Référence : {barcodeValue}</p>
        </section>
      )}

      <footer className="print-footer">
        <p>{company?.legal_name || company?.name || 'Entreprise'}</p>
        {t.footer_text && <p>{t.footer_text}</p>}
      </footer>
    </article>
  )
}
