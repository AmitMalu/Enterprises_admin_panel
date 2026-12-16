import { axiosInstance } from "../../Config/Api/AxiosInstance";

/** Employee Management API (backend: /api/employees, /api/departments, /api/shifts). */
const EMPLOYEES = "api/employees";
const DEPARTMENTS = "api/departments";
const SHIFTS = "api/shifts";

export type EmployeeStatus = "ACTIVE" | "INACTIVE" | "SUSPENDED";
export type DepartmentScope = "EMPLOYEE" | "CHARGEBACK" | "INVOICE";

export type Employee = {
  id: number;
  adminUserId: string;
  employeeCode: string;
  name: string;
  email: string;
  mobileNumber: string;
  departmentId: number;
  departmentCode: string;
  departmentName: string;
  designation: string | null;
  joiningDate: string;
  exitDate: string | null;
  shiftId: number;
  shiftName: string;
  shiftLabel: string;
  weeklyOff: string[];
  status: EmployeeStatus;
  parentAccount: string;
  /** What the employee can open now: (department preset - removed) + extra. */
  permissions: string;
  presetPermissions: string;
  extraPermissions: string;
  removedPermissions: string;
  mustChangePassword: boolean | null;
  createdOn: string | null;
  createdBy: string | null;
  lastEditedOn: string | null;
  editedBy: string | null;
};

export type EmployeeAction = {
  employee: Employee;
  emailRequested: boolean;
  smsRequested: boolean;
  smsNote: string | null;
  warnings: string[];
};

export type DepartmentCount = { departmentId: number; code: string; name: string; description: string | null; count: number };
export type EmployeeSummary = { total: number; active: number; inactive: number; suspended: number; departments: DepartmentCount[] };
export type AdminOption = { id: string; name: string };

export type Department = {
  id: number;
  code: string;
  name: string;
  description: string | null;
  defaultPermissions: string;
  scopes: DepartmentScope[];
  active: boolean;
  employeeCount: number;
};

export type Shift = {
  id: number;
  code: string;
  name: string;
  startTime: string | null;
  endTime: string | null;
  alwaysOpen: boolean;
  active: boolean;
  label: string;
};

export type ShiftOverride = {
  id: number;
  date: string;
  allowedFrom: string | null;
  allowedTo: string | null;
  reason: string | null;
  grantedBy: string | null;
  createdOn: string | null;
};

export type PageData<T> = { content: T[]; totalElements: number; totalPages: number; number: number; size: number };

export type CreateEmployeeBody = {
  name: string;
  email: string;
  mobileNumber: string;
  departmentId: number | null;
  joiningDate: string | null;
  shiftId: number | null;
  designation: string | null;
  weeklyOff: string[];
  extraPermissions: string[];
  removedPermissions: string[];
  parentAccount: string | null;
};

export type UpdateEmployeeBody = Partial<
  Pick<CreateEmployeeBody, "name" | "email" | "departmentId" | "shiftId" | "designation" | "joiningDate" | "weeklyOff">
>;

export type DepartmentBody = {
  code?: string;
  name: string;
  description: string | null;
  defaultPermissions: string;
  scopes: DepartmentScope[];
  active: boolean;
  applyToEmployees?: boolean;
};

export type ShiftBody = {
  code?: string;
  name: string;
  startTime: string | null;
  endTime: string | null;
  alwaysOpen: boolean;
  active: boolean;
};

const data = <T,>(p: Promise<{ data: { data: T } }>) => p.then((r) => r.data.data);
const clean = (o: Record<string, unknown>) =>
  Object.fromEntries(Object.entries(o).filter(([, v]) => v !== null && v !== undefined && v !== ""));

export const employeeApi = {
  summary: () => data<EmployeeSummary>(axiosInstance.get(`${EMPLOYEES}/summary`)),
  admins: () => data<AdminOption[]>(axiosInstance.get(`${EMPLOYEES}/admins`)),
  list: (params: { page: number; size: number; search?: string; departmentId?: number | null; status?: string | null; shiftId?: number | null }) =>
    data<PageData<Employee>>(axiosInstance.get(EMPLOYEES, { params: clean(params) })),
  get: (id: number) => data<Employee>(axiosInstance.get(`${EMPLOYEES}/${id}`)),
  create: (body: CreateEmployeeBody) => data<EmployeeAction>(axiosInstance.post(EMPLOYEES, body)),
  update: (id: number, body: UpdateEmployeeBody) => data<EmployeeAction>(axiosInstance.put(`${EMPLOYEES}/${id}`, body)),
  changeStatus: (id: number, status: EmployeeStatus, reason: string | null) =>
    data<Employee>(axiosInstance.patch(`${EMPLOYEES}/${id}/status`, { status, reason })),
  resetPassword: (id: number) => data<EmployeeAction>(axiosInstance.post(`${EMPLOYEES}/${id}/reset-password`)),
  updatePermissions: (id: number, extraPermissions: string[], removedPermissions: string[]) =>
    data<Employee>(axiosInstance.put(`${EMPLOYEES}/${id}/permissions`, { extraPermissions, removedPermissions })),
  shiftOverrides: (id: number) => data<ShiftOverride[]>(axiosInstance.get(`${EMPLOYEES}/${id}/shift-overrides`)),
  addShiftOverride: (id: number, body: { date: string; allowedFrom: string | null; allowedTo: string | null; reason: string | null }) =>
    data<ShiftOverride>(axiosInstance.post(`${EMPLOYEES}/${id}/shift-overrides`, body)),

  departments: (scope?: DepartmentScope, includeInactive = false) =>
    data<Department[]>(axiosInstance.get(DEPARTMENTS, { params: clean({ scope, includeInactive: includeInactive || undefined }) })),
  createDepartment: (body: DepartmentBody) => data<Department>(axiosInstance.post(DEPARTMENTS, body)),
  updateDepartment: (id: number, body: DepartmentBody) => data<Department>(axiosInstance.put(`${DEPARTMENTS}/${id}`, body)),

  shifts: (includeInactive = false) =>
    data<Shift[]>(axiosInstance.get(SHIFTS, { params: clean({ includeInactive: includeInactive || undefined }) })),
  createShift: (body: ShiftBody) => data<Shift>(axiosInstance.post(SHIFTS, body)),
  updateShift: (id: number, body: ShiftBody) => data<Shift>(axiosInstance.put(`${SHIFTS}/${id}`, body)),
};

// ---------------------------------------------------------------------------------------------- helpers

/** The server's message: a single message, or the list of field messages of a validation error. */
export const errorMessage = (err: unknown, fallback: string) => {
  const e = err as { response?: { data?: { message?: string; messages?: string[] } } };
  const d = e?.response?.data;
  if (d?.messages?.length) return d.messages.join(" • ");
  return d?.message || fallback;
};

export const formatDate = (v: string | null | undefined) =>
  v ? new Date(v.length === 10 ? `${v}T00:00:00` : v).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : "-";

export const formatDateTime = (v: string | null | undefined) =>
  v ? new Date(v).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" }) : "-";

export const todayIso = () => {
  const d = new Date();
  const m = `${d.getMonth() + 1}`.padStart(2, "0");
  const day = `${d.getDate()}`.padStart(2, "0");
  return `${d.getFullYear()}-${m}-${day}`;
};

export const WEEK_DAYS = [
  { value: "MONDAY", label: "Monday" },
  { value: "TUESDAY", label: "Tuesday" },
  { value: "WEDNESDAY", label: "Wednesday" },
  { value: "THURSDAY", label: "Thursday" },
  { value: "FRIDAY", label: "Friday" },
  { value: "SATURDAY", label: "Saturday" },
  { value: "SUNDAY", label: "Sunday" },
];

export const dayLabel = (d: string) => WEEK_DAYS.find((w) => w.value === d)?.label ?? d;

export const SCOPE_OPTIONS: { value: DepartmentScope; label: string }[] = [
  { value: "EMPLOYEE", label: "Employees" },
  { value: "CHARGEBACK", label: "Chargebacks" },
  { value: "INVOICE", label: "Invoices" },
];

export const STATUS_STYLE: Record<EmployeeStatus, string> = {
  ACTIVE: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  INACTIVE: "bg-slate-100 text-slate-600 ring-slate-200",
  SUSPENDED: "bg-amber-50 text-amber-700 ring-amber-200",
};

export const statusLabel = (s: string) => s[0] + s.slice(1).toLowerCase();

/** Colour per department code (unknown codes get the neutral one). */
export const DEPARTMENT_STYLE: Record<string, string> = {
  OPS: "bg-sky-50 text-sky-700 ring-sky-200",
  ACCOUNTS: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  KYC: "bg-violet-50 text-violet-700 ring-violet-200",
  SALES: "bg-amber-50 text-amber-700 ring-amber-200",
};
export const departmentStyle = (code: string) => DEPARTMENT_STYLE[code] ?? "bg-slate-50 text-slate-700 ring-slate-200";

export const parseCodes = (csv: string | null | undefined) =>
  (csv ?? "").split(",").map((c) => c.trim()).filter(Boolean);

export const sameSet = (a: string[], b: string[]) => a.length === b.length && a.every((x) => b.includes(x));

/** Sorted join, the form the server stores. */
export const joinCodes = (codes: string[]) => [...new Set(codes)].sort().join(",");

export const Pill = ({ text, className }: { text: string; className: string }) => (
  <span className={`inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ${className}`}>{text}</span>
);
