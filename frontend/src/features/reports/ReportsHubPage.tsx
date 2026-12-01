import { Link } from 'react-router-dom'
import { FileBarChart, Lock } from 'lucide-react'
import { PageHeader } from '@/components/ui/PageHeader'
import { Card } from '@/components/ui/Card'
import { reportSections } from '@/features/reports/catalog'

/** Accueil des rapports, organisé par famille ; les rapports pas encore livrés sont signalés comme tels. */
export function ReportsHubPage() {
  return (
    <>
      <PageHeader
        title="Rapports"
        description="États calculés en direct à partir des écritures validées. Ce sont des aides de gestion, pas des états certifiés."
      />
      <div className="space-y-6">
        {reportSections.map((section) => (
          <section key={section.title} aria-labelledby={`sec-${section.title}`}>
            <h2 id={`sec-${section.title}`} className="mb-3 text-sm font-semibold text-ink">
              {section.title}
            </h2>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {section.items.map((item) =>
                item.ready ? (
                  <Link
                    key={item.slug}
                    to={`/reports/${item.slug}`}
                    className="rounded-xl border border-line bg-surface p-4 transition hover:-translate-y-0.5 hover:border-brand-600"
                  >
                    <div className="flex items-center gap-2 font-medium text-ink">
                      <FileBarChart className="size-4 text-brand-700" aria-hidden="true" />
                      {item.label}
                    </div>
                    <p className="mt-1 text-sm text-ink-muted">{item.description}</p>
                  </Link>
                ) : (
                  <div
                    key={item.slug}
                    className="rounded-xl border border-dashed border-line bg-canvas p-4 text-ink-muted"
                  >
                    <div className="flex items-center gap-2 font-medium">
                      <Lock className="size-4" aria-hidden="true" />
                      {item.label}
                      <span className="ml-auto rounded-full bg-surface px-2 py-0.5 text-xs">À venir</span>
                    </div>
                    <p className="mt-1 text-sm">{item.description}</p>
                  </div>
                ),
              )}
            </div>
          </section>
        ))}
        <Card>
          <p className="text-sm text-ink-muted">
            Anciens états (balance, grand livre d'un compte, compte de résultat et bilan simplifié) :{' '}
            <Link to="/reports/legacy" className="font-medium text-brand-700 hover:underline">
              ouvrir
            </Link>
            . La trésorerie se consulte dans{' '}
            <Link to="/treasury" className="font-medium text-brand-700 hover:underline">
              Trésorerie
            </Link>
            .
          </p>
        </Card>
      </div>
    </>
  )
}
