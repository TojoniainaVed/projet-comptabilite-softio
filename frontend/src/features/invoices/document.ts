import { useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api-client'
import { invoicesApi } from '@/features/invoices/api'

/** Rattache le document d'origine (PDF ou image) à une facture enregistrée. */
export function uploadInvoiceDocument(invoiceId: number, file: File) {
  const form = new FormData()
  form.append('file', file)
  return api.upload(`/invoices/${invoiceId}/document`, form)
}

export function useInvoiceDocumentActions() {
  const client = useQueryClient()
  const refresh = () => client.invalidateQueries({ queryKey: invoicesApi.keys.all })
  return {
    upload: useMutation({
      mutationFn: ({ id, file }: { id: number; file: File }) => uploadInvoiceDocument(id, file),
      onSuccess: refresh,
    }),
    remove: useMutation({
      mutationFn: (id: number) => api.delete(`/invoices/${id}/document`),
      onSuccess: refresh,
    }),
  }
}

/** Ouvre le document dans un nouvel onglet (le fichier est protégé : il est récupéré avec la session). */
export async function openInvoiceDocument(invoiceId: number): Promise<void> {
  // L'onglet est ouvert tout de suite pour ne pas être bloqué par le navigateur.
  const tab = window.open('', '_blank')
  try {
    const blob = await api.blob(`/invoices/${invoiceId}/document`)
    const url = URL.createObjectURL(blob)
    if (tab) tab.location.href = url
    else window.open(url, '_blank')
    window.setTimeout(() => URL.revokeObjectURL(url), 60_000)
  } catch (error) {
    tab?.close()
    throw error
  }
}
