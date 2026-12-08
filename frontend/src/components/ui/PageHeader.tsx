import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ChevronRight } from 'lucide-react'
import { cn } from '@/lib/utils'
import '@/styles/shine.css'

export interface Crumb {
  label: string
  to?: string
}

export function Breadcrumbs({ items }: { items: Crumb[] }) {
  return (
    <nav aria-label="Fil d'Ariane">
      <ol className="flex flex-wrap items-center gap-1 text-xs text-ink-muted">
        {items.map((item, index) => (
          <li key={`${item.label}-${index}`} className="flex items-center gap-1">
            {index > 0 && <ChevronRight className="size-3" aria-hidden="true" />}
            {item.to && index < items.length - 1 ? (
              <Link to={item.to} className="hover:text-ink hover:underline">
                {item.label}
              </Link>
            ) : (
              <span aria-current={index === items.length - 1 ? 'page' : undefined}>
                {item.label}
              </span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  )
}

interface PageHeaderProps {
  title: string
  description?: string
  breadcrumbs?: Crumb[]
  actions?: ReactNode
  className?: string
  variant?: 'default' | 'admin'
}

/** Petite étoile à quatre branches qui scintille à côté du titre. */
function TitleStar() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className="title-star absolute -top-2 -right-7 size-6 text-brand-500"
    >
      <path fill="currentColor" d="M12 0l2.5 9.5L24 12l-9.5 2.5L12 24l-2.5-9.5L0 12l9.5-2.5Z" />
    </svg>
  )
}

export function PageHeader({
  title,
  description,
  breadcrumbs,
  actions,
  className,
  variant = 'default',
}: PageHeaderProps) {
  const admin = variant === 'admin'
  return (
    <div
      className={cn(
        'mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between',
        admin && 'softio-admin-page-header',
        className,
      )}
    >
      <div className="space-y-1">
        {breadcrumbs && <Breadcrumbs items={breadcrumbs} />}
        {admin ? (
          <h1 className="text-xl font-semibold text-ink">{title}</h1>
        ) : (
          <h1 className="relative inline-block text-3xl leading-tight font-extrabold tracking-tight sm:text-4xl">
            <span className="title-shine">{title}</span>
            <TitleStar />
          </h1>
        )}
        {description && <p className="text-sm text-ink-muted">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  )
}
