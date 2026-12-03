/** Menu des rapports : sections demandées, avec l'état d'avancement de chaque rapport. */
export type StatementKind = 'period' | 'asof' | 'ledger' | 'year' | 'none' | 'partners' | 'customer'

export interface ReportEntry {
  slug: string
  label: string
  description: string
  /** false : rapport annoncé mais pas encore disponible. */
  ready: boolean
  kind?: StatementKind
}

export interface ReportSection {
  title: string
  items: ReportEntry[]
}

export const reportSections: ReportSection[] = [
  {
    title: 'Comptes annuels',
    items: [
      { slug: 'balance-sheet', label: 'Bilan', description: 'Actif et passif selon le PCG 2005, comparé à l\'année précédente.', ready: true, kind: 'asof' },
      { slug: 'income-statement', label: 'Compte de résultat', description: 'Résultat d\'exploitation, financier, extraordinaire et net, par nature.', ready: true, kind: 'period' },
      { slug: 'cash-flow', label: 'Tableau des flux de trésorerie', description: 'Flux opérationnels, d\'investissement et de financement.', ready: true, kind: 'period' },
      { slug: 'depreciation', label: 'Tableau d\'amortissement', description: 'Dotations, amortissements cumulés et valeur nette de chaque bien.', ready: true, kind: 'year' },
    ],
  },
  {
    title: 'Grands livres',
    items: [
      { slug: 'trial-balance', label: 'Balance générale', description: 'Soldes d\'ouverture, mouvements et soldes de clôture par compte.', ready: true, kind: 'period' },
      { slug: 'general-ledger', label: 'Grand livre général', description: 'Mouvements détaillés de tous les comptes, avec solde progressif.', ready: true, kind: 'ledger' },
    ],
  },
  {
    title: 'Rapports partenaires',
    items: [
      { slug: 'partner-ledger', label: 'Grand livre partenaires', description: 'Factures, règlements et avoirs par client ou par fournisseur.', ready: true, kind: 'partners' },
      { slug: 'customer-statement', label: 'Relevé client', description: 'Factures, règlements et solde d\'un client.', ready: true, kind: 'customer' },
      { slug: 'receivables-aging', label: 'Échéancier clients', description: 'Créances classées par retard de paiement.', ready: true, kind: 'asof' },
      { slug: 'payables-aging', label: 'Échéancier fournisseurs', description: 'Dettes classées par retard de paiement.', ready: true, kind: 'asof' },
    ],
  },
  {
    title: 'Taxes et fiscalité',
    items: [
      { slug: 'vat-return', label: 'Déclaration de TVA', description: 'TVA collectée, déductible et à payer, avec le détail par taux.', ready: true, kind: 'period' },
      { slug: 'non-deductible', label: 'Charges non déductibles', description: 'Charges exclues du résultat fiscal et passage au résultat fiscal.', ready: true, kind: 'period' },
    ],
  },
  {
    title: 'Gestion',
    items: [
      { slug: 'invoice-analysis', label: 'Analyse des factures', description: 'Facturation par période, client et statut.', ready: false },
      { slug: 'cash-analysis', label: 'Analyse des flux de trésorerie', description: 'Encaissements et décaissements par période.', ready: false },
    ],
  },
  {
    title: 'Rapport analytique',
    items: [
      { slug: 'analytic-summary', label: 'Synthèse', description: 'Résultats par axe analytique.', ready: false },
      { slug: 'loans', label: 'Analyse des emprunts', description: 'Échéancier, intérêts et capital restant dû.', ready: true, kind: 'none' },
    ],
  },
]

export const findReport = (slug: string): ReportEntry | undefined =>
  reportSections.flatMap((s) => s.items).find((i) => i.slug === slug)
