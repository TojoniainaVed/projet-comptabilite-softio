import { Link } from 'react-router-dom'
import { Logo } from '@/components/Logo'
import {
  BookOpen,
  Contact,
  FileText,
  FileUser,
  Landmark,
  Package,
  LayoutDashboard,
  ListTree,
  Receipt,
  Settings,
  ShieldCheck,
  Truck,
  Users,
  Wallet,
  BarChart3,
} from 'lucide-react'
import { Shell, type NavItem } from '@/layouts/Shell'
import { useAuth } from '@/features/auth/AuthProvider'

const nav: NavItem[] = [
  {
    to: '/',
    label: 'Tableau de bord',
    icon: LayoutDashboard,
    permission: 'reports.view',
    end: true,
  },
  {
    to: '/accounts',
    label: 'Plan comptable',
    icon: ListTree,
    permission: 'accounts.view',
  },
  {
    to: '/journal-entries',
    label: 'Écritures',
    icon: BookOpen,
    permission: 'entries.view',
  },

  // Clients et fournisseurs regroupés dans le menu Tiers
  {
    label: 'Tiers',
    icon: Contact,
    permission: 'partners.view',
    children: [
      {
        to: '/customers',
        label: 'Clients',
        icon: Users,
        permission: 'partners.view',
      },
      {
        to: '/suppliers',
        label: 'Fournisseurs',
        icon: Truck,
        permission: 'partners.view',
      },
    ],
  },

  // Factures clients et fournisseurs regroupées dans Facturation
   {
  label: 'Facturation',
  icon: FileText,
  children: [
    { to: '/sales/invoices', label: 'Factures clients', icon: FileUser, permission: 'invoices.view' },
    { to: '/purchases/invoices', label: 'Factures fournisseurs', icon: FileText, permission: 'invoices.view' },
    { to: '/products', label: 'Produits et services', icon: Package, permission: 'invoices.view' },
    { to: '/credit-notes', label: 'Avoir', icon: Receipt, permission: 'credit_notes.view' },
  ],
},

  {
    to: '/fixed-assets',
    label: 'Immobilisations',
    icon: Package,
    permission: 'entries.view',
  },

  // Paiements et trésorerie regroupés
  // Le parent n'a volontairement aucune permission propre.
  // Chaque sous-menu conserve sa permission individuelle.
  {
    label: 'Trésorerie',
    icon: Landmark,
    children: [
      {
        to: '/payments',
        label: 'Paiements',
        icon: Wallet,
        permission: 'payments.view',
      },
      {
        to: '/loans',
        label: 'Emprunts',
        icon: Landmark,
        permission: 'entries.view',
      },
      {
        to: '/bank-accounts',
        label: 'Comptes bancaires',
        icon: Landmark,
        permission: 'payments.view',
      },
      {
        to: '/treasury',
        label: 'Trésorerie',
        icon: Landmark,
        permission: 'reports.view',
      },
    ],
  },

  {
    to: '/expenses',
    label: 'Dépenses',
    icon: Receipt,
    permission: 'expenses.view',
  },
  {
    to: '/reports',
    label: 'Rapports',
    icon: BarChart3,
    permission: 'reports.view',
  },
  {
    to: '/settings',
    label: 'Paramètres comptables',
    icon: Settings,
    permission: 'journals.view',
  },
]

export function AppLayout() {
  const { can } = useAuth()

  const showAdmin = [
    'users.view',
    'roles.view',
    'settings.view',
    'audit.view',
    'sessions.view',
  ].some(can)

  return (
    <Shell
      tone="light"
      nav={nav}
      brand={
        <span className="flex items-center gap-2">
          <Logo className="h-8" />
          <span className="text-xs font-medium text-[color:var(--sb-muted)]">Comptabilité</span>
        </span>
      }
      brandCompact={<Logo variant="icon" className="h-8" />}
      footerLink={
        showAdmin ? (
          <Link
            to="/admin"
            title="Espace administration"
            className="flex items-center gap-2 text-xs font-medium text-[color:var(--sb-fg)] hover:underline group-data-[compact=true]/sb:justify-center"
          >
            <ShieldCheck className="size-4" aria-hidden="true" />
            <span className="group-data-[compact=true]/sb:sr-only">Espace administration</span>
          </Link>
        ) : undefined
      }
    />
  )
}
