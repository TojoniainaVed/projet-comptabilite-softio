import { Outlet } from 'react-router-dom'
import { BarChart3, FileText, ShieldCheck } from 'lucide-react'
import { Logo } from '@/components/Logo'
import { usePlatform } from '@/features/auth/usePlatform'

const highlights = [
  { icon: BarChart3, label: 'Pilotage financier' },
  { icon: FileText, label: 'Gestion des factures' },
  { icon: ShieldCheck, label: 'Sécurité renforcée' },
]

export function AuthLayout() {
  const platform = usePlatform()
  const name = platform?.platform_name ?? 'Softio Comptabilité'

  return (
    <div className="grid min-h-screen bg-surface lg:grid-cols-[55fr_45fr]">
      <aside className="relative hidden flex-col overflow-hidden bg-linear-to-br from-admin to-brand-500 px-12 py-10 text-white lg:flex">
        {/* Photo de fond : frontend/public/login-bg.jpg (le dégradé de la photo est déjà vert, texte à gauche). */}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[url('/login-bg.jpg')] bg-cover bg-[position:70%_center]"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-linear-to-r from-admin/55 via-admin/10 to-transparent"
        />

        <div className="relative z-10 my-auto py-8">
          <div className="mb-10 w-fit rounded-card bg-white px-6 py-3.5 shadow-overlay">
            <Logo className="h-16" />
          </div>
          <div className="max-w-md">
            <h2 className="text-4xl leading-tight font-bold">
              La comptabilité de votre entreprise, en <span className="text-brand-200">toute clarté.</span>
            </h2>
            <div aria-hidden="true" className="my-6 h-0.5 w-14 rounded-full bg-brand-200/70" />
            <p className="text-base leading-relaxed text-white/80 [@media(max-height:600px)]:hidden">
              Écritures, factures, paiements et rapports réunis dans un seul espace de travail.
            </p>
          </div>
          <ul className="mt-10 flex max-w-md items-stretch [@media(max-height:700px)]:hidden">
            {highlights.map(({ icon: Icon, label }, index) => (
              <li
                key={label}
                className={`flex flex-1 flex-col items-center gap-2 px-2 text-center text-xs text-white/85 ${
                  index > 0 ? 'border-l border-white/15' : ''
                }`}
              >
                <span className="flex size-10 items-center justify-center rounded-full bg-white/10 ring-1 ring-white/15">
                  <Icon className="size-5 text-brand-200" aria-hidden="true" />
                </span>
                {label}
              </li>
            ))}
          </ul>
        </div>
        <p className="relative z-10 flex items-center gap-2 text-xs text-white/70">
          <ShieldCheck className="size-4 text-brand-200" aria-hidden="true" />
          © {new Date().getFullYear()} {name}. Tous droits réservés.
        </p>
      </aside>

      <div className="relative flex flex-col overflow-hidden">
        <header className="flex items-center border-b border-line bg-surface px-6 py-4 lg:hidden">
          <Logo className="h-9" />
        </header>
        {/* Vague décorative discrète en bas du panneau de formulaire */}
        <svg
          aria-hidden="true"
          viewBox="0 0 400 160"
          preserveAspectRatio="none"
          className="pointer-events-none absolute right-0 bottom-0 h-40 w-full max-w-xl text-brand-50"
        >
          <path d="M0 160V110C70 70 140 120 220 90C300 60 350 20 400 0V160Z" fill="currentColor" />
        </svg>
        <main className="relative z-10 flex flex-1 items-center justify-center px-6 py-10 sm:px-9">
          <div className="w-full max-w-md">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  )
}