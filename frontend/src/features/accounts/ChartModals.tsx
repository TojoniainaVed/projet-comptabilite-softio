import { useRef, useState } from 'react'
import { BookOpen, Download, FileSpreadsheet, Upload } from 'lucide-react'
import { Modal } from '@/components/ui/Modal'
import { Button } from '@/components/ui/Button'
import { InlineAlert } from '@/components/feedback/States'
import { useToast } from '@/components/feedback/Toast'
import { errorMessage } from '@/lib/form-errors'
import { cn } from '@/lib/utils'
import {
  downloadImportTemplate,
  useChartTemplates,
  useImportAccounts,
  useLoadPcg,
  type ImportReport,
} from '@/features/accounts/api'
import { accountTypeLabels } from '@/lib/labels'
import type { AccountType } from '@/types/api'

/** Choix du référentiel : le plan comptable est complété sans jamais écraser les comptes existants. */
export function LoadTemplateModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const toast = useToast()
  const templates = useChartTemplates()
  const load = useLoadPcg()
  const [selected, setSelected] = useState('pcg2005-mg')

  const submit = async () => {
    try {
      const result = await load.mutateAsync(selected)
      toast.success(
        `${result.data.label} : ${result.data.created} compte(s) ajouté(s), ${result.data.existing} déjà présent(s).`,
      )
      onClose()
    } catch (error) {
      toast.error(errorMessage(error))
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Charger un plan comptable"
      description="Choisissez le référentiel adapté à votre entreprise."
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Annuler
          </Button>
          <Button loading={load.isPending} onClick={() => void submit()}>
            Charger ce référentiel
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        {(templates.data ?? []).map((template) => (
          <label
            key={template.key}
            className={cn(
              'flex cursor-pointer items-start gap-3 rounded-xl border p-4 transition',
              selected === template.key ? 'border-brand-500 bg-brand-50' : 'border-line hover:bg-surface',
            )}
          >
            <input
              type="radio"
              name="chart-template"
              className="mt-1"
              checked={selected === template.key}
              onChange={() => setSelected(template.key)}
            />
            <span className="min-w-0">
              <span className="flex items-center gap-2 font-semibold text-ink">
                <BookOpen className="size-4" aria-hidden="true" />
                {template.label}
              </span>
              <span className="mt-1 block text-sm text-ink-muted">{template.description}</span>
              <span className="mt-1 block text-xs text-ink-muted">{template.account_count} comptes</span>
            </span>
          </label>
        ))}
        {templates.isLoading && <p className="text-sm text-ink-muted">Chargement des référentiels…</p>}
        {templates.isError && <InlineAlert>{errorMessage(templates.error)}</InlineAlert>}
        <p className="text-xs text-ink-muted">
          Les comptes que vous avez déjà ne sont ni modifiés ni supprimés ; seuls les comptes manquants sont ajoutés.
          Vous pouvez ensuite ajouter vos propres comptes ou en importer depuis Excel.
        </p>
      </div>
    </Modal>
  )
}

/** Import d'un plan comptable depuis Excel : vérification d'abord, enregistrement ensuite. */
export function ImportAccountsModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const toast = useToast()
  const importer = useImportAccounts()
  const inputRef = useRef<HTMLInputElement>(null)
  const [file, setFile] = useState<File | null>(null)
  const [report, setReport] = useState<ImportReport | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [update, setUpdate] = useState(true)

  const reset = () => {
    setFile(null)
    setReport(null)
    setError(null)
    if (inputRef.current) inputRef.current.value = ''
  }
  const close = () => {
    reset()
    onClose()
  }

  const run = async (dryRun: boolean) => {
    if (!file) return
    setError(null)
    try {
      const result = await importer.mutateAsync({ file, dryRun, update })
      setReport(result.data)
      if (!dryRun) {
        const { created, updated } = result.data
        toast.success(`${created} compte(s) créé(s), ${updated} mis à jour.`)
        close()
      }
    } catch (e) {
      setReport(null)
      setError(errorMessage(e))
    }
  }

  const checked = report?.dry_run === true
  const canImport = checked && ((report?.created ?? 0) > 0 || (report?.updated ?? 0) > 0)

  return (
    <Modal
      open={open}
      onClose={close}
      title="Importer le plan comptable depuis Excel"
      description="Fichier .xlsx ou .csv, par exemple le plan exporté puis modifié dans Excel. Seules les colonnes Code et Intitulé sont obligatoires."
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={close}>
            Fermer
          </Button>
          <Button
            variant="secondary"
            disabled={!file}
            loading={importer.isPending && importer.variables?.dryRun === true}
            onClick={() => void run(true)}
          >
            Vérifier le fichier
          </Button>
          <Button
            disabled={!canImport}
            loading={importer.isPending && importer.variables?.dryRun === false}
            onClick={() => void run(false)}
          >
            Importer {canImport ? `${(report?.created ?? 0) + (report?.updated ?? 0)} compte(s)` : ''}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="flex flex-col gap-3 rounded-xl border border-line bg-surface p-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-ink-muted">
            Colonnes : <strong>Code</strong>, <strong>Intitulé</strong>, Type (Actif, Passif, Capitaux, Produit, Charge),
            Rôle (Clients, Fournisseurs, Banque, Caisse, TVA…), Compte parent, Regroupement, Actif (oui/non). Le type est
            déduit de la classe du compte s'il est absent.
          </p>
          <Button
            size="sm"
            variant="secondary"
            icon={<Download className="size-4" aria-hidden="true" />}
            onClick={() => void downloadImportTemplate().catch((e) => toast.error(errorMessage(e)))}
          >
            Télécharger le modèle
          </Button>
        </div>

        <div>
          <label className="mb-1.5 block text-sm font-medium text-ink" htmlFor="import-file">
            Fichier à importer
          </label>
          <div className="flex items-center gap-3">
            <FileSpreadsheet className="size-5 shrink-0 text-ink-muted" aria-hidden="true" />
            <input
              id="import-file"
              ref={inputRef}
              type="file"
              accept=".xlsx,.csv,.txt"
              className="block w-full text-sm file:mr-3 file:rounded-lg file:border file:border-line file:bg-surface file:px-3 file:py-2 file:text-sm file:font-medium"
              onChange={(event) => {
                setFile(event.target.files?.[0] ?? null)
                setReport(null)
                setError(null)
              }}
            />
          </div>
        </div>

        <label className="flex items-start gap-2 text-sm text-ink">
          <input
            type="checkbox"
            className="mt-0.5"
            checked={update}
            onChange={(event) => {
              setUpdate(event.target.checked)
              setReport(null)
            }}
          />
          <span>
            Mettre à jour les comptes déjà existants (intitulé et statut actif).
            <span className="block text-xs text-ink-muted">
              Le type, le rôle et le parent d'un compte existant ne sont jamais modifiés par l'import.
            </span>
          </span>
        </label>

        {error && <InlineAlert>{error}</InlineAlert>}

        {report && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3 text-center sm:grid-cols-4">
              <div className="rounded-xl border border-line p-3">
                <p className="text-2xl font-semibold text-ink tabular">{report.created}</p>
                <p className="text-xs text-ink-muted">à créer</p>
              </div>
              <div className="rounded-xl border border-line p-3">
                <p className="text-2xl font-semibold text-ink tabular">{report.updated}</p>
                <p className="text-xs text-ink-muted">à mettre à jour</p>
              </div>
              <div className="rounded-xl border border-line p-3">
                <p className="text-2xl font-semibold text-ink tabular">{report.skipped}</p>
                <p className="text-xs text-ink-muted">inchangés (ignorés)</p>
              </div>
              <div className="rounded-xl border border-line p-3">
                <p className="text-2xl font-semibold text-ink tabular">{report.errors.length}</p>
                <p className="text-xs text-ink-muted">ligne(s) en erreur</p>
              </div>
            </div>

            {report.errors.length > 0 && (
              <div className="max-h-44 overflow-auto rounded-xl border border-line">
                <table className="w-full text-sm">
                  <thead className="bg-surface text-left text-xs text-ink-muted">
                    <tr>
                      <th className="px-3 py-2">Ligne</th>
                      <th className="px-3 py-2">Code</th>
                      <th className="px-3 py-2">Problème</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.errors.map((item) => (
                      <tr key={`${item.line}-${item.code}`} className="border-t border-line">
                        <td className="px-3 py-1.5 tabular">{item.line}</td>
                        <td className="px-3 py-1.5 font-mono">{item.code}</td>
                        <td className="px-3 py-1.5">{item.message}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {report.preview.length > 0 && (
              <div>
                <p className="mb-1 text-xs font-medium text-ink-muted">
                  Aperçu des premiers comptes à créer
                </p>
                <ul className="divide-y divide-line rounded-xl border border-line text-sm">
                  {report.preview.map((item) => (
                    <li key={item.code} className="flex items-center justify-between gap-3 px-3 py-1.5">
                      <span>
                        <span className="font-mono font-medium">{item.code}</span> — {item.name}
                      </span>
                      <span className="text-xs text-ink-muted">{accountTypeLabels[item.type as AccountType]}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {canImport && (
              <p className="flex items-center gap-2 text-xs text-ink-muted">
                <Upload className="size-3.5" aria-hidden="true" />
                Les lignes en erreur seront ignorées ; cliquez sur « Importer » pour enregistrer les autres.
              </p>
            )}
          </div>
        )}
      </div>
    </Modal>
  )
}
