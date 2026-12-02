import { useMutation } from '@tanstack/react-query'
import { api } from '@/lib/api-client'
import type { InvoiceType } from '@/types/api'

export interface ScanLine {
  description: string
  quantity: string
  unit_price: string
  tax_rate: string
  account_id: number | null
}

/** Résultat de la lecture d'une facture par l'IA : des propositions, jamais enregistrées automatiquement. */
export interface ScanResult {
  provider: string
  usable: boolean
  quality: { level: 'good' | 'medium' | 'poor' | 'unreadable'; issues: string[]; message: string | null }
  table_headers: string[]
  warnings: string[]
  invoice: {
    partner_id: number | null
    partner_name: string | null
    partner_tax_id: string | null
    reference: string | null
    invoice_date: string | null
    due_date: string | null
    currency: string | null
    notes: string | null
    lines: ScanLine[]
  }
  partner_found: boolean
  suggested_account_id: number | null
  totals: { excl: string | null; tax: string | null; incl: string | null; computed_excl: string; computed_incl: string }
}

export const MAX_SCAN_BYTES = 10 * 1024 * 1024
export const SCAN_ACCEPT = '.pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp'
const SCAN_TYPES = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp']

export function useScanInvoice() {
  return useMutation({
    mutationFn: ({ file, type }: { file: File; type: InvoiceType }) => {
      const form = new FormData()
      form.append('file', file)
      form.append('type', type)
      return api.upload<{ data: ScanResult }>('/invoices/scan', form)
    },
  })
}

/** Message d'erreur si le fichier ne peut pas être envoyé, sinon null. */
export function checkScanFile(file: File): string | null {
  if (!SCAN_TYPES.includes(file.type)) return 'Format non pris en charge : envoyez un PDF ou une image (JPG, PNG, WEBP).'
  if (file.size > MAX_SCAN_BYTES) return 'Le fichier est trop volumineux (maximum 10 Mo).'
  if (file.size === 0) return 'Le fichier est vide.'
  return null
}

export interface ImageCheck {
  blurry: boolean
  lowResolution: boolean
}

/**
 * Contrôle rapide de netteté d'une image dans le navigateur (variance du laplacien) et de sa résolution.
 * C'est un indice : le verdict de lisibilité de l'IA complète ce contrôle. Renvoie null pour un PDF.
 */
export async function checkImageQuality(file: File): Promise<ImageCheck | null> {
  if (!file.type.startsWith('image/') || typeof createImageBitmap !== 'function') return null
  try {
    const bitmap = await createImageBitmap(file)
    const scale = Math.min(1, 900 / Math.max(bitmap.width, bitmap.height))
    const w = Math.max(3, Math.round(bitmap.width * scale))
    const h = Math.max(3, Math.round(bitmap.height * scale))
    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    if (!ctx) return null
    ctx.drawImage(bitmap, 0, 0, w, h)
    const { data } = ctx.getImageData(0, 0, w, h)
    const gray = new Float32Array(w * h)
    for (let i = 0; i < w * h; i++) {
      gray[i] = 0.299 * data[i * 4] + 0.587 * data[i * 4 + 1] + 0.114 * data[i * 4 + 2]
    }
    let sum = 0
    let sumSq = 0
    let count = 0
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const i = y * w + x
        const lap = 4 * gray[i] - gray[i - 1] - gray[i + 1] - gray[i - w] - gray[i + w]
        sum += lap
        sumSq += lap * lap
        count++
      }
    }
    const mean = sum / count
    const variance = sumSq / count - mean * mean
    const lowResolution = Math.min(bitmap.width, bitmap.height) < 700
    bitmap.close()
    return { blurry: variance < 45, lowResolution }
  } catch {
    return null
  }
}
