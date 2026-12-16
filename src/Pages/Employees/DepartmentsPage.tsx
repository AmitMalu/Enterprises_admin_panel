import { useCallback, useEffect, useState } from "react";
import { Button, Checkbox, Modal, Switch, TextInput } from "@mantine/core";
import { IconBuilding, IconEdit, IconPlus } from "@tabler/icons-react";
import { toast } from "react-toastify";
import BreadCrumb from "../../Components/Molecules/BreadCrumb";
import PermissionPicker from "./PermissionPicker";
import { Department, DepartmentScope, employeeApi, errorMessage, joinCodes, parseCodes, Pill, SCOPE_OPTIONS, departmentStyle } from "./employeeApi";

const card = "rounded-xl border border-slate-200 bg-white shadow-sm";
const th = "px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wide text-slate-500";
const td = "px-4 py-3 align-middle text-sm text-slate-700";

const DepartmentModal = ({ department, onClose, onSaved }: { department: Department | null; onClose: () => void; onSaved: () => void }) => {
  const [code, setCode] = useState(department?.code ?? "");
  const [name, setName] = useState(department?.name ?? "");
  const [description, setDescription] = useState(department?.description ?? "");
  const [scopes, setScopes] = useState<DepartmentScope[]>(department?.scopes ?? ["EMPLOYEE"]);
  const [active, setActive] = useState(department?.active ?? true);
  const [permissions, setPermissions] = useState<string[]>(parseCodes(department?.defaultPermissions));
  const [applyToEmployees, setApplyToEmployees] = useState(false);
  const [busy, setBusy] = useState(false);

  const toggleScope = (s: DepartmentScope, on: boolean) => setScopes((cur) => (on ? [...new Set([...cur, s])] : cur.filter((x) => x !== s)));

  const save = async () => {
    setBusy(true);
    try {
      const body = {
        name: name.trim(),
        description: description.trim() || null,
        defaultPermissions: joinCodes(permissions),
        scopes,
        active,
      };
      if (department) {
        await employeeApi.updateDepartment(department.id, { ...body, code: department.code, applyToEmployees });
        toast.success("Department saved");
      } else {
        await employeeApi.createDepartment({ ...body, code: code.trim().toUpperCase() });
        toast.success("Department added");
      }
      onSaved();
    } catch (e) {
      toast.error(errorMessage(e, "Could not save the department"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal opened onClose={onClose} size="xl" title={<span className="font-semibold">{department ? `Edit department · ${department.code}` : "Add department"}</span>}>
      <div className="flex flex-col gap-3">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <TextInput label="Code" required disabled={!!department} maxLength={20} value={code} placeholder="e.g. RISK"
            description={department ? "The code cannot be changed" : "Capital letters, digits or underscore"}
            onChange={(e) => setCode(e.currentTarget.value.toUpperCase())} />
          <TextInput label="Name" required maxLength={100} value={name} onChange={(e) => setName(e.currentTarget.value)} />
        </div>
        <TextInput label="Short description" maxLength={255} value={description} onChange={(e) => setDescription(e.currentTarget.value)} />

        <div>
          <div className="mb-1 text-sm font-medium text-slate-800">Where this department appears in a dropdown</div>
          <div className="flex flex-wrap gap-5">
            {SCOPE_OPTIONS.map((o) => (
              <Checkbox key={o.value} label={o.label} checked={scopes.includes(o.value)} onChange={(e) => toggleScope(o.value, e.currentTarget.checked)} />
            ))}
          </div>
        </div>
        <Switch label="Active" checked={active} onChange={(e) => setActive(e.currentTarget.checked)} />

        <div>
          <div className="mb-1 text-sm font-medium text-slate-800">Menus employees of this department start with</div>
          <PermissionPicker value={permissions} onChange={setPermissions} />
        </div>
        {department && (
          <Checkbox
            checked={applyToEmployees}
            onChange={(e) => setApplyToEmployees(e.currentTarget.checked)}
            label="Also apply these menus to the employees already in this department (their own added or removed menus are kept)"
          />
        )}
        <div className="flex justify-end gap-2">
          <Button variant="default" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button color="teal" onClick={save} loading={busy}>
            Save
          </Button>
        </div>
      </div>
    </Modal>
  );
};

/** Employee Management > Departments (SuperAdmin only). */
const DepartmentsPage = () => {
  const [rows, setRows] = useState<Department[]>([]);
  const [loading, setLoading] = useState(false);
  const [editing, setEditing] = useState<Department | "new" | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setRows(await employeeApi.departments(undefined, true));
    } catch (e) {
      toast.error(errorMessage(e, "Could not load the departments"));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="flex flex-col gap-4 pb-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-teal-600">
              <IconBuilding size={22} />
            </span>
            <div>
              <h1 className="text-xl font-bold text-slate-900">Departments</h1>
              <p className="text-sm text-slate-500">Each department starts its employees with a set of menus and appears only where it is tagged.</p>
            </div>
          </div>
          <div className="mt-2">
            <BreadCrumb type="Departments" text="Employee Management" />
          </div>
        </div>
        <Button color="teal" leftSection={<IconPlus size={16} />} onClick={() => setEditing("new")}>
          Add department
        </Button>
      </div>

      <div className={`${card} overflow-x-auto`}>
        <table className="w-full min-w-[800px]">
          <thead className="border-b border-slate-200 bg-slate-50">
            <tr>
              <th className={th}>Department</th>
              <th className={th}>Used in</th>
              <th className={th}>Menus</th>
              <th className={th}>Employees</th>
              <th className={th}>Status</th>
              <th className={`${th} text-right`}>Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-10 text-center text-sm text-slate-400">
                  {loading ? "Loading…" : "No departments yet."}
                </td>
              </tr>
            )}
            {rows.map((d) => (
              <tr key={d.id} className={`hover:bg-slate-50/60 ${d.active ? "" : "opacity-60"}`}>
                <td className={td}>
                  <div className="flex items-center gap-2">
                    <Pill text={d.code} className={departmentStyle(d.code)} />
                    <span className="font-semibold text-slate-900">{d.name}</span>
                  </div>
                  {d.description && <div className="text-xs text-slate-400">{d.description}</div>}
                </td>
                <td className={td}>
                  <div className="flex flex-wrap gap-1">
                    {d.scopes.map((s) => (
                      <Pill key={s} text={SCOPE_OPTIONS.find((o) => o.value === s)?.label ?? s} className="bg-slate-50 text-slate-600 ring-slate-200" />
                    ))}
                  </div>
                </td>
                <td className={`${td} text-xs`}>{parseCodes(d.defaultPermissions).length} menu permissions</td>
                <td className={td}>{d.employeeCount}</td>
                <td className={td}>
                  <Pill text={d.active ? "Active" : "Off"} className={d.active ? "bg-emerald-50 text-emerald-700 ring-emerald-200" : "bg-slate-100 text-slate-600 ring-slate-200"} />
                </td>
                <td className={`${td} text-right`}>
                  <Button variant="subtle" size="compact-sm" leftSection={<IconEdit size={15} />} onClick={() => setEditing(d)}>
                    Edit
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {editing && (
        <DepartmentModal
          department={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            load();
          }}
        />
      )}
    </div>
  );
};

export default DepartmentsPage;
