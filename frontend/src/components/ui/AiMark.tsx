import { Bot } from 'lucide-react'
import { cn } from '@/lib/utils'

/**
 * Repère visuel « automatisé par l'IA » : petit robot.
 * - AiIcon : l'icône seule (à poser à côté d'un libellé ou d'un champ).
 * - AiBadge : pastille « robot + IA » (à poser dans un titre, une liste, un bouton).
 */
export function AiIcon({
  size = 16,
  title = "Automatisé par l'IA",
  className,
}: {
  size?: number
  title?: string
  className?: string
}) {
  return (
    <span
      title={title}
      role="img"
      aria-label={title}
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-full bg-brand-50 p-1 text-brand-700',
        className,
      )}
    >
      <Bot width={size} height={size} aria-hidden="true" />
    </span>
  )
}

export function AiBadge({
  label = 'IA',
  title = "Automatisé par l'IA",
  className,
}: {
  label?: string
  title?: string
  className?: string
}) {
  return (
    <span
      title={title}
      className={cn(
        'inline-flex items-center gap-1 rounded-full bg-brand-50 px-2 py-0.5 text-xs font-semibold text-brand-700',
        className,
      )}
    >
      <Bot className="size-3.5" aria-hidden="true" />
      {label}
    </span>
  )
}
