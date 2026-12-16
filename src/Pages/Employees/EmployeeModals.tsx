import { useEffect, useMemo, useState } from "react";
import { Button, Modal, MultiSelect, Select, Textarea, TextInput } from "@mantine/core";
import { toast } from "react-toastify";
import PermissionPicker from "./PermissionPicker";
import {
  Department,
  dayLabel,
  Employee,
  EmployeeStatus,
  employeeApi,
  errorMessage,
  formatDate,
  parseCodes,
  Shift,
  ShiftOverride,
  statusLabel,
  todayIso,
  WEEK_DAYS,
} from "./employeeApi";

const Row = ({ label, value }: { label: string; value: React.ReactNode }) => (
  <div className="flex justify-between gap-4 py-1 text-sm">
    <span className="text-slate-500">{label}</span>
    <span className="text-right font-medium text-slate-800">{value}</span>
  </div>
);

// ------------------------------------------------------------------------------------------------ edit

/** Edit the employee's details. The mobile number cannot be changed here: it is part of the login. */
export const EmployeeEditModal = ({
  employee,
  departments,
  shifts,
  onClose,
  onSaved,
}: {
  employee: Employee;
  departments: Department[];
  shifts: Shift[];
  onClose: () => void;
  onSaved: () => void;
}) => {
  const [name, setName] = useState(employee.name);
  const [email, setEmail] = useState(employee.email);
  const [designation, setDesignation] = useState(employee.designation ?? "");
  const [joiningDate, setJoiningDate] = useState(employee.joiningDate);
  const [departmentId, setDepartmentId] = useState<string | null>(String(employee.departmentId));
  const [shiftId, setShiftId] = useState<string | null>(String(employee.shiftId));
  const [weeklyOff, setWeeklyOff] = useState<string[]>(employee.weeklyOff);
  const [busy, setBusy] = useState(false);

  const departmentChanged = departmentId !== String(employee.departmentId);

  const save = async () => {
    setBusy(true);
    try {
      const result = await employeeApi.update(employee.id, {
        name: name.trim(),
        email: email.trim(),
        designation: designation.trim(),
        joiningDate,
        departmentId: Number(departmentId),
        shiftId: Number(shiftId),
        weeklyOff,
      });
      toast.success("Employee saved");
      result.warnings.forEach((w) => toast.info(w, { autoClose: 8000 }));
      onSaved();
    } catch (e) {
      toast.error(errorMessage(e, "Could not save the employee"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal opened onClose={onClose} size="lg" title={<span className="font-semibold">Edit employee · {employee.employeeCode}</span>}>
      <div className="flex flex-col gap-3">
        <div className="rounded-lg bg-slate-50 px-3 py-2">
          <Row label="Mobile number (cannot be changed)" value={employee.mobileNumber} />
          <Row label="Login ID" value={employee.adminUserId} />
          <Row label="Status" value={statusLabel(employee.status)} />
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <TextInput label="Full name" required maxLength={100} value={name} onChange={(e) => setName(e.currentTarget.value)} />
          <TextInput label="Official email ID" required maxLength={150} value={email} onChange={(e) => setEmail(e.currentTarget.value)} />
          <Select label="Department" value={departmentId} allowDeselect={false}
            data={departments.map((d) => ({ value: String(d.id), label: d.name }))} onChange={setDepartmentId} />
          <Select label="Assigned shift" value={shiftId} allowDeselect={false}
            data={shifts.map((s) => ({ value: String(s.id), label: s.label }))} onChange={setShiftId} />
          <TextInput label="Designation" maxLength={100} value={designation} onChange={(e) => setDesignation(e.currentTarget.value)} />
          <TextInput label="Joining date" type="date" value={joiningDate} onChange={(e) => setJoiningDate(e.currentTarget.value)} />
        </div>
        <MultiSelect label="Weekly off" data={WEEK_DAYS} value={weeklyOff} onChange={setWeeklyOff} placeholder="None" clearable />
        {departmentChanged && (
          <div className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">
            Changing the department applies the new department&apos;s menus. Menus you added or removed for this employee are kept.
          </div>
        )}
        <div className="mt-2 flex justify-end gap-2">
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

// ------------------------------------------------------------------------------------------------ permissions

/** Tick or untick menus for one employee. The department preset is the starting point; changes are kept as added / removed. */
export const EmployeePermissionsModal = ({ employee, onClose, onSaved }: { employee: Employee; onClose: () => void; onSaved: () => void }) => {
  const preset = useMemo(() => parseCodes(employee.presetPermissions), [employee]);
  const [selected, setSelected] = useState<string[]>(() => parseCodes(employee.permissions));
  const [busy, setBusy] = useState(false);

  const extra = selected.filter((c) => !preset.includes(c));
  const removed = preset.filter((c) => !selected.includes(c));

  const save = async () => {
    setBusy(true);
    try {
      await employeeApi.updatePermissions(employee.id, extra, removed);
      toast.success("Menu access saved");
      onSaved();
    } catch (e) {
      toast.error(errorMessage(e, "Could not save the menu access"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal opened onClose={onClose} size="xl" title={<span className="font-semibold">Menu access · {employee.name}</span>}>
      <div className="mb-3 rounded-lg bg-sky-50 px-3 py-2 text-sm text-sky-900">
        Starting from the <b>{employee.departmentName}</b> department. {extra.length} added, {removed.length} removed.
        The employee sees the change the next time they sign in.
      </div>
      <PermissionPicker value={selected} onChange={setSelected} presetCodes={preset} />
      <div className="mt-4 flex justify-between gap-2">
        <Button variant="default" onClick={() => setSelected(preset)} disabled={busy}>
          Reset to department
        </Button>
        <div className="flex gap-2">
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

// ------------------------------------------------------------------------------------------------ shift override

/** Allow an employee to sign in outside the shift (or on a weekly off) for one day. */
export const ShiftOverrideModal = ({ employee, onClose }: { employee: Employee; onClose: () => void }) => {
  const [date, setDate] = useState(todayIso());
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [history, setHistory] = useState<ShiftOverride[]>([]);

  const load = () => employeeApi.shiftOverrides(employee.id).then(setHistory).catch(() => setHistory([]));
  useEffect(() => {
    load();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const save = async () => {
    setBusy(true);
    try {
      await employeeApi.addShiftOverride(employee.id, {
        date,
        allowedFrom: from || null,
        allowedTo: to || null,
        reason: reason.trim() || null,
      });
      toast.success("Allowed for that day");
      setReason("");
      setFrom("");
      setTo("");
      load();
    } catch (e) {
      toast.error(errorMessage(e, "Could not add the permission"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal opened onClose={onClose} size="lg" title={<span className="font-semibold">Allow sign-in outside shift · {employee.name}</span>}>
      <div className="flex flex-col gap-3">
        <div className="rounded-lg bg-slate-50 px-3 py-2">
          <Row label="Shift" value={employee.shiftLabel} />
          <Row label="Weekly off" value={employee.weeklyOff.length ? employee.weeklyOff.map(dayLabel).join(", ") : "None"} />
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <TextInput label="Date" type="date" min={todayIso()} value={date} onChange={(e) => setDate(e.currentTarget.value)} required />
          <TextInput label="From (optional)" type="time" value={from} onChange={(e) => setFrom(e.currentTarget.value)} />
          <TextInput label="To (optional)" type="time" value={to} onChange={(e) => setTo(e.currentTarget.value)} />
        </div>
        <div className="-mt-1 text-xs text-slate-500">Leave the times empty to allow the whole day. Allowed up to 30 days ahead.</div>
        <Textarea label="Reason" maxLength={255} autosize minRows={2} value={reason} onChange={(e) => setReason(e.currentTarget.value)} />
        <div className="flex justify-end">
          <Button color="teal" onClick={save} loading={busy}>
            Allow
          </Button>
        </div>

        <div className="mt-2 text-sm font-semibold text-slate-800">Recent permissions</div>
        {history.length === 0 ? (
          <div className="text-sm text-slate-400">None yet.</div>
        ) : (
          <div className="divide-y divide-slate-100 rounded-lg border border-slate-200">
            {history.map((h) => (
              <div key={h.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-sm">
                <span className="font-medium text-slate-800">
                  {formatDate(h.date)} · {h.allowedFrom || h.allowedTo ? `${h.allowedFrom?.slice(0, 5) ?? "00:00"} – ${h.allowedTo?.slice(0, 5) ?? "23:59"}` : "whole day"}
                </span>
                <span className="text-xs text-slate-500">
                  {h.reason ? `${h.reason} · ` : ""}by {h.grantedBy ?? "-"}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </Modal>
  );
};

// ------------------------------------------------------------------------------------------------ status

const STATUS_HELP: Record<EmployeeStatus, string> = {
  ACTIVE: "The employee can sign in again (during their shift).",
  INACTIVE: "The employee has left. They are signed out within a minute and cannot sign in.",
  SUSPENDED: "A temporary block. They are signed out within a minute and cannot sign in until reactivated.",
};

/** Activate, deactivate or suspend an employee. */
export const EmployeeStatusModal = ({ employee, onClose, onSaved }: { employee: Employee; onClose: () => void; onSaved: () => void }) => {
  const options = (["ACTIVE", "INACTIVE", "SUSPENDED"] as EmployeeStatus[]).filter((s) => s !== employee.status);
  const [status, setStatus] = useState<EmployeeStatus>(options[0]);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);

  const save = async () => {
    setBusy(true);
    try {
      await employeeApi.changeStatus(employee.id, status, reason.trim() || null);
      toast.success(`${employee.name} is now ${statusLabel(status).toLowerCase()}`);
      onSaved();
    } catch (e) {
      toast.error(errorMessage(e, "Could not change the status"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal opened onClose={onClose} size="md" title={<span className="font-semibold">Change status · {employee.name}</span>}>
      <div className="flex flex-col gap-3">
        <Select label="New status" allowDeselect={false} value={status}
          data={options.map((s) => ({ value: s, label: statusLabel(s) }))} onChange={(v) => v && setStatus(v as EmployeeStatus)} />
        <div className="rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-600">{STATUS_HELP[status]}</div>
        <Textarea label="Reason (optional)" maxLength={255} autosize minRows={2} value={reason} onChange={(e) => setReason(e.currentTarget.value)} />
        <div className="flex justify-end gap-2">
          <Button variant="default" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button color={status === "ACTIVE" ? "teal" : "red"} onClick={save} loading={busy}>
            {status === "ACTIVE" ? "Activate" : status === "INACTIVE" ? "Deactivate" : "Suspend"}
          </Button>
        </div>
      </div>
    </Modal>
  );
};
