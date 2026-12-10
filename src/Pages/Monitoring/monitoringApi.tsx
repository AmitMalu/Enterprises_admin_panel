import { axiosInstance } from "../../Config/Api/AxiosInstance";

/** Transaction Monitoring API (backend: /api/monitoring). */
const BASE = "api/monitoring";

/** Fired when an alert is acted on, so the header bell refreshes at once. */
export const ALERTS_CHANGED_EVENT = "monitoring:alerts-changed";
export const notifyAlertsChanged = () => window.dispatchEvent(new Event(ALERTS_CHANGED_EVENT));

export type Severity = "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
export type AlertStatus = "OPEN" | "ACKNOWLEDGED" | "RESOLVED" | "FALSE_POSITIVE" | "AUTO_RESOLVED";

export type Alert = {
  id: number;
  ruleId: number | null;
  ruleName: string;
  ruleType: string | null;
  severity: Severity;
  status: AlertStatus;
  accountType: string | null;
  accountId: string | null;
  accountName: string | null;
  subProductId: string | null;
  subProductTitle: string | null;
  transactionRef: string | null;
  amount: number | null;
  message: string;
  acknowledgedBy: string | null;
  acknowledgedAt: string | null;
  resolvedBy: string | null;
  resolvedAt: string | null;
  resolutionNotes: string | null;
  createdAt: string;
};

export type PageResult<T> = { rows: T[]; total: number; page: number; size: number };

export type Dashboard = {
  enabled: boolean;
  openTotal: number;
  openBySeverity: Record<Severity, number>;
  activeRules: number;
  last24hTotal: number;
  last24hFailed: number;
  last24hPending: number;
  last24hAmount: number;
  last24hByProduct: { subProductId: string | null; title: string; total: number; success: number; failed: number; pending: number; amount: number }[];
  topAccounts: { accountType: string; accountId: string; accountName: string | null; openAlerts: number }[];
  recentAlerts: Alert[];
  scanner: { sourceTable: string; lastId: number; lastRunAt: string | null; lastError: string | null; rowsAdded: number }[];
  lastSweepAt: string | null;
};

export type Rule = {
  id: number;
  name: string;
  description: string | null;
  ruleType: string;
  severity: Severity;
  active: boolean;
  subProducts: string[];
  accountTypes: string[];
  minAmount: number | null;
  maxAmount: number | null;
  windowMinutes: number | null;
  maxCount: number | null;
  stuckMinutes: number | null;
  summary: string;
  updatedAt: string | null;
  updatedBy: string | null;
};

export type RuleRequest = Omit<Rule, "id" | "summary" | "updatedAt" | "updatedBy">;

export type RuleTypeInfo = { type: string; label: string; help: string; fields: string[] };
export type Option = { value: string; label: string };
export type Meta = { ruleTypes: RuleTypeInfo[]; severities: Severity[]; subProducts: Option[]; accountTypes: Option[]; enabled: boolean };

export type AlertFilters = {
  status?: string | null;
  severity?: string | null;
  ruleId?: number | null;
  accountType?: string | null;
  accountId?: string | null;
  subProductId?: string | null;
  from?: string | null;
  to?: string | null;
};

const data = <T,>(p: Promise<{ data: { data: T } }>) => p.then((r) => r.data.data);

/** Who is acting, for "acknowledged by" / "closed by" (same source as the other admin screens). */
const who = () => {
  try {
    const info = JSON.parse(localStorage.getItem("userInfo") || "{}");
    return localStorage.getItem("username") || info?.name || info?.hierarchyId || "";
  } catch {
    return localStorage.getItem("username") || "";
  }
};

axiosInstance.interceptors.request.use((config) => {
  if (typeof config.url === "string" && config.url.startsWith(BASE)) {
    const name = who();
    if (name) config.headers.set("X-Admin-User", name);
  }
  return config;
});

const clean = (f: AlertFilters) =>
  Object.fromEntries(Object.entries(f).filter(([, v]) => v !== null && v !== undefined && v !== "")) as Record<string, unknown>;

export const monitoringApi = {
  dashboard: () => data<Dashboard>(axiosInstance.get(`${BASE}/dashboard`)),
  openCount: () => data<{ open: number }>(axiosInstance.get(`${BASE}/open-count`)),

  alerts: (filters: AlertFilters, page: number, size = 20) =>
    data<PageResult<Alert>>(axiosInstance.get(`${BASE}/alerts`, { params: { ...clean(filters), page, size } })),
  acknowledge: (id: number) => data<Alert>(axiosInstance.post(`${BASE}/alerts/${id}/acknowledge`)),
  resolve: (id: number, notes: string) => data<Alert>(axiosInstance.post(`${BASE}/alerts/${id}/resolve`, { notes })),
  falsePositive: (id: number, notes: string) =>
    data<Alert>(axiosInstance.post(`${BASE}/alerts/${id}/false-positive`, { notes })),
  exportCsv: (filters: AlertFilters) =>
    axiosInstance.get(`${BASE}/alerts/export`, { params: clean(filters), responseType: "blob" }).then((r) => r.data as Blob),

  meta: () => data<Meta>(axiosInstance.get(`${BASE}/meta`)),
  rules: () => data<Rule[]>(axiosInstance.get(`${BASE}/rules`)),
  createRule: (body: RuleRequest) => data<Rule>(axiosInstance.post(`${BASE}/rules`, body)),
  updateRule: (id: number, body: RuleRequest) => data<Rule>(axiosInstance.put(`${BASE}/rules/${id}`, body)),
  setRuleActive: (id: number, value: boolean) =>
    data<Rule>(axiosInstance.patch(`${BASE}/rules/${id}/active`, null, { params: { value } })),
  deleteRule: (id: number) => data<void>(axiosInstance.delete(`${BASE}/rules/${id}`)),
};

export const errorMessage = (err: unknown, fallback: string) => {
  const e = err as { response?: { data?: { message?: string } } };
  return e?.response?.data?.message || fallback;
};

export const formatDateTime = (v: string | null | undefined) =>
  v ? new Date(v).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" }) : "-";

export const money = (v: number | null | undefined) =>
  v === null || v === undefined ? "-" : `₹${Number(v).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

export const typeLabel = (t: string | null | undefined) =>
  (({ RT: "Retailer", DT: "Distributor", PT: "Partner", SD: "Super Distributor", WL: "White Label" } as Record<string, string>)[t ?? ""] ?? t ?? "-");

export const SEVERITY_STYLE: Record<Severity, string> = {
  CRITICAL: "bg-rose-600 text-white ring-rose-600",
  HIGH: "bg-rose-50 text-rose-700 ring-rose-200",
  MEDIUM: "bg-amber-50 text-amber-700 ring-amber-200",
  LOW: "bg-sky-50 text-sky-700 ring-sky-200",
};

export const STATUS_STYLE: Record<AlertStatus, string> = {
  OPEN: "bg-rose-50 text-rose-700 ring-rose-200",
  ACKNOWLEDGED: "bg-amber-50 text-amber-700 ring-amber-200",
  RESOLVED: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  FALSE_POSITIVE: "bg-slate-100 text-slate-600 ring-slate-200",
  AUTO_RESOLVED: "bg-teal-50 text-teal-700 ring-teal-200",
};

export const statusLabel = (s: string) =>
  ({ OPEN: "Open", ACKNOWLEDGED: "Acknowledged", RESOLVED: "Resolved", FALSE_POSITIVE: "False positive", AUTO_RESOLVED: "Auto-resolved" } as Record<string, string>)[s] ?? s;

export const Pill = ({ text, className }: { text: string; className: string }) => (
  <span className={`inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ${className}`}>{text}</span>
);
