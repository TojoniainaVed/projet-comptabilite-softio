import type { ReactNode } from 'react'
import '@/styles/shine.css'

/**
 * Grand titre de page : texte vert qui brille (reflet qui balaie le texte) et petite étoile scintillante,
 * avec une pastille d'icône à gauche et un sous-titre. Respecte « réduire les animations » du système.
 */
export function ShineTitle({
  title,
  subtitle,
  icon,
}: {
  title: string
  subtitle?: ReactNode
  icon?: ReactNode
}) {
  return (
    <div className="flex items-center gap-4">
      {icon && (
        <span className="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-brand-50 text-brand-700 ring-1 ring-brand-100">
          {icon}
        </span>
      )}
      <div className="min-w-0">
        <h1 className="relative inline-block text-3xl leading-tight font-extrabold tracking-tight sm:text-4xl">
          <span className="title-shine">{title}</span>
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            className="title-star absolute -top-2 -right-6 size-5 text-brand-500"
          >
            <path
              fill="currentColor"
              d="M12 0l2.5 9.5L24 12l-9.5 2.5L12 24l-2.5-9.5L0 12l9.5-2.5Z"
            />
          </svg>
        </h1>
        {subtitle && <p className="mt-0.5 text-sm text-ink-muted">{subtitle}</p>}
      </div>
    </div>
  )
}