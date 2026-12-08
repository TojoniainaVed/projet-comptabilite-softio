import { useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { useLocation } from 'react-router-dom'
import { BookOpen, HelpCircle, LifeBuoy, Search, X } from 'lucide-react'
import { IconButton, usePopover } from '@/components/TopBarUi'
import { HelpCenter } from './HelpCenter'
import { ARTICLES, SUPPORT_EMAIL, articlesForPath, searchArticles, type HelpArticle } from './helpContent'

/** Grande fenêtre du centre d’aide, affichée au-dessus de la page (sans changer d’adresse). */
function HelpDialog({ articleId, onSelect, onClose }: { articleId: string; onSelect: (id: string) => void; onClose: () => void }) {
  // Échap ferme la fenêtre ; la page derrière ne défile plus pendant qu’elle est ouverte.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = previous
    }
  }, [onClose])

  // Rendue dans <body> : la barre du haut a un flou qui casserait un affichage « fixed ».
  return createPortal(
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-ink/50 p-3 sm:p-6"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Centre d’aide"
        className="relative flex h-[88vh] w-full max-w-5xl flex-col overflow-hidden rounded-control border border-line bg-canvas shadow-card"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Fermer l’aide"
          className="absolute right-3 top-3 z-10 rounded-control p-1.5 text-ink-muted hover:bg-canvas hover:text-ink"
        >
          <X className="size-5" aria-hidden="true" />
        </button>
        <HelpCenter articleId={articleId} onSelect={onSelect} onNavigate={onClose} />
      </div>
    </div>,
    document.body,
  )
}

/** Bouton Aide : petit panneau rapide + accès au centre d’aide complet. */
export function HelpMenu() {
  const { open, setOpen, ref } = usePopover()
  const { pathname } = useLocation()
  const [query, setQuery] = useState('')
  const [dialogArticle, setDialogArticle] = useState<string | null>(null)

  const contextual = useMemo(() => articlesForPath(pathname), [pathname])
  const results = query.trim() ? searchArticles(query) : null
  const suggestions = contextual.length > 0 ? contextual : ARTICLES.slice(0, 4)

  const openCenter = (id: string) => {
    setDialogArticle(id)
    setOpen(false)
  }

  const row = (a: HelpArticle) => (
    <li key={a.id}>
      <button type="button" className="tb-contact" onClick={() => openCenter(a.id)}>
        <span className="grow">
          <p>{a.title}</p>
          <small>{a.summary}</small>
        </span>
      </button>
    </li>
  )

  return (
    <div className="tb-pop" ref={ref}>
      <IconButton
        label="Aide"
        active={open}
        onClick={() => {
          if (!open) setQuery('')
          setOpen(!open)
        }}
      >
        <HelpCircle size={18} />
      </IconButton>

      {open && (
        <div className="tb-panel" role="dialog" aria-label="Aide">
          <div className="tb-panel-head">
            <strong>Aide</strong>
          </div>
          <label className="tb-search">
            <Search size={15} aria-hidden="true" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Rechercher une aide"
              aria-label="Rechercher une aide"
              autoFocus
            />
          </label>

          <div className="tb-help-body">
            {results ? (
              <ul className="tb-list">
                {results.length === 0 && (
                  <li className="tb-empty">Aucun résultat. Essayez un autre mot, ou contactez le support.</li>
                )}
                {results.slice(0, 6).map(row)}
              </ul>
            ) : (
              <>
                <p className="tb-help-title">{contextual.length > 0 ? 'Sur cette page' : 'Pour commencer'}</p>
                <ul className="tb-list">{suggestions.map(row)}</ul>
              </>
            )}
          </div>

          <button type="button" className="tb-help-support tb-help-button" onClick={() => openCenter('premiers-pas')}>
            <BookOpen size={15} aria-hidden="true" /> Ouvrir le centre d’aide
          </button>
          <a className="tb-help-support" href={`mailto:${SUPPORT_EMAIL}`}>
            <LifeBuoy size={15} aria-hidden="true" /> Contacter le support
          </a>
        </div>
      )}

      {dialogArticle && (
        <HelpDialog articleId={dialogArticle} onSelect={setDialogArticle} onClose={() => setDialogArticle(null)} />
      )}
    </div>
  )
}
