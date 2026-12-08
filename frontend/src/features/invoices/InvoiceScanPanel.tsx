import { useRef, useState, type DragEvent } from 'react'
import { X, Zap } from 'lucide-react'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { LogoSpinner } from '@/components/ui/LogoLoader'
import { useToast } from '@/components/feedback/Toast'
import { errorMessage } from '@/lib/form-errors'
import { cn } from '@/lib/utils'
import {
  SCAN_ACCEPT,
  checkImageQuality,
  checkScanFile,
  useScanInvoice,
  type ScanResult,
} from '@/features/invoices/scan'
import type { InvoiceType } from '@/types/api'

/**
 * Zone d'insertion d'une facture (PDF ou image) : l'IA lit le document et propose les valeurs du formulaire.
 * L'utilisateur relit et corrige avant d'enregistrer ; une facture floue est signalée.
 */
export function InvoiceScanPanel({
  kind,
  onResult,
  onFile,
}: {
  kind: InvoiceType
  onResult: (result: ScanResult) => void
  /** Fichier à rattacher à la facture une fois enregistrée (null quand il est retiré). */
  onFile: (file: File | null) => void
}) {
  const scan = useScanInvoice()
  const toast = useToast()
  const inputRef = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)
  const [fileName, setFileName] = useState<string | null>(null)
  const [result, setResult] = useState<ScanResult | null>(null)
  const [busy, setBusy] = useState(false)

  const reset = () => {
    setFileName(null)
    setResult(null)
    onFile(null)
    if (inputRef.current) inputRef.current.value = ''
  }

  const handleFile = async (file: File | undefined) => {
    if (!file) return
    reset()
    const problem = checkScanFile(file)
    if (problem) {
      toast.error(problem)
      return
    }
    setFileName(file.name)
    setBusy(true)
    try {
      const check = await checkImageQuality(file)
      const warnings: string[] = []
      if (check?.blurry) warnings.push("L'image semble floue : la lecture risque d'être incomplète ou fausse.")
      if (check?.lowResolution) warnings.push("L'image est de faible résolution : prenez une photo plus grande ou scannez le document.")
      warnings.forEach((message) => toast.warning(message))

      const response = await scan.mutateAsync({ file, type: kind })
      const data = response.data
      setResult(data)
      onResult(data)
      onFile(file)
      if (data.quality.message) {
        if (data.quality.level === 'unreadable') toast.error(data.quality.message)
        else toast.warning(data.quality.message)
      }
      data.warnings.forEach((message) => toast.warning(message))
      if (data.usable && data.invoice.partner_name && !data.partner_found) {
        toast.info(`${kind === 'supplier' ? 'Fournisseur' : 'Client'} « ${data.invoice.partner_name} » introuvable parmi vos partenaires : créez-le dans le menu Tiers, puis sélectionnez-le dans le formulaire.`)
      }
      if (data.usable) toast.success('Facture lue : le formulaire est pré-rempli, relisez chaque champ avant d\'enregistrer.')
    } catch (e) {
      toast.error(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  const onDrop = (event: DragEvent) => {
    event.preventDefault()
    setDragging(false)
    if (!busy) void handleFile(event.dataTransfer.files?.[0])
  }

  return (
    <Card>
      <div className="mb-3 flex items-start gap-3">
        <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
          <Zap className="size-5" aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <h2 className="text-sm font-semibold text-ink">1. Insérez la facture à enregistrer</h2>
          <p className="mt-0.5 text-sm text-ink-muted">
            Déposez la facture reçue (PDF, photo ou scan) : le formulaire se remplit automatiquement à partir de son
            contenu. Le document est ensuite conservé avec la facture comme justificatif.
          </p>
        </div>
      </div>

      <div
        onDragOver={(e) => {
          e.preventDefault()
          setDragging(true)
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        className={cn(
          'flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed px-4 py-6 text-center transition',
          dragging ? 'border-brand-500 bg-brand-50' : 'border-line bg-surface',
        )}
      >
        <LogoSpinner active={busy} />
        {busy ? (
          <p role="status" className="text-sm font-medium text-ink">
            Lecture de la facture en cours… (quelques secondes)
          </p>
        ) : (
          <>
            <p className="text-sm text-ink">Glissez la facture ici ou</p>
            <Button type="button" size="sm" variant="secondary" onClick={() => inputRef.current?.click()}>
              Choisir un fichier
            </Button>
            <p className="text-xs text-ink-muted">PDF, JPG, PNG ou WEBP · 10 Mo maximum</p>
          </>
        )}
        <input
          ref={inputRef}
          type="file"
          accept={SCAN_ACCEPT}
          className="sr-only"
          aria-label="Facture à lire (PDF ou image)"
          onChange={(e) => void handleFile(e.target.files?.[0])}
        />
      </div>

      {fileName && !busy && (
        <div className="mt-3 flex items-center justify-between gap-2 text-sm text-ink-muted">
          <span className="truncate">Fichier : {fileName}</span>
          <Button type="button" size="sm" variant="ghost" icon={<X className="size-4" aria-hidden="true" />} onClick={reset}>
            Retirer
          </Button>
        </div>
      )}

      {result?.usable && result.table_headers.length > 0 && (
        <p className="mt-3 text-xs text-ink-muted">
          Colonnes du tableau détectées : <span className="font-medium text-ink">{result.table_headers.join(' | ')}</span>
        </p>
      )}
    </Card>
  )
}