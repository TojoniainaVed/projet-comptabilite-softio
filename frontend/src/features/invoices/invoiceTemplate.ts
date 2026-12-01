import type { CSSProperties } from 'react'
import type { InvoiceTemplate } from '@/types/api'

export const defaultInvoiceTemplate: InvoiceTemplate = {
  accent_color: '#16834A',
  font: 'arial',
  font_size: 'normal',
  header_style: 'line',
  logo_position: 'left',
  page_border: 'none',
  border_color: 'accent',
  corner: 'square',
  table_style: 'lines',
  show_logo: true,
  show_barcode: true,
  show_notes: true,
  show_payment_term: true,
  show_payment_status: true,
  title_customer: 'FACTURE CLIENT',
  title_supplier: 'FACTURE FOURNISSEUR',
  footer_text: 'Document généré par Softio',
}

export const fontStacks: Record<InvoiceTemplate['font'], string> = {
  arial: 'Arial, Helvetica, sans-serif',
  georgia: 'Georgia, "Times New Roman", serif',
  times: '"Times New Roman", Times, serif',
  verdana: 'Verdana, Geneva, sans-serif',
  trebuchet: '"Trebuchet MS", Tahoma, sans-serif',
  courier: '"Courier New", Courier, monospace',
}

export const fontLabels: Record<InvoiceTemplate['font'], string> = {
  arial: 'Arial',
  georgia: 'Georgia',
  times: 'Times New Roman',
  verdana: 'Verdana',
  trebuchet: 'Trebuchet MS',
  courier: 'Courier New',
}

const fontSizes: Record<InvoiceTemplate['font_size'], string> = {
  small: '10px',
  normal: '11px',
  large: '12.5px',
}

export const accentPalette = ['#16834A', '#2563EB', '#7C3AED', '#DB2777', '#EA580C', '#0F766E', '#B91C1C', '#374151']

export function mergeTemplate(stored?: Partial<InvoiceTemplate> | null): InvoiceTemplate {
  return { ...defaultInvoiceTemplate, ...(stored ?? {}) }
}

/** Variables CSS et attributs de données pilotant le style du document imprimé. */
export function templateStyle(t: InvoiceTemplate): CSSProperties {
  return {
    '--accent': t.accent_color,
    '--font': fontStacks[t.font],
    '--fs': fontSizes[t.font_size],
  } as CSSProperties
}

export function templateData(t: InvoiceTemplate) {
  return {
    'data-header': t.header_style,
    'data-logo': t.logo_position,
    'data-border': t.page_border,
    'data-border-color': t.border_color,
    'data-corner': t.corner,
    'data-table': t.table_style,
  }
}
