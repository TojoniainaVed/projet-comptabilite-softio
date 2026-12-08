/** Types partagés correspondant aux API Resources Laravel (/api/v1). Les montants sont des chaînes décimales. */

export interface PaginationMeta {
  current_page: number
  last_page: number
  per_page: number
  total: number
}

export interface Paginated<T> {
  data: T[]
  meta: PaginationMeta
}

export interface Role {
  id: number
  slug: string
  name: string
  scope: 'platform' | 'company'
  description?: string | null
  users_count?: number
  permissions?: string[]
}

export interface CompanySummary {
  id: number
  name: string
  currency: string
  locale: string
}

export interface User {
  id: number
  name: string
  email: string
  is_active: boolean
  last_login_at: string | null
  created_at?: string
  company: CompanySummary | null
  role: Pick<Role, 'id' | 'slug' | 'name' | 'scope'>
}

export type ThemeMode = 'light' | 'dark' | 'system'
export type AccentColor = 'teal' | 'blue' | 'violet' | 'orange' | 'rose' | 'slate'
export type SidebarStyle = 'green' | 'accent' | 'dark' | 'light'

export type StatusKey = 'draft' | 'validated' | 'paid' | 'cancelled' | 'reversed'
export type StatusColorName =
  | 'black'
  | 'gray'
  | 'green'
  | 'teal'
  | 'blue'
  | 'violet'
  | 'rose'
  | 'red'
  | 'orange'
export type StatusColors = Record<StatusKey, StatusColorName>

/** Préférences d'interface d'un utilisateur (enregistrées dans son compte). */
export interface UserPreferences {
  theme: ThemeMode
  accent: AccentColor
  sidebar: SidebarStyle
  density: 'comfortable' | 'compact'
  font_size: 'small' | 'normal' | 'large'
  sidebar_collapsed: boolean
  status_colors: StatusColors
}

export interface AuthUser extends User {
  permissions: string[]
  preferences?: UserPreferences
  /** Compte venu de Softio (projet principal) : la déconnexion ramène vers Softio. */
  from_softio?: boolean
}

export interface InvoiceTemplate {
  accent_color: string
  font: 'arial' | 'georgia' | 'times' | 'verdana' | 'trebuchet' | 'courier'
  font_size: 'small' | 'normal' | 'large'
  header_style: 'line' | 'band' | 'plain'
  logo_position: 'left' | 'center' | 'right'
  page_border: 'none' | 'thin' | 'thick' | 'double'
  border_color: 'accent' | 'gray' | 'black'
  corner: 'square' | 'rounded'
  table_style: 'lines' | 'grid' | 'striped' | 'minimal'
  show_logo: boolean
  show_barcode: boolean
  show_notes: boolean
  show_payment_term: boolean
  show_payment_status: boolean
  title_customer: string
  title_supplier: string
  footer_text: string
}

export interface Company {
  id: number
  name: string
  legal_name: string | null
  tax_id: string | null
  email: string | null
  phone: string | null
  address: string | null
  currency: string
  locale: string
  status: 'active' | 'suspended'
  invoice_template?: InvoiceTemplate
  users_count?: number
  created_at: string
}

export type AccountType = 'asset' | 'liability' | 'equity' | 'income' | 'expense'
export type AccountCategory =
  'receivable' | 'payable' | 'bank' | 'cash' | 'vat_collected' | 'vat_deductible'

export interface Account {
  id: number
  parent_id: number | null
  code: string
  name: string
  type: AccountType
  category: AccountCategory | null
  is_group: boolean
  is_active: boolean
  parent?: {
    id: number
    code: string
    name: string
  } | null
}

export type JournalType = 'sales' | 'purchases' | 'bank' | 'cash' | 'general'

export interface Journal {
  id: number
  code: string
  name: string
  type: JournalType
  next_number: number
  is_active: boolean
}

export interface Tax {
  id: number
  name: string
  rate: string
  scope: 'sales' | 'purchases'
  is_active: boolean
}

export interface PaymentTerm {
  id: number
  name: string
  days: number
  end_of_month: boolean
  is_active: boolean
}

export interface AccountingDefaults {
  receivable_account_id: number | null
  payable_account_id: number | null
  vat_collected_account_id: number | null
  vat_deductible_account_id: number | null
  bank_account_id: number | null
  cash_account_id: number | null
}

export interface FiscalYear {
  id: number
  name: string
  starts_on: string
  ends_on: string
  status: 'open' | 'closed'
}

export interface Partner {
  id: number
  type: 'customer' | 'supplier'
  name: string
  email: string | null
  phone: string | null
  tax_id: string | null
  address: string | null
  is_active: boolean
}

export type EntryStatus = 'draft' | 'posted' | 'reversed'

export interface EntryLine {
  id: number
  account_id: number
  account: { id: number; code: string; name: string } | null
  label: string | null
  debit: string
  credit: string
}

export interface JournalEntry {
  id: number
  reference: string | null
  journal?: { id: number; code: string; name: string }
  entry_date: string
  description: string
  status: EntryStatus
  source_type: string | null
  source_id: number | null
  reversal_of_id: number | null
  reversed_at: string | null
  posted_at: string | null
  lines?: EntryLine[]
}

export type InvoiceType = 'customer' | 'supplier'
export type InvoiceStatus = 'draft' | 'posted' | 'paid' | 'cancelled'

export interface Product {
  id: number
  name: string
  kind: 'goods' | 'service'
  unit_price: string
  tax_rate: string
  income_account_id: number | null
  expense_account_id: number | null
  income_account?: { id: number; code: string; name: string } | null
  expense_account?: { id: number; code: string; name: string } | null
  is_active: boolean
}

export interface InvoiceLine {
  id: number
  account_id: number
  product_id: number | null
  account: { id: number; code: string; name: string } | null
  description: string
  quantity: string
  unit_price: string
  tax_rate: string
  net_amount: string
  tax_amount: string
}

export interface Invoice {
  id: number
  type: InvoiceType
  number: string | null
  supplier_reference: string | null
 partner?: {
  id: number
  name: string
  email?: string | null
  phone?: string | null
  tax_id?: string | null
  address?: string | null
}
  partner_id: number
  payment_term_id: number | null
  // payment_term_id: number | null
  invoice_date: string
  due_date: string
  status: InvoiceStatus
  currency: string
  subtotal: string
  tax_total: string
  total: string
  amount_paid: string
  amount_due: string
  notes: string | null
  journal_entry_id: number | null
  posted_at: string | null
  document?: { name: string | null; mime: string | null; size: number | null } | null
  lines?: InvoiceLine[]
}

export type PaymentMethod = 'bank_transfer' | 'cash' | 'check' | 'card'

interface AccountRef {
  id: number
  code: string
  name: string
}

export interface FixedAsset {
  id: number
  name: string
  in_service_date: string
  cost: string
  residual_value: string
  duration_years: number
  asset_account: AccountRef | null
  depreciation_account: AccountRef | null
  expense_account: AccountRef | null
  asset_account_id: number
  depreciation_account_id: number
  expense_account_id: number
  is_active: boolean
  locked: boolean
  plan: { year: number; months: number; amount: string; cumulative: string; net: string; posted: boolean }[]
}

export interface Loan {
  id: number
  lender_name: string
  principal: string
  annual_rate: string
  term_months: number
  start_date: string
  repayment_type: 'annuity' | 'constant_principal'
  bank_account: { id: number; bank_name: string; account_number_masked: string } | null
  bank_account_id: number
  loan_account: AccountRef | null
  interest_account: AccountRef | null
  loan_account_id: number
  interest_account_id: number
  is_active: boolean
  locked: boolean
  disbursement_posted: boolean
  plan: { no: number; date: string; payment: string; principal: string; interest: string; balance: string; posted: boolean }[]
}

export interface BankAccount {
  id: number
  bank_name: string
  holder_name: string | null
  account_number_masked: string
  account?: { id: number; code: string; name: string }
  balance: string | null
  is_active: boolean
}

export interface Payment {
  id: number
  bank_account?: { id: number; bank_name: string; account_number_masked: string } | null
  card_last4?: string | null
  payer_account_last4?: string | null
  invoice?: { id: number; number: string | null; type: InvoiceType }
  invoice_id: number
  treasury_account?: { id: number; code: string; name: string }
  amount: string
  paid_on: string
  method: PaymentMethod
  reference: string | null
  journal_entry_id: number | null
  created_at: string
}

export interface Expense {
  id: number
  expense_date: string
  description: string
  amount: string
  status: 'draft' | 'posted'
  reference: string | null
  account_id: number
  account?: { id: number; code: string; name: string }
  paid_from_account_id: number
  paid_from_account?: { id: number; code: string; name: string }
  partner_id: number | null
  partner?: { id: number; name: string } | null
  journal_entry_id: number | null
}

export interface AuditLog {
  id: number
  action: string
  user?: { id: number; name: string } | null
  company_id: number | null
  subject_type: string | null
  subject_id: number | null
  metadata: Record<string, unknown> | null
  ip_address: string | null
  created_at: string
}

export interface PlatformSettings {
  platform_name: string
  brand_color: string
  default_locale: 'fr' | 'en'
  default_currency: string
  password_min_length: number
  features: { expenses: boolean }
}

/** Sous-ensemble public de la plateforme (écrans avant connexion). */
export interface PublicPlatform {
  platform_name: string
  brand_color?: string
  default_locale?: 'fr' | 'en'
  password_min_length?: number
  registration_enabled?: boolean
  terms_url?: string | null
}

/** Sous-ensemble public de la plateforme (écrans avant connexion). */
export interface PublicPlatform {
  platform_name: string
  brand_color?: string
  default_locale?: 'fr' | 'en'
  password_min_length?: number
  registration_enabled?: boolean
  terms_url?: string | null
}

export interface AccountingDashboard {
  treasury_total: string
  receivable_outstanding: string
  payable_outstanding: string

  revenue_this_month: string
  expenses_this_month: string
  net_result_this_month: string

  draft_entries: number
  overdue_customer_invoices: number
  overdue_supplier_invoices: number

  monthly: {
    month: string
    revenue: string
    expenses: string
  }[]

  recent_entries: {
    id: number
    reference: string | null
    journal: string | null
    entry_date: string
    description: string
    status: EntryStatus
  }[]
}

export interface AdminDashboard {
  scope: 'platform' | 'company'
  users_total: number
  users_active: number
  companies_total: number | null
  active_sessions: number
  recent_logins: { id: number; name: string; email: string; last_login_at: string }[]
  recent_activity: { id: number; action: string; user: string | null; created_at: string }[]
  logins_by_day: { date: string; count: number }[]
  alerts: { level: 'info' | 'warning'; message: string }[]
}

export interface SessionInfo {
  id: number
  device: string
  user: { id: number; name: string; email: string }
  last_used_at: string | null
  created_at: string
  expires_at: string | null
  is_current: boolean
}

export interface PermissionGroup {
  resource: string
  actions: string[]
}

export interface TrialBalanceReport {
  rows: {
    account_id: number
    code: string
    name: string
    type: AccountType
    debit: string
    credit: string
    balance_debit: string
    balance_credit: string
  }[]
  totals: { debit: string; credit: string; balanced: 'true' | 'false' }
}

export interface ReportLine {
  account_id: number
  code: string
  name: string
  amount: string
}

export interface IncomeStatementReport {
  income: ReportLine[]
  expenses: ReportLine[]
  total_income: string
  total_expenses: string
  net_result: string
}

export interface BalanceSheetReport {
  as_of: string
  assets: ReportLine[]
  liabilities: ReportLine[]
  equity: ReportLine[]
  unclosed_result: string
  total_assets: string
  total_liabilities: string
  total_equity: string
  total_liabilities_and_equity: string
  balanced: boolean
}

export interface GeneralLedgerReport {
  account: { id: number; code: string; name: string; type: AccountType }
  opening_balance: string
  lines: {
    entry_id: number
    date: string
    reference: string | null
    label: string | null
    debit: string
    credit: string
    balance: string
  }[]
  totals: { debit: string; credit: string; closing_balance: string }
}

export interface TreasuryReport {
  accounts: { account_id: number; code: string; name: string; category: string; balance: string }[]
  total: string
}
