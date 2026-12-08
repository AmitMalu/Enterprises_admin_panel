import { axiosInstance } from "../../../Config/Api/AxiosInstance";

/** Payment Vendor Routing API (backend: /api/payment-routing). */
const BASE = "api/payment-routing";

export type AccountType = "WL" | "SD" | "PT" | "DT" | "RT";

export const ACCOUNT_TYPES: { value: AccountType; label: string }[] = [
  { value: "RT", label: "Retailers" },
  { value: "DT", label: "Distributors" },
  { value: "PT", label: "Partners" },
  { value: "SD", label: "Super Distributors" },
  { value: "WL", label: "White Labels" },
];

export const typeLabel = (t: string) =>
  ({ RT: "Retailer", DT: "Distributor", PT: "Partner", SD: "Super Distributor", WL: "White Label" } as Record<string, string>)[t] ?? t;

export type SubProductOption = {
  id: string;
  title: string;
  code: string;
  productId: number | null;
  productName: string;
  active: boolean;
};

export type VendorOption = { id: string; name: string; code: string; active: boolean; linked: boolean };

export type ProductVendor = {
  id: number;
  subProductId: string;
  subProductTitle: string;
  vendorId: string;
  vendorName: string;
  vendorActive: boolean;
  enabled: boolean;
  usedInRoutings: number;
};

export type RoutingVendor = {
  vendorId: string;
  vendorName?: string;
  priority?: number;
  enabled: boolean;
  vendorActive?: boolean;
  minAmount: number | null;
  maxAmount: number | null;
  dailyTransactionLimit: number | null;
  dailyAmountLimit: number | null;
  monthlyTransactionLimit: number | null;
  monthlyAmountLimit: number | null;
  yearlyTransactionLimit: number | null;
  yearlyAmountLimit: number | null;
};

export type Routing = {
  id: number;
  subProductId: string;
  subProductTitle: string;
  productName: string;
  name: string;
  status: boolean;
  retryCount: number;
  retryWaitSeconds: number;
  vendors: RoutingVendor[];
  assignedCount: number;
  updatedAt: string | null;
  updatedBy: string | null;
};

export type RoutingRequest = {
  subProductId: string;
  name: string;
  status: boolean;
  retryCount: number;
  retryWaitSeconds: number;
  vendors: RoutingVendor[];
};

export type AccountRef = { type: string; id: string };
export type AccountOption = AccountRef & {
  name: string;
  status: string;
  routingId: number | null;
  routingName: string | null;
};
export type Assignment = AccountRef & { name: string; assignedAt: string | null };

export type SimulationResult = {
  accountName: string;
  routingId: number | null;
  routingName: string | null;
  vendors: { vendorId: string; vendorName: string; priority: number; eligible: boolean; reason: string }[];
  chosenVendor: string | null;
  usesDefault: boolean;
  defaultVendor: string | null;
  message: string;
};

export type SwitchStatus = {
  mode: "OFF" | "PILOT" | "ON";
  updatedBy: string | null;
  updatedAt: string | null;
  pilotAccounts?: Assignment[];
  accounts?: Assignment[];
};

export type PageResult<T> = { rows: T[]; total: number; page: number; size: number };

export type AttemptRow = {
  id: number;
  at: string;
  transactionRef: string;
  subProductId: string;
  accountType: string;
  accountId: string;
  amount: number | null;
  attemptNo: number | null;
  vendorName: string;
  status: string;
  usedDefault: boolean;
  message: string;
};

export type AuditRow = {
  id: number;
  routingId: number | null;
  subProductId: string | null;
  action: string;
  actor: string;
  details: string;
  at: string;
};

export type CoverageRow = {
  subProductId: string;
  subProductTitle: string;
  productName: string;
  active: boolean;
  defaultVendors: string[];
  routings: number;
  counts: { type: string; total: number; withRouting: number }[];
};

export type SeedResult = {
  dryRun: boolean;
  lines: string[];
  linksCreated: number;
  routingsCreated: number;
  accountsAssigned: number;
};

const data = <T,>(p: Promise<{ data: { data: T } }>) => p.then((r) => r.data.data);

/** Who is making the change, for the History tab (same source as editedBy on the other admin screens). */
const who = () => {
  try {
    const info = JSON.parse(localStorage.getItem("userInfo") || "{}");
    return localStorage.getItem("username") || info?.hierarchyId || "";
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

export const routingApi = {
  subProducts: () => data<SubProductOption[]>(axiosInstance.get(`${BASE}/sub-products`)),
  vendors: (subProductId: string) =>
    data<VendorOption[]>(axiosInstance.get(`${BASE}/vendors`, { params: { subProductId } })),

  productVendors: (subProductId?: string) =>
    data<ProductVendor[]>(axiosInstance.get(`${BASE}/product-vendors`, { params: { subProductId: subProductId || undefined } })),
  saveProductVendor: (body: { subProductId: string; vendorId: string; enabled: boolean }) =>
    data<ProductVendor>(axiosInstance.post(`${BASE}/product-vendors`, body)),
  removeProductVendor: (id: number) => data<void>(axiosInstance.delete(`${BASE}/product-vendors/${id}`)),

  list: (subProductId?: string) =>
    data<Routing[]>(axiosInstance.get(BASE, { params: { subProductId: subProductId || undefined } })),
  create: (body: RoutingRequest) => data<Routing>(axiosInstance.post(BASE, body)),
  update: (id: number, body: RoutingRequest) => data<Routing>(axiosInstance.put(`${BASE}/${id}`, body)),
  setStatus: (id: number, value: boolean) =>
    data<Routing>(axiosInstance.patch(`${BASE}/${id}/status`, null, { params: { value } })),
  remove: (id: number) => data<void>(axiosInstance.delete(`${BASE}/${id}`)),

  assignments: (id: number) => data<Assignment[]>(axiosInstance.get(`${BASE}/${id}/assignments`)),
  assign: (id: number, accounts: AccountRef[]) =>
    data<Record<string, number>>(axiosInstance.post(`${BASE}/${id}/assignments`, { accounts })),
  unassign: (id: number, accounts: AccountRef[]) =>
    data<Record<string, number>>(axiosInstance.post(`${BASE}/${id}/assignments/remove`, { accounts })),
  accounts: (subProductId: string, type: string) =>
    data<AccountOption[]>(axiosInstance.get(`${BASE}/accounts`, { params: { subProductId, type } })),

  accountList: (type: string) =>
    data<{ type: string; id: string; name: string; status: string }[]>(axiosInstance.get(`${BASE}/account-list`, { params: { type } })),

  simulate: (params: { subProductId: string; type: string; accountId: string; amount?: number | null }) =>
    data<SimulationResult>(axiosInstance.get(`${BASE}/simulate`, { params })),

  coverage: () => data<CoverageRow[]>(axiosInstance.get(`${BASE}/coverage`)),
  unassigned: (subProductId: string, type: string) =>
    data<AccountOption[]>(axiosInstance.get(`${BASE}/unassigned`, { params: { subProductId, type } })),
  seedDefaults: (dryRun: boolean, subProductIds: string[], accountTypes: string[]) =>
    data<SeedResult>(axiosInstance.post(`${BASE}/seed-defaults`, { subProductIds, accountTypes }, { params: { dryRun } })),

  engine: () => data<SwitchStatus>(axiosInstance.get(`${BASE}/engine`)),
  saveEngine: (mode: string, pilotAccounts: AccountRef[]) =>
    data<SwitchStatus>(axiosInstance.post(`${BASE}/engine`, { mode, pilotAccounts })),
  attempts: (page: number, size = 20) =>
    data<PageResult<AttemptRow>>(axiosInstance.get(`${BASE}/engine/attempts`, { params: { page, size } })),

  menuRules: () => data<SwitchStatus>(axiosInstance.get(`${BASE}/menu-rules`)),
  saveMenuRules: (mode: string, accounts: AccountRef[]) =>
    data<SwitchStatus>(axiosInstance.post(`${BASE}/menu-rules`, { mode, accounts })),

  audit: (page: number, size = 20, routingId?: number) =>
    data<PageResult<AuditRow>>(axiosInstance.get(`${BASE}/audit`, { params: { page, size, routingId } })),
};

/** The server's message for a failed call, or the fallback. */
export const errorMessage = (err: unknown, fallback: string) => {
  const e = err as { response?: { data?: { message?: string } }; message?: string };
  return e?.response?.data?.message || fallback;
};

export const formatDateTime = (v: string | null | undefined) =>
  v ? new Date(v).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" }) : "-";

export const money = (v: number | null | undefined) =>
  v === null || v === undefined ? "" : `₹${Number(v).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
