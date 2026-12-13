export type LangMode = 'bn' | 'en';
export type ThemeMode = 'light' | 'dark';

export type CoreNavId =
  | 'overview'
  | 'discipline'
  | 'finance'
  | 'media'
  | 'public_hub'
  | 'settings';

export type ActiveNavId = CoreNavId | `ws:${string}`;

export interface SidebarGroup {
  id: string;
  slug: string;
  name_bn: string;
  name_en: string;
  sort_order: number | string;
  created_at?: string;
}

export interface Workspace {
  id: string;
  slug: string;
  name_bn: string;
  name_en: string;
  category: 'life' | 'business' | 'project' | string;
  sheet_tab: string;
  drive_folder_id: string;
  icon: string;
  status: 'active' | 'archived' | 'deleted' | string;
  sort_order: number | string;
  created_at: string;
}

export type FieldType = 'text' | 'textarea' | 'number' | 'date' | 'select' | 'url' | 'currency';

export interface SchemaField {
  id: string;
  workspace_id: string;
  field_key: string;
  label_bn: string;
  label_en: string;
  field_type: FieldType | string;
  options_json: string;
  required: boolean | string;
  sort_order: number | string;
  visible: boolean | string;
  created_at?: string;
}

export interface DynamicRecord {
  id: string;
  created_at?: string;
  updated_at?: string;
  [key: string]: unknown;
}

export interface Habit {
  id: string;
  title_bn: string;
  title_en: string;
  domain_id: string;
  frequency: 'daily' | 'weekly' | string;
  target_per_week: number | string;
  active: boolean | string;
  created_at?: string;
}

export interface HabitLog {
  id: string;
  habit_id: string;
  log_date: string;
  completed: boolean | string;
  note?: string;
  updated_at?: string;
}

export interface RoutineBlock {
  id: string;
  block_date: string;
  start_time: string;
  end_time: string;
  title: string;
  domain_id: string;
  priority: string;
  status: 'planned' | 'in_progress' | 'done' | string;
  notes?: string;
  created_at?: string;
}

export interface ReviewJournal {
  id: string;
  period_type: 'weekly' | 'monthly' | string;
  period_label: string;
  highlights: string;
  lessons: string;
  improvements: string;
  mood_score: number | string;
  created_at?: string;
  updated_at?: string;
}

export interface GoalMilestone {
  id: string;
  title: string;
  domain_id: string;
  target_date: string;
  progress_percent: number | string;
  status: 'active' | 'completed' | 'paused' | string;
  milestones_json: string;
  notes?: string;
  created_at?: string;
  updated_at?: string;
}

export interface FinanceAccount {
  id: string;
  name: string;
  account_type: string;
  workspace_id: string;
  currency: string;
  opening_balance: number | string;
  notes?: string;
  status: 'active' | 'archived' | string;
  created_at?: string;
}

export interface FinanceLedgerEntry {
  id: string;
  tx_date: string;
  tx_type: 'income' | 'expense' | 'transfer' | string;
  account_id: string;
  to_account_id?: string;
  workspace_id: string;
  category: string;
  amount: number | string;
  currency: string;
  exchange_rate: number | string;
  description: string;
  receipt_url?: string;
  created_at?: string;
}

export interface FinanceBudget {
  id: string;
  month_key: string;
  workspace_id: string;
  category: string;
  limit_amount: number | string;
  currency: string;
  notes?: string;
  created_at?: string;
}

export interface FinancePortfolioItem {
  id: string;
  asset_class: 'asset' | 'liability' | 'loan' | 'investment' | string;
  name: string;
  workspace_id: string;
  currency: string;
  principal_amount: number | string;
  current_value: number | string;
  interest_or_return_pct: number | string;
  due_date?: string;
  status: 'active' | 'settled' | string;
  notes?: string;
  updated_at?: string;
}

export interface MediaItem {
  id: string;
  file_name: string;
  mime_type: string;
  size_bytes: number | string;
  drive_file_id: string;
  drive_url: string;
  preview_url: string;
  workspace_id: string;
  tags: string;
  is_public?: boolean | string;
  uploaded_at: string;
}

export interface WritingItem {
  id: string;
  slug: string;
  title: string;
  subtitle: string;
  category: string;
  tags: string;
  content_md: string;
  cover_url: string;
  status: 'draft' | 'published' | string;
  published_at: string;
  updated_at?: string;
}

export interface SocialDraft {
  id: string;
  platform: 'Facebook' | 'Instagram' | 'Threads' | 'WhatsApp' | 'YouTube' | 'LinkedIn' | string;
  workspace_id: string;
  title: string;
  caption: string;
  media_url: string;
  scheduled_at: string;
  status: 'idea' | 'draft' | 'ready' | 'published' | string;
  external_post_id?: string;
  created_at?: string;
  updated_at?: string;
}

export interface PublicProjectItem {
  id: string;
  title: string;
  role_or_tag: string;
  description: string;
  url: string;
  status: 'active' | 'launched' | 'building' | 'archived' | string;
  sort_order: number | string;
  visible: boolean | string;
  created_at?: string;
  updated_at?: string;
}

export interface PublicExperienceItem {
  id: string;
  entry_type: 'experience' | 'education' | string;
  title: string;
  organization: string;
  location: string;
  start_date: string;
  end_date: string;
  summary: string;
  sort_order: number | string;
  visible: boolean | string;
  created_at?: string;
  updated_at?: string;
}

export interface SecurityAuditLog {
  id: string;
  timestamp: string;
  event_type: string;
  actor: string;
  ip_address: string;
  target: string;
  status: string;
  details: string;
}

export interface CurrencyConfig {
  code: string;
  symbol: string;
  rateToBdt: number;
}

export interface LayoutPreferences {
  coreNavOrder: CoreNavId[];
  overviewSectionOrder: Array<'kpis' | 'today_split' | 'workspaces'>;
}

export interface StorageAuditFolder {
  folderId: string;
  folderName: string;
  parentGroup: string;
  url: string;
  fileCount: number;
  matchedWorkspaceId: string;
  matchedWorkspaceName: string;
  workspaceStatus: string;
  status: 'linked' | 'archived_ws' | 'name_mismatch' | 'orphan' | string;
}

export interface StorageAuditExtraTab {
  tabName: string;
  rowCount: number;
}

export interface LifeOSBundle {
  config: Record<string, string>;
  sidebarGroups?: SidebarGroup[];
  workspaces: Workspace[];
  schemas: SchemaField[];
  domainRecords: Record<string, DynamicRecord[]>;
  habits: Habit[];
  habitLogs: HabitLog[];
  routineBlocks: RoutineBlock[];
  reviews: ReviewJournal[];
  goals: GoalMilestone[];
  accounts: FinanceAccount[];
  ledger: FinanceLedgerEntry[];
  budgets: FinanceBudget[];
  portfolio: FinancePortfolioItem[];
  media: MediaItem[];
  publicProfile: Record<string, string>;
  publicProjects: PublicProjectItem[];
  publicExperience: PublicExperienceItem[];
  writings: WritingItem[];
  socialDrafts: SocialDraft[];
  auditLogs?: SecurityAuditLog[];
}

export interface AuthStatusResponse {
  ok: boolean;
  authenticated: boolean;
  envPasswordConfigured: boolean;
  gasConfigured?: boolean;
  missingEnv?: string[];
  hasPin?: boolean;
  stepUpUnlocked?: boolean;
}
