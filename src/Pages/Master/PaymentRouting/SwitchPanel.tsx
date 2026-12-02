import { ReactNode, useEffect, useMemo, useState } from "react";
import { Button, MultiSelect, Radio, Select } from "@mantine/core";
import { IconX } from "@tabler/icons-react";
import { toast } from "react-toastify";
import { ACCOUNT_TYPES, AccountRef, errorMessage, formatDateTime, routingApi, SwitchStatus, typeLabel } from "./routingApi";
import { card } from "./shared";

type Option = { value: "OFF" | "PILOT" | "ON"; label: string; help: string };

type Props = {
  title: string;
  icon: ReactNode;
  options: Option[];
  pilotLabel: string;
  status: SwitchStatus | null;
  listOf: (s: SwitchStatus) => { type: string; id: string; name: string }[];
  onSave: (mode: string, accounts: AccountRef[]) => Promise<void>;
  confirmText: (mode: string, count: number) => string;
};

/** Off / Only these accounts / Everyone, with the account list for the middle option. */
const SwitchPanel = ({ title, icon, options, pilotLabel, status, listOf, onSave, confirmText }: Props) => {
  const [mode, setMode] = useState<string>("OFF");
  const [list, setList] = useState<{ type: string; id: string; name: string }[]>([]);
  const [type, setType] = useState<string | null>("RT");
  const [accounts, setAccounts] = useState<{ id: string; name: string }[]>([]);
  const [picked, setPicked] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!status) return;
    setMode(status.mode);
    setList(listOf(status));
  }, [status, listOf]);

  useEffect(() => {
    setPicked([]);
    if (!type) return;
    routingApi
      .accountList(type)
      .then(setAccounts)
      .catch((e) => toast.error(errorMessage(e, "Could not load the accounts")));
  }, [type]);

  const inList = useMemo(() => new Set(list.map((a) => `${a.type}:${a.id}`)), [list]);
  const pickData = useMemo(
    () => accounts.filter((a) => !inList.has(`${type}:${a.id}`)).map((a) => ({ value: a.id, label: `${a.name || a.id} (${a.id})` })),
    [accounts, inList, type]
  );

  const addPicked = () => {
    const names = new Map(accounts.map((a) => [a.id, a.name]));
    setList((prev) => [...prev, ...picked.map((id) => ({ type: type!, id, name: names.get(id) || id }))]);
    setPicked([]);
  };

  const save = async () => {
    if (mode === "PILOT" && list.length === 0) return toast.error("Add at least one account, or choose Off or Everyone");
    if (!window.confirm(confirmText(mode, list.length))) return;
    setSaving(true);
    try {
      await onSave(mode, list.map((a) => ({ type: a.type, id: a.id })));
      toast.success("Saved. It takes effect within about 15 seconds.");
    } catch (e) {
      toast.error(errorMessage(e, "Could not save"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className={`${card} p-5`}>
      <h3 className="flex items-center gap-2 text-base font-bold text-slate-900">
        {icon} {title}
      </h3>
      {status?.updatedAt && (
        <p className="mt-0.5 text-xs text-slate-500">
          Last changed {formatDateTime(status.updatedAt)} by {status.updatedBy || "-"}
        </p>
      )}

      <Radio.Group value={mode} onChange={setMode} className="mt-4">
        <div className="grid gap-3 md:grid-cols-3">
          {options.map((o) => (
            <label
              key={o.value}
              className={`flex cursor-pointer gap-3 rounded-lg border p-3 transition ${mode === o.value ? "border-teal-500 bg-teal-50/60" : "border-slate-200 hover:border-slate-300"}`}
            >
              <Radio value={o.value} color="teal" />
              <span>
                <span className="block text-sm font-semibold text-slate-800">{o.label}</span>
                <span className="mt-0.5 block text-xs text-slate-500">{o.help}</span>
              </span>
            </label>
          ))}
        </div>
      </Radio.Group>

      {mode === "PILOT" && (
        <div className="mt-4 rounded-lg border border-slate-200 p-4">
          <h4 className="mb-3 text-sm font-semibold text-slate-800">
            {pilotLabel} ({list.length})
          </h4>
          <div className="grid items-end gap-2 md:grid-cols-[0.8fr_2fr_auto]">
            <Select label="Account type" data={ACCOUNT_TYPES} value={type} onChange={setType} allowDeselect={false} />
            <MultiSelect label="Accounts" data={pickData} value={picked} onChange={setPicked} searchable clearable limit={200} placeholder="Search and select…" nothingFoundMessage="No account found" />
            <Button variant="light" color="teal" disabled={picked.length === 0} onClick={addPicked}>
              Add {picked.length || ""}
            </Button>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {list.length === 0 && <span className="text-xs text-slate-400">No account added yet</span>}
            {list.map((a) => (
              <span key={`${a.type}:${a.id}`} className="flex items-center gap-1 rounded-full bg-slate-100 py-1 pl-3 pr-1.5 text-xs text-slate-700">
                {a.name || a.id} <span className="text-slate-400">· {typeLabel(a.type)}</span>
                <button
                  type="button"
                  onClick={() => setList((p) => p.filter((x) => !(x.type === a.type && x.id === a.id)))}
                  className="rounded-full p-0.5 text-slate-400 hover:bg-slate-200 hover:text-slate-700"
                  aria-label={`Remove ${a.id}`}
                >
                  <IconX size={12} />
                </button>
              </span>
            ))}
          </div>
        </div>
      )}

      <div className="mt-4 flex justify-end">
        <Button color="teal" loading={saving} onClick={save}>
          Save
        </Button>
      </div>
    </div>
  );
};

export default SwitchPanel;
