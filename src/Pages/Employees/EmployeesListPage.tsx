import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button, Menu, Pagination, Select, TextInput } from "@mantine/core";
import {
  IconBuilding,
  IconClockHour4,
  IconCreditCard,
  IconDotsVertical,
  IconEdit,
  IconHeadset,
  IconKey,
  IconLock,
  IconPlus,
  IconRefresh,
  IconSearch,
  IconShieldCheck,
  IconTrendingUp,
  IconUserCheck,
  IconUserOff,
  IconUsers,
} from "@tabler/icons-react";
import { toast } from "react-toastify";
import BreadCrumb from "../../Components/Molecules/BreadCrumb";
import { isSuperAdmin } from "../../Utils/hierarchyRole";
import { EmployeeEditModal, EmployeePermissionsModal, EmployeeStatusModal, ShiftOverrideModal } from "./EmployeeModals";
import {
  Department,
  Employee,
  employeeApi,
  EmployeeSummary,
  errorMessage,
  formatDate,
  departmentStyle,
  Pill,
  Shift,
  STATUS_STYLE,
  statusLabel,
} from "./employeeApi";

const card = "rounded-xl border border-slate-200 bg-white shadow-sm";
const th = "px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wide text-slate-500";
const td = "px-4 py-3 align-middle text-sm text-slate-700";
const PAGE_SIZE = 10;

const DEPARTMENT_ICON: Record<string, typeof IconBuilding> = {
  OPS: IconHeadset,
  ACCOUNTS: IconCreditCard,
  KYC: IconShieldCheck,
  SALES: IconTrendingUp,
};

type Modal = { kind: "edit" | "permissions" | "override" | "status"; employee: Employee } | null;

/** Employee Management > Employees List. */
const EmployeesListPage = () => {
  const navigate = useNavigate();
  const superAdmin = isSuperAdmin();

  const [summary, setSummary] = useState<EmployeeSummary | null>(null);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [shifts, setShifts] = useState<Shift[]>([]);
  const [rows, setRows] = useState<Employee[]>([]);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);

  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [departmentId, setDepartmentId] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [shiftId, setShiftId] = useState<string | null>(null);

  const [modal, setModal] = useState<Modal>(null);

  // the search box waits a moment after typing before it asks the server
  useEffect(() => {
    const t = setTimeout(() => {
      setQuery(search.trim());
      setPage(1);
    }, 350);
    return () => clearTimeout(t);
  }, [search]);

  const loadSummary = useCallback(() => {
    employeeApi.summary().then(setSummary).catch((e) => toast.error(errorMessage(e, "Could not load the summary")));
  }, []);

  const loadRows = useCallback(async () => {
    setLoading(true);
    try {
      const result = await employeeApi.list({
        page: page - 1,
        size: PAGE_SIZE,
        search: query,
        departmentId: departmentId ? Number(departmentId) : null,
        status,
        shiftId: shiftId ? Number(shiftId) : null,
      });
      setRows(result.content);
      setTotal(result.totalElements);
      setPages(result.totalPages);
    } catch (e) {
      toast.error(errorMessage(e, "Could not load the employees"));
    } finally {
      setLoading(false);
    }
  }, [page, query, departmentId, status, shiftId]);

  useEffect(() => {
    loadRows();
  }, [loadRows]);

  useEffect(() => {
    loadSummary();
    employeeApi.departments("EMPLOYEE").then(setDepartments).catch(() => setDepartments([]));
    employeeApi.shifts().then(setShifts).catch(() => setShifts([]));
  }, [loadSummary]);

  const refreshAll = () => {
    loadSummary();
    loadRows();
  };

  const resetPassword = async (e: Employee) => {
    if (!window.confirm(`Reset the password of ${e.name}? A new temporary password is sent to ${e.email}.`)) return;
    try {
      const result = await employeeApi.resetPassword(e.id);
      toast.success(result.emailRequested ? `A new temporary password was emailed to ${e.email}` : "Password reset");
      result.warnings.forEach((w) => toast.warning(w, { autoClose: 8000 }));
    } catch (err) {
      toast.error(errorMessage(err, "Could not reset the password"));
    }
  };

  const closeAndRefresh = () => {
    setModal(null);
    refreshAll();
  };

  const filtered = !!(query || departmentId || status || shiftId);

  return (
    <div className="flex flex-col gap-4 pb-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-teal-600">
              <IconUsers size={22} />
            </span>
            <div>
              <h1 className="text-xl font-bold text-slate-900">Employee Management</h1>
              <p className="text-sm text-slate-500">Staff directory with their department, shift and access.</p>
            </div>
          </div>
          <div className="mt-2">
            <BreadCrumb type="Employees List" text="Employee Management" />
          </div>
        </div>
        <div className="flex gap-2">
          <Button variant="default" leftSection={<IconRefresh size={16} />} onClick={refreshAll} loading={loading}>
            Refresh
          </Button>
          <Button color="teal" leftSection={<IconPlus size={16} />} onClick={() => navigate("/employees/add")}>
            Add Employee
          </Button>
        </div>
      </div>

      {/* one card per department; click to filter */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {(summary?.departments ?? []).map((d) => {
          const Icon = DEPARTMENT_ICON[d.code] ?? IconBuilding;
          const on = departmentId === String(d.departmentId);
          return (
            <button
              key={d.departmentId}
              type="button"
              onClick={() => {
                setDepartmentId(on ? null : String(d.departmentId));
                setPage(1);
              }}
              className={`${card} p-4 text-left transition hover:border-teal-300 ${on ? "ring-2 ring-teal-400" : ""}`}
            >
              <div className="flex items-start justify-between">
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-50 text-slate-600">
                  <Icon size={20} />
                </span>
                <Pill text={d.name.toUpperCase()} className={departmentStyle(d.code)} />
              </div>
              <div className="mt-3 text-2xl font-bold text-slate-900">{d.count}</div>
              <div className="text-sm font-medium text-slate-700">{d.name} Dept</div>
              <div className="text-xs text-slate-400">{d.description ?? " "}</div>
            </button>
          );
        })}
      </div>
      {summary && (
        <div className="-mt-1 text-xs text-slate-500">
          {summary.total} employees · {summary.active} active · {summary.inactive} inactive · {summary.suspended} suspended
        </div>
      )}

      <div className={card}>
        <div className="flex flex-wrap gap-3 border-b border-slate-100 p-4">
          <TextInput className="min-w-[260px] flex-1" leftSection={<IconSearch size={16} />} value={search}
            placeholder="Search by name, employee code, email or mobile…" onChange={(e) => setSearch(e.currentTarget.value)} />
          <Select className="w-52" placeholder="All departments" clearable value={departmentId}
            data={departments.map((d) => ({ value: String(d.id), label: d.name }))}
            onChange={(v) => { setDepartmentId(v); setPage(1); }} />
          <Select className="w-44" placeholder="All shifts" clearable value={shiftId}
            data={shifts.map((s) => ({ value: String(s.id), label: s.name }))}
            onChange={(v) => { setShiftId(v); setPage(1); }} />
          <Select className="w-44" placeholder="All statuses" clearable value={status}
            data={[{ value: "ACTIVE", label: "Active" }, { value: "INACTIVE", label: "Inactive" }, { value: "SUSPENDED", label: "Suspended" }]}
            onChange={(v) => { setStatus(v); setPage(1); }} />
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[960px]">
            <thead className="border-b border-slate-200 bg-slate-50">
              <tr>
                <th className={th}>Employee code</th>
                <th className={th}>Employee name &amp; contact</th>
                <th className={th}>Department</th>
                <th className={th}>Designation</th>
                <th className={th}>Shift</th>
                <th className={th}>Joining date</th>
                {superAdmin && <th className={th}>Admin</th>}
                <th className={th}>Status</th>
                <th className={`${th} text-right`}>Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.length === 0 && (
                <tr>
                  <td colSpan={superAdmin ? 9 : 8} className="px-4 py-10 text-center text-sm text-slate-400">
                    {loading ? "Loading…" : filtered ? "No employee matches these filters." : "No employees yet. Click “Add Employee” to onboard the first one."}
                  </td>
                </tr>
              )}
              {rows.map((e) => (
                <tr key={e.id} className={`hover:bg-slate-50/60 ${e.status === "ACTIVE" ? "" : "opacity-70"}`}>
                  <td className={td}>
                    <div className="font-mono text-xs font-semibold text-sky-700">{e.employeeCode}</div>
                    <div className="text-[10px] uppercase text-slate-400">Role: Employee</div>
                  </td>
                  <td className={td}>
                    <div className="font-semibold text-slate-900">{e.name}</div>
                    <div className="text-xs text-slate-400">{e.email} · {e.mobileNumber}</div>
                  </td>
                  <td className={td}>
                    <Pill text={e.departmentName} className={departmentStyle(e.departmentCode)} />
                  </td>
                  <td className={td}>{e.designation || "-"}</td>
                  <td className={`${td} text-xs`}>{e.shiftLabel}</td>
                  <td className={`${td} text-xs`}>{formatDate(e.joiningDate)}</td>
                  {superAdmin && <td className={`${td} font-mono text-xs`}>{e.parentAccount}</td>}
                  <td className={td}>
                    <Pill text={statusLabel(e.status)} className={STATUS_STYLE[e.status]} />
                  </td>
                  <td className={`${td} text-right`}>
                    <Menu position="bottom-end" withinPortal shadow="md" width={230}>
                      <Menu.Target>
                        <Button variant="subtle" color="gray" size="compact-sm" aria-label="Actions">
                          <IconDotsVertical size={18} />
                        </Button>
                      </Menu.Target>
                      <Menu.Dropdown>
                        <Menu.Item leftSection={<IconEdit size={15} />} onClick={() => setModal({ kind: "edit", employee: e })}>
                          Edit details
                        </Menu.Item>
                        <Menu.Item leftSection={<IconLock size={15} />} onClick={() => setModal({ kind: "permissions", employee: e })}>
                          Menu access
                        </Menu.Item>
                        <Menu.Item leftSection={<IconClockHour4 size={15} />} onClick={() => setModal({ kind: "override", employee: e })}>
                          Allow sign-in outside shift
                        </Menu.Item>
                        <Menu.Item leftSection={<IconKey size={15} />} disabled={e.status !== "ACTIVE"} onClick={() => resetPassword(e)}>
                          Reset password
                        </Menu.Item>
                        <Menu.Divider />
                        <Menu.Item
                          color={e.status === "ACTIVE" ? "red" : "teal"}
                          leftSection={e.status === "ACTIVE" ? <IconUserOff size={15} /> : <IconUserCheck size={15} />}
                          onClick={() => setModal({ kind: "status", employee: e })}
                        >
                          {e.status === "ACTIVE" ? "Deactivate / suspend" : "Change status"}
                        </Menu.Item>
                      </Menu.Dropdown>
                    </Menu>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 px-4 py-3">
          <div className="text-xs text-slate-500">
            {total === 0 ? "No records" : `Showing ${(page - 1) * PAGE_SIZE + 1}–${Math.min(page * PAGE_SIZE, total)} of ${total} records`}
          </div>
          {pages > 1 && <Pagination size="sm" color="teal" total={pages} value={page} onChange={setPage} />}
        </div>
      </div>

      {modal?.kind === "edit" && (
        <EmployeeEditModal employee={modal.employee} departments={departments} shifts={shifts} onClose={() => setModal(null)} onSaved={closeAndRefresh} />
      )}
      {modal?.kind === "permissions" && <EmployeePermissionsModal employee={modal.employee} onClose={() => setModal(null)} onSaved={closeAndRefresh} />}
      {modal?.kind === "override" && <ShiftOverrideModal employee={modal.employee} onClose={() => setModal(null)} />}
      {modal?.kind === "status" && <EmployeeStatusModal employee={modal.employee} onClose={() => setModal(null)} onSaved={closeAndRefresh} />}
    </div>
  );
};

export default EmployeesListPage;
