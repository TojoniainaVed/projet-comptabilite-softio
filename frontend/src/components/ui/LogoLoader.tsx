import { Logo } from '@/components/Logo'
import { cn } from '@/lib/utils'
import '@/styles/shine.css'

const heights = { sm: 'h-9', md: 'h-12', lg: 'h-16' } as const

/**
 * Logo Softio placé à l'avance : immobile au repos, il tourne sur lui-même (sans fin) quand `active` est vrai.
 * Le mouvement s'arrête si l'utilisateur a demandé « réduire les animations ».
 */
export function LogoSpinner({
  active = false,
  label,
  size = 'md',
  className,
}: {
  active?: boolean
  label?: string
  size?: keyof typeof heights
  className?: string
}) {
  return (
    <div
      role={active ? 'status' : undefined}
      aria-live={active ? 'polite' : undefined}
      className={cn('flex items-center gap-3', className)}
    >
      <span className="inline-flex" style={{ perspective: 600 }}>
        <Logo variant="icon" className={cn(heights[size], active && 'logo-flip')} />
      </span>
      {label && <span className="text-sm font-medium text-ink">{label}</span>}
    </div>
  )
}

/** Voile plein écran avec le logo qui tourne : pour une opération longue sans emplacement dédié. */
export function LoadingOverlay({ label }: { label: string }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-surface/75 backdrop-blur-sm">
      <div className="rounded-2xl border border-line bg-surface px-10 py-8 shadow-overlay">
        <LogoSpinner active size="lg" label={label} className="flex-col" />
      </div>
    </div>
  )
}
