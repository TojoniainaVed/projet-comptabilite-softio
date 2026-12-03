import { useEffect, useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Modal } from '@/components/ui/Modal'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { LoadingSpinner } from '@/components/ui/Spinner'
import { ErrorState, InlineAlert } from '@/components/feedback/States'
import { useToast } from '@/components/feedback/Toast'
import { api } from '@/lib/api-client'
import { errorMessage } from '@/lib/form-errors'

interface Item {
  id: number
  code: string
  name: string
  percent: string
}

/** Écran de marquage : pour chaque compte de charges, la part (en %) qui n'est pas déductible fiscalement. */
export function NonDeductibleModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const toast = useToast()
  const client = useQueryClient()
  const query = useQuery({
    queryKey: ['accounts', 'non-deductible'],
    queryFn: ({ signal }) => api.get<{ data: Item[] }>('/accounts/non-deductible', undefined, signal),
    select: (r) => r.data,
    enabled: open,
  })
  const [draft, setDraft] = useState<Record<number, string>>({})
  const [search, setSearch] = useState('')
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (query.data) setDraft(Object.fromEntries(query.data.map((i) => [i.id, i.percent === '0.00' ? '' : i.percent])))
  }, [query.data])

  const save = useMutation({
    mutationFn: (items: { id: number; percent: number }[]) =>
      api.put<{ data: { updated: number } }>('/accounts/non-deductible', { items }),
    onSuccess: () =>
      Promise.all([
        client.invalidateQueries({ queryKey: ['accounts', 'non-deductible'] }),
        client.invalidateQueries({ queryKey: ['reports', 'statement'] }),
      ]),
  })

  const changes = useMemo(
    () =>
      (query.data ?? [])
        .map((i) => ({ id: i.id, percent: Number(draft[i.id] === '' || draft[i.id] === undefined ? 0 : draft[i.id]) }))
        .filter((c, idx) => c.percent !== Number((query.data ?? [])[idx]?.percent ?? 0)),
    [draft, query.data],
  )
  const invalid = changes.some((c) => Number.isNaN(c.percent) || c.percent < 0 || c.percent > 100)

  const rows = (query.data ?? []).filter((i) => {
    const term = search.trim().toLowerCase()
    return term === '' || i.code.includes(term) || i.name.toLowerCase().includes(term)
  })

  const submit = async () => {
    setError(null)
    try {
      await save.mutateAsync(changes)
      toast.success('Parts non déductibles enregistrées.')
      onClose()
    } catch (e) {
      setError(errorMessage(e))
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Paramétrer les charges non déductibles"
      description="Indiquez, pour chaque compte de charges, la part non déductible en pourcentage (0 = entièrement déductible, 100 = jamais déductible)."
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Fermer
          </Button>
          <Button disabled={changes.length === 0 || invalid} loading={save.isPending} onClick={() => void submit()}>
            Enregistrer {changes.length > 0 ? `(${changes.length})` : ''}
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <Input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Rechercher par code ou intitulé…"
          aria-label="Rechercher un compte"
        />
        {error && <InlineAlert>{error}</InlineAlert>}
        {query.isLoading && <LoadingSpinner />}
        {query.isError && <ErrorState message={errorMessage(query.error)} onRetry={() => void query.refetch()} />}
        {query.data && (
          <div className="max-h-[50vh] overflow-auto rounded-xl border border-line">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-surface text-left text-xs text-ink-muted">
                <tr>
                  <th className="px-3 py-2">Compte</th>
                  <th className="w-32 px-3 py-2 text-right">Part non déductible (%)</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((item) => {
                  const value = draft[item.id] ?? ''
                  const bad = value !== '' && (Number.isNaN(Number(value)) || Number(value) < 0 || Number(value) > 100)
                  return (
                    <tr key={item.id} className="border-t border-line">
                      <td className="px-3 py-1.5">
                        <span className="font-mono font-medium">{item.code}</span> — {item.name}
                      </td>
                      <td className="px-3 py-1.5">
                        <Input
                          type="number"
                          inputMode="decimal"
                          min={0}
                          max={100}
                          step="0.01"
                          className="h-8 text-right"
                          value={value}
                          aria-label={`Part non déductible du compte ${item.code}`}
                          aria-invalid={bad || undefined}
                          onChange={(event) => setDraft((d) => ({ ...d, [item.id]: event.target.value }))}
                        />
                      </td>
                    </tr>
                  )
                })}
                {rows.length === 0 && (
                  <tr>
                    <td colSpan={2} className="px-3 py-6 text-center text-ink-muted">
                      Aucun compte de charges.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </Modal>
  )
}
