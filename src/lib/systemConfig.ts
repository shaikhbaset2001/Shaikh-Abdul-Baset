import type { CoreNavId, CurrencyConfig, LayoutPreferences } from '../types/lifeos';

export const DEFAULT_CURRENCIES: CurrencyConfig[] = [
  { code: 'BDT', symbol: '৳', rateToBdt: 1 },
  { code: 'USD', symbol: '$', rateToBdt: 120 },
];

export const DEFAULT_FINANCE_CATEGORIES = [
  'Salary',
  'Business Sales',
  'Freelance',
  'Investments',
  'Rent',
  'Utilities',
  'Marketing & Ads',
  'Operations',
  'Groceries',
  'Travel',
  'Software',
  'Education',
  'General',
];

export const DEFAULT_ACCOUNT_TYPES = [
  'bank',
  'mobile_banking',
  'cash',
  'business_wallet',
  'investment',
];

export const DEFAULT_DISCIPLINE_PRIORITIES = ['high', 'medium', 'low'];

export const DEFAULT_CORE_NAV_ORDER: CoreNavId[] = [
  'overview',
  'planner',
  'discipline',
  'finance',
  'media',
  'google_hub',
  'public_hub',
  'settings',
];

export const DEFAULT_OVERVIEW_SECTION_ORDER: Array<'kpis' | 'today_split' | 'workspaces'> = [
  'kpis',
  'today_split',
  'workspaces',
];

function safeParseJson<T>(raw: string | undefined, fallback: T): T {
  if (!raw || !raw.trim()) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function getCurrencies(config: Record<string, string>): CurrencyConfig[] {
  const usdRate = Number(config.usd_to_bdt_rate) || 120;
  const parsed = safeParseJson<CurrencyConfig[]>(config.currencies_json, []);
  if (!Array.isArray(parsed) || parsed.length === 0) {
    return [
      { code: 'BDT', symbol: '৳', rateToBdt: 1 },
      { code: 'USD', symbol: '$', rateToBdt: usdRate },
    ];
  }
  const normalized = parsed
    .filter((c) => c && typeof c.code === 'string' && c.code.trim())
    .map((c) => ({
      code: c.code.trim().toUpperCase(),
      symbol: (c.symbol || c.code).trim(),
      rateToBdt:
        c.code.trim().toUpperCase() === 'USD' && !c.rateToBdt
          ? usdRate
          : Number(c.rateToBdt) || 1,
    }));
  if (!normalized.some((c) => c.code === 'BDT')) {
    normalized.unshift({ code: 'BDT', symbol: '৳', rateToBdt: 1 });
  }
  return normalized;
}

export function convertCurrency(
  amount: number,
  fromCode: string,
  toCode: string,
  currencies: CurrencyConfig[],
): number {
  const from = (fromCode || 'BDT').toUpperCase();
  const to = (toCode || 'BDT').toUpperCase();
  if (from === to) return amount;
  const fromRate = currencies.find((c) => c.code === from)?.rateToBdt || 1;
  const toRate = currencies.find((c) => c.code === to)?.rateToBdt || 1;
  const inBdt = amount * fromRate;
  return toRate > 0 ? inBdt / toRate : inBdt;
}

export function formatMoneyValue(
  amount: number,
  code: string,
  currencies: CurrencyConfig[],
): string {
  const upper = (code || 'BDT').toUpperCase();
  const sym = currencies.find((c) => c.code === upper)?.symbol || `${upper} `;
  const decimals = upper === 'BDT' ? 0 : 2;
  return `${sym}${amount.toLocaleString(undefined, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })}`;
}

export function getStringListConfig(
  config: Record<string, string>,
  key: string,
  fallback: string[],
): string[] {
  const parsed = safeParseJson<string[]>(config[key], []);
  if (!Array.isArray(parsed) || parsed.length === 0) return fallback;
  const clean = parsed.map((s) => String(s).trim()).filter(Boolean);
  return clean.length > 0 ? clean : fallback;
}

export function getLayoutPreferences(config: Record<string, string>): LayoutPreferences {
  const parsed = safeParseJson<Partial<LayoutPreferences>>(config.layout_preferences_json, {});
  const validCore = new Set<CoreNavId>(DEFAULT_CORE_NAV_ORDER);
  const rawNav = Array.isArray(parsed.coreNavOrder)
    ? parsed.coreNavOrder.filter((id): id is CoreNavId => validCore.has(id))
    : [];
  const coreNavOrder: CoreNavId[] = [...rawNav];
  for (const id of DEFAULT_CORE_NAV_ORDER) {
    if (!coreNavOrder.includes(id)) coreNavOrder.push(id);
  }

  const validSections = new Set<'kpis' | 'today_split' | 'workspaces'>(
    DEFAULT_OVERVIEW_SECTION_ORDER,
  );
  const rawOverview = Array.isArray(parsed.overviewSectionOrder)
    ? parsed.overviewSectionOrder.filter((id): id is 'kpis' | 'today_split' | 'workspaces' =>
        validSections.has(id),
      )
    : [];
  const overviewSectionOrder: Array<'kpis' | 'today_split' | 'workspaces'> = [...rawOverview];
  for (const sec of DEFAULT_OVERVIEW_SECTION_ORDER) {
    if (!overviewSectionOrder.includes(sec)) overviewSectionOrder.push(sec);
  }

  return { coreNavOrder, overviewSectionOrder };
}

export function getInactivityTimeoutMinutes(config: Record<string, string>): number {
  const n = Number(config.inactivity_timeout_mins);
  if (!Number.isFinite(n) || n < 1) return 15;
  return Math.min(240, Math.round(n));
}
