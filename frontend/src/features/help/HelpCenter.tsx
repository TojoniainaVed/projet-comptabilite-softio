import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertTriangle, ArrowLeft, ArrowRight, Lightbulb, LifeBuoy, ListChecks, Search } from 'lucide-react'
import { cn } from '@/lib/utils'
import {
  ARTICLES,
  CATEGORIES,
  GLOSSARY,
  SUPPORT_EMAIL,
  getArticle,
  searchArticles,
  type HelpArticle,
} from './helpContent'

const card = 'rounded-control border border-line bg-surface p-5 shadow-card'

interface HelpCenterProps {
  articleId: string
  onSelect: (id: string) => void
  /** Appelé quand on quitte l’aide pour ouvrir une page de l’application. */
  onNavigate: () => void
}

/** Contenu du centre d’aide : recherche, sommaire et tutoriel affiché. */
export function HelpCenter({ articleId, onSelect, onNavigate }: HelpCenterProps) {
  const [query, setQuery] = useState('')
  const contentRef = useRef<HTMLDivElement>(null)
  const article = getArticle(articleId)
  const results = query.trim() ? searchArticles(query) : null

  const select = (id: string) => {
    setQuery('')
    onSelect(id)
  }

  // Revient en haut du tutoriel quand on change de sujet.
  useEffect(() => {
    contentRef.current?.scrollTo({ top: 0 })
  }, [articleId, results === null])

  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="shrink-0 border-b border-line bg-surface px-5 py-4 pr-14">
        <h1 className="text-lg font-semibold text-ink">Centre d’aide</h1>
        <p className="text-sm text-ink-muted">Apprenez à utiliser Softio Comptabilité pas à pas.</p>
        <label className="mt-3 flex max-w-xl items-center gap-2 rounded-control border border-line bg-canvas px-3 py-2 text-ink-muted focus-within:text-ink">
          <Search className="size-4 shrink-0" aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Rechercher : facture, paiement, TVA, écriture…"
            aria-label="Rechercher dans l’aide"
            className="w-full bg-transparent text-sm text-ink outline-none placeholder:text-ink-muted"
          />
        </label>
        {/* Mobile : liste déroulante pour changer de tutoriel */}
        <select
          className="mt-3 w-full rounded-control border border-line bg-canvas px-3 py-2 text-sm text-ink lg:hidden"
          value={article?.id ?? ''}
          onChange={(e) => select(e.target.value)}
          aria-label="Choisir un tutoriel"
        >
          {CATEGORIES.map((c) => (
            <optgroup key={c.id} label={c.label}>
              {ARTICLES.filter((a) => a.category === c.id).map((a) => (
                <option key={a.id} value={a.id}>
                  {a.title}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
      </header>

      <div className="grid min-h-0 flex-1 lg:grid-cols-[250px_minmax(0,1fr)]">
        <nav aria-label="Sommaire de l’aide" className="hidden overflow-y-auto border-r border-line p-3 lg:block">
          <div className="space-y-4">
            {CATEGORIES.map((c) => (
              <div key={c.id}>
                <p className="mb-1 px-3 text-xs font-semibold text-ink-muted">{c.label}</p>
                <ul className="space-y-0.5">
                  {ARTICLES.filter((a) => a.category === c.id).map((a) => (
                    <li key={a.id}>
                      <button
                        type="button"
                        onClick={() => select(a.id)}
                        aria-current={a.id === article?.id && !results ? 'page' : undefined}
                        className={cn(
                          'block w-full rounded-control px-3 py-1.5 text-left text-sm transition-colors',
                          a.id === article?.id && !results
                            ? 'bg-[var(--sb-active-bg)] font-medium text-[color:var(--sb-active-fg)]'
                            : 'text-ink-muted hover:bg-surface hover:text-ink',
                        )}
                      >
                        {a.title}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </nav>

        <div ref={contentRef} className="min-w-0 overflow-y-auto p-5">
          {results ? (
            <div className={card}>
              <h2 className="text-lg font-semibold text-ink">
                {results.length} résultat{results.length > 1 ? 's' : ''} pour « {query.trim()} »
              </h2>
              {results.length === 0 ? (
                <p className="mt-3 text-sm text-ink-muted">
                  Aucun tutoriel ne correspond. Essayez un autre mot, ou{' '}
                  <a className="font-medium text-ink underline" href={`mailto:${SUPPORT_EMAIL}`}>
                    contactez le support
                  </a>
                  .
                </p>
              ) : (
                <ul className="mt-3 divide-y divide-[color:var(--sb-line)]">
                  {results.map((a) => (
                    <li key={a.id}>
                      <button type="button" onClick={() => select(a.id)} className="block w-full py-3 text-left hover:bg-canvas">
                        <span className="block text-sm font-medium text-ink">{a.title}</span>
                        <span className="mt-0.5 block text-xs text-ink-muted">{a.summary}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ) : article ? (
            <ArticleView article={article} onSelect={select} onNavigate={onNavigate} />
          ) : (
            <div className={card}>
              <h2 className="text-lg font-semibold text-ink">Cette aide n’existe pas</h2>
              <button type="button" onClick={() => select('premiers-pas')} className="mt-3 text-sm font-medium text-ink underline">
                Revenir aux premiers pas
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

function ArticleView({
  article,
  onSelect,
  onNavigate,
}: {
  article: HelpArticle
  onSelect: (id: string) => void
  onNavigate: () => void
}) {
  const category = CATEGORIES.find((c) => c.id === article.category)
  const index = ARTICLES.findIndex((a) => a.id === article.id)
  const previous = ARTICLES[index - 1]
  const next = ARTICLES[index + 1]
  const related = (article.related ?? [])
    .map((id) => getArticle(id))
    .filter((a): a is HelpArticle => Boolean(a))

  return (
    <article className="space-y-4">
      <div className={card}>
        <p className="text-xs font-medium text-ink-muted">
          {category?.label} · environ {article.minutes} min
        </p>
        <h2 className="mt-1 text-2xl font-semibold text-ink">{article.title}</h2>
        <p className="mt-2 text-sm text-ink-muted">{article.summary}</p>
        {article.intro && <p className="mt-4 text-sm leading-relaxed text-ink">{article.intro}</p>}
        {article.open && (
          <Link
            to={article.open.to}
            onClick={onNavigate}
            className="mt-4 inline-flex items-center gap-2 rounded-control bg-[var(--sb-active-bg)] px-3 py-2 text-sm font-medium text-[color:var(--sb-active-fg)] hover:opacity-90"
          >
            {article.open.label}
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        )}
      </div>

      {article.kind === 'glossary' && (
        <dl className={cn(card, 'divide-y divide-[color:var(--sb-line)] py-2')}>
          {[...GLOSSARY]
            .sort((a, b) => a.term.localeCompare(b.term, 'fr'))
            .map((g) => (
              <div key={g.term} className="py-3">
                <dt className="text-sm font-semibold text-ink">{g.term}</dt>
                <dd className="mt-1 text-sm leading-relaxed text-ink-muted">{g.definition}</dd>
              </div>
            ))}
        </dl>
      )}

      {article.before && article.before.length > 0 && (
        <div className={card}>
          <h3 className="flex items-center gap-2 text-sm font-semibold text-ink">
            <ListChecks className="size-4" aria-hidden="true" /> Avant de commencer
          </h3>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-ink-muted">
            {article.before.map((b) => (
              <li key={b}>{b}</li>
            ))}
          </ul>
        </div>
      )}

      {article.steps.length > 0 && (
        <div className={card}>
          <h3 className="text-sm font-semibold text-ink">Pas à pas</h3>
          <ol className="mt-4 space-y-5">
            {article.steps.map((step, i) => (
              <li key={step.title} className="flex gap-3">
                <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-[var(--sb-active-bg)] text-xs font-semibold text-[color:var(--sb-active-fg)]">
                  {i + 1}
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-medium text-ink">{step.title}</p>
                  <p className="mt-1 text-sm leading-relaxed text-ink-muted">{step.text}</p>
                  {step.to && (
                    <Link
                      to={step.to}
                      onClick={onNavigate}
                      className="mt-2 inline-flex items-center gap-1 text-sm font-medium text-ink underline"
                    >
                      {step.toLabel ?? 'Ouvrir la page'}
                      <ArrowRight className="size-3.5" aria-hidden="true" />
                    </Link>
                  )}
                </div>
              </li>
            ))}
          </ol>
        </div>
      )}

      {article.tips && article.tips.length > 0 && (
        <div className={card}>
          <h3 className="flex items-center gap-2 text-sm font-semibold text-ink">
            <Lightbulb className="size-4" aria-hidden="true" /> Conseils
          </h3>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-ink-muted">
            {article.tips.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        </div>
      )}

      {article.mistakes && article.mistakes.length > 0 && (
        <div className={card}>
          <h3 className="flex items-center gap-2 text-sm font-semibold text-ink">
            <AlertTriangle className="size-4" aria-hidden="true" /> Erreurs fréquentes
          </h3>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-ink-muted">
            {article.mistakes.map((m) => (
              <li key={m}>{m}</li>
            ))}
          </ul>
        </div>
      )}

      {related.length > 0 && (
        <div className={card}>
          <h3 className="text-sm font-semibold text-ink">En savoir plus</h3>
          <ul className="mt-2 space-y-1">
            {related.map((a) => (
              <li key={a.id}>
                <button
                  type="button"
                  onClick={() => onSelect(a.id)}
                  className="flex w-full items-start justify-between gap-3 rounded-control px-2 py-2 text-left hover:bg-canvas"
                >
                  <span>
                    <span className="block text-sm font-medium text-ink">{a.title}</span>
                    <span className="block text-xs text-ink-muted">{a.summary}</span>
                  </span>
                  <ArrowRight className="mt-0.5 size-4 shrink-0 text-ink-muted" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        {previous ? (
          <button type="button" onClick={() => onSelect(previous.id)} className="inline-flex items-center gap-2 text-sm text-ink-muted hover:text-ink">
            <ArrowLeft className="size-4" aria-hidden="true" /> {previous.title}
          </button>
        ) : (
          <span />
        )}
        {next && (
          <button type="button" onClick={() => onSelect(next.id)} className="inline-flex items-center gap-2 text-sm font-medium text-ink hover:underline">
            {next.title} <ArrowRight className="size-4" aria-hidden="true" />
          </button>
        )}
      </div>

      <p className="flex items-center gap-2 border-t border-line pt-4 text-sm text-ink-muted">
        <LifeBuoy className="size-4 shrink-0" aria-hidden="true" />
        Vous ne trouvez pas la réponse ?{' '}
        <a className="font-medium text-ink underline" href={`mailto:${SUPPORT_EMAIL}`}>
          Contacter le support
        </a>
      </p>
    </article>
  )
}
