import { useRef, useState } from 'react'
import { ExternalLink, FileText, Paperclip, Trash2 } from 'lucide-react'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { InlineAlert } from '@/components/feedback/States'
import { useToast } from '@/components/feedback/Toast'
import { errorMessage } from '@/lib/form-errors'
import { checkScanFile, SCAN_ACCEPT } from '@/features/invoices/scan'
import { openInvoiceDocument, useInvoiceDocumentActions } from '@/features/invoices/document'
import type { Invoice } from '@/types/api'

function sizeLabel(bytes: number | null): string {
  if (!bytes) return ''
  return bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} Mo` : `${Math.max(1, Math.round(bytes / 1024))} Ko`
}

/** Document d'origine (justificatif) de la facture enregistrée : consultable, modifiable tant qu'elle est brouillon. */
export function InvoiceDocumentCard({ invoice, canEdit }: { invoice: Invoice; canEdit: boolean }) {
  const toast = useToast()
  const { upload, remove } = useInvoiceDocumentActions()
  const inputRef = useRef<HTMLInputElement>(null)
  const [error, setError] = useState<string | null>(null)
  const document = invoice.document
  const editable = canEdit && invoice.status === 'draft'

  if (!document && !editable) return null

  const choose = async (file: File | undefined) => {
    if (!file) return
    setError(null)
    const problem = checkScanFile(file)
    if (problem) return setError(problem)
    try {
      await upload.mutateAsync({ id: invoice.id, file })
      toast.success('Document joint à la facture.')
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      if (inputRef.current) inputRef.current.value = ''
    }
  }

  return (
    <Card title="Document d'origine" className="mt-6">
      {error && <InlineAlert>{error}</InlineAlert>}
      <div className="flex flex-wrap items-center justify-between gap-3">
        {document ? (
          <div className="flex min-w-0 items-center gap-2 text-sm">
            <FileText className="size-5 shrink-0 text-ink-muted" aria-hidden="true" />
            <span className="truncate font-medium text-ink">{document.name}</span>
            <span className="shrink-0 text-ink-muted">{sizeLabel(document.size)}</span>
          </div>
        ) : (
          <p className="text-sm text-ink-muted">Aucun document rattaché à cette facture.</p>
        )}
        <div className="flex flex-wrap gap-2">
          {document && (
            <Button
              size="sm"
              variant="secondary"
              icon={<ExternalLink className="size-4" aria-hidden="true" />}
              onClick={() => void openInvoiceDocument(invoice.id).catch((e) => toast.error(errorMessage(e)))}
            >
              Ouvrir
            </Button>
          )}
          {editable && (
            <>
              <Button
                size="sm"
                variant="secondary"
                icon={<Paperclip className="size-4" aria-hidden="true" />}
                loading={upload.isPending}
                onClick={() => inputRef.current?.click()}
              >
                {document ? 'Remplacer' : 'Joindre un document'}
              </Button>
              {document && (
                <Button
                  size="sm"
                  variant="ghost"
                  icon={<Trash2 className="size-4" aria-hidden="true" />}
                  loading={remove.isPending}
                  onClick={() => void remove.mutateAsync(invoice.id).catch((e) => toast.error(errorMessage(e)))}
                >
                  Retirer
                </Button>
              )}
            </>
          )}
        </div>
        <input
          ref={inputRef}
          type="file"
          accept={SCAN_ACCEPT}
          className="sr-only"
          aria-label="Document de la facture"
          onChange={(e) => void choose(e.target.files?.[0])}
        />
      </div>
    </Card>
  )
}
