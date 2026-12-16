import { useCallback, useEffect, useState } from "react";
import { Button, Modal, Switch, TextInput } from "@mantine/core";
import { IconClockHour4, IconEdit, IconPlus } from "@tabler/icons-react";
import { toast } from "react-toastify";
import BreadCrumb from "../../Components/Molecules/BreadCrumb";
import { employeeApi, errorMessage, Pill, Shift } from "./employeeApi";

const card = "rounded-xl border border-slate-200 bg-white shadow-sm";
const th = "px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wide text-slate-500";
const td = "px-4 py-3 align-middle text-sm text-slate-700";

const hhmm = (t: string | null) => (t ? t.slice(0, 5) : "");

const ShiftModal = ({ shift, onClose, onSaved }: { shift: Shift | null; onClose: () => void; onSaved: () => void }) => {
  const [code, setCode] = useState(shift?.code ?? "");
  const [name, setName] = useState(shift?.name ?? "");
  const [alwaysOpen, setAlwaysOpen] = useState(shift?.alwaysOpen ?? false);
  const [start, setStart] = useState(hhmm(shift?.startTime ?? "09:00"));
  const [end, setEnd] = useState(hhmm(shift?.endTime ?? "18:00"));
  const [active, setActive] = useState(shift?.active ?? true);
  const [busy, setBusy] = useState(false);

  const overnight = !alwaysOpen && start && end && end < start;

  const save = async () => {
    setBusy(true);
    try {
      const body = { name: name.trim(), alwaysOpen, startTime: alwaysOpen ? null : start || null, endTime: alwaysOpen ? null : end || null, active };
      if (shift) {
        await employeeApi.updateShift(shift.id, { ...body, code: shift.code });
        toast.success("Shift saved");
      } else {
        await employeeApi.createShift({ ...body, code: code.trim().toUpperCase() });
        toast.success("Shift added");
      }
      onSaved();
    } catch (e) {
      toast.error(errorMessage(e, "Could not save the shift"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal opened onClose={onClose} size="md" title={<span className="font-semibold">{shift ? `Edit shift · ${shift.code}` : "Add shift"}</span>}>
      <div className="flex flex-col gap-3">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <TextInput label="Code" required disabled={!!shift} maxLength={20} value={code} placeholder="e.g. MORNING"
            description={shift ? "The code cannot be changed" : undefined} onChange={(e) => setCode(e.currentTarget.value.toUpperCase())} />
          <TextInput label="Name" required maxLength={100} value={name} onChange={(e) => setName(e.currentTarget.value)} />
        </div>
        <Switch label="24x7 (no time limit)" checked={alwaysOpen} onChange={(e) => setAlwaysOpen(e.currentTarget.checked)} />
        {!alwaysOpen && (
          <div className="grid grid-cols-2 gap-3">
            <TextInput label="Start time" type="time" required value={start} onChange={(e) => setStart(e.currentTarget.value)} />
            <TextInput label="End time" type="time" required value={end} onChange={(e) => setEnd(e.currentTarget.value)} />
          </div>
        )}
        {overnight && <div className="rounded-lg bg-sky-50 px-3 py-2 text-sm text-sky-900">This shift runs overnight: it ends the next morning.</div>}
        <div className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-500">
          Employees can sign in from 15 minutes before the start until 15 minutes after the end. Changes apply to everyone on this shift within a minute.
        </div>
        <Switch label="Active" checked={active} onChange={(e) => setActive(e.currentTarget.checked)} />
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

/** Employee Management > Shifts (SuperAdmin only). */
const ShiftsPage = () => {
  const [rows, setRows] = useState<Shift[]>([]);
  const [loading, setLoading] = useState(false);
  const [editing, setEditing] = useState<Shift | "new" | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setRows(await employeeApi.shifts(true));
    } catch (e) {
      toast.error(errorMessage(e, "Could not load the shifts"));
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
              <IconClockHour4 size={22} />
            </span>
            <div>
              <h1 className="text-xl font-bold text-slate-900">Shifts</h1>
              <p className="text-sm text-slate-500">Employees can only sign in during their shift (times are India time).</p>
            </div>
          </div>
          <div className="mt-2">
            <BreadCrumb type="Shifts" text="Employee Management" />
          </div>
        </div>
        <Button color="teal" leftSection={<IconPlus size={16} />} onClick={() => setEditing("new")}>
          Add shift
        </Button>
      </div>

      <div className={`${card} overflow-x-auto`}>
        <table className="w-full min-w-[700px]">
          <thead className="border-b border-slate-200 bg-slate-50">
            <tr>
              <th className={th}>Shift</th>
              <th className={th}>Timing</th>
              <th className={th}>Status</th>
              <th className={`${th} text-right`}>Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.length === 0 && (
              <tr>
                <td colSpan={4} className="px-4 py-10 text-center text-sm text-slate-400">
                  {loading ? "Loading…" : "No shifts yet."}
                </td>
              </tr>
            )}
            {rows.map((s) => (
              <tr key={s.id} className={`hover:bg-slate-50/60 ${s.active ? "" : "opacity-60"}`}>
                <td className={td}>
                  <div className="font-semibold text-slate-900">{s.name}</div>
                  <div className="font-mono text-[11px] text-slate-400">{s.code}</div>
                </td>
                <td className={td}>
                  {s.alwaysOpen ? "24x7" : `${hhmm(s.startTime)} – ${hhmm(s.endTime)}`}
                  {!s.alwaysOpen && s.startTime && s.endTime && s.endTime < s.startTime && <span className="ml-2 text-xs text-sky-700">overnight</span>}
                </td>
                <td className={td}>
                  <Pill text={s.active ? "Active" : "Off"} className={s.active ? "bg-emerald-50 text-emerald-700 ring-emerald-200" : "bg-slate-100 text-slate-600 ring-slate-200"} />
                </td>
                <td className={`${td} text-right`}>
                  <Button variant="subtle" size="compact-sm" leftSection={<IconEdit size={15} />} onClick={() => setEditing(s)}>
                    Edit
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {editing && (
        <ShiftModal
          shift={editing === "new" ? null : editing}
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

export default ShiftsPage;
