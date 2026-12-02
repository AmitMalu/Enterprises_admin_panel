import { useCallback, useEffect, useMemo, useState } from "react";
import { Button, Checkbox, Modal, MultiSelect, SegmentedControl, TextInput } from "@mantine/core";
import { IconSearch, IconTrash } from "@tabler/icons-react";
import { toast } from "react-toastify";
import { ACCOUNT_TYPES, AccountOption, Assignment, errorMessage, Routing, routingApi, typeLabel } from "./routingApi";

const keyOf = (a: { type: string; id: string }) => `${a.type}:${a.id}`;

/**
 * Who gets this routing. An account has one routing per sub-product. Picking an account that is on another routing
 * of the same sub-product moves it here.
 */
const AssignmentsModal = ({ routing, onClose }: { routing: Routing; onClose: () => void }) => {
  const [assigned, setAssigned] = useState<Assignment[]>([]);
  const [type, setType] = useState("RT");
  const [options, setOptions] = useState<AccountOption[]>([]);
  const [includeOther, setIncludeOther] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);
  const [checked, setChecked] = useState<Set<string>>(new Set());
  const [search, setSearch] = useState("");
  const [busy, setBusy] = useState(false);

  const loadAssigned = useCallback(async () => {
    try {
      setAssigned(await routingApi.assignments(routing.id));
    } catch (e) {
      toast.error(errorMessage(e, "Could not load the assigned accounts"));
    }
  }, [routing.id]);

  const loadOptions = useCallback(async () => {
    try {
      setOptions(await routingApi.accounts(routing.subProductId, type));
    } catch (e) {
      setOptions([]);
      toast.error(errorMessage(e, "Could not load the accounts"));
    }
  }, [routing.subProductId, type]);

  useEffect(() => {
    loadAssigned();
  }, [loadAssigned]);

  useEffect(() => {
    setPicked([]);
    loadOptions();
  }, [loadOptions]);

  // Accounts not on this routing; by default only those with no routing for this sub-product.
  const available = useMemo(
    () => options.filter((o) => o.routingId !== routing.id && (includeOther || o.routingId == null)),
    [options, includeOther, routing.id]
  );
  const unassignedCount = useMemo(() => options.filter((o) => o.routingId == null).length, [options]);

  const selectData = useMemo(
    () =>
      available.map((o) => ({
        value: o.id,
        label: `${o.name || o.id} (${o.id})${o.status && o.status !== "APPROVED" ? ` · ${o.status.toLowerCase()}` : ""}${
          o.routingName ? ` · on "${o.routingName}"` : ""
        }`,
      })),
    [available]
  );

  const shown = useMemo(() => {
    const q = search.trim().toLowerCase();
    return q ? assigned.filter((a) => `${a.name} ${a.id}`.toLowerCase().includes(q)) : assigned;
  }, [assigned, search]);

  const assign = async () => {
    if (picked.length === 0) return toast.error("Choose at least one account");
    const moving = available.filter((o) => picked.includes(o.id) && o.routingId != null).length;
    if (moving > 0 && !window.confirm(`${moving} of the chosen account(s) are on another routing for ${routing.subProductTitle}. Move them to "${routing.name}"?`)) return;
    setBusy(true);
    try {
      const res = await routingApi.assign(routing.id, picked.map((id) => ({ type, id })));
      toast.success(`${(res.added ?? 0) + (res.moved ?? 0)} account(s) assigned`);
      setPicked([]);
      await Promise.all([loadAssigned(), loadOptions()]);
    } catch (e) {
      toast.error(errorMessage(e, "Could not assign"));
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (checked.size === 0) return;
    if (!window.confirm(`Remove ${checked.size} account(s) from "${routing.name}"? They will go back to the default Vendor Routing for ${routing.subProductTitle}.`)) return;
    setBusy(true);
    try {
      const targets = assigned.filter((a) => checked.has(keyOf(a))).map((a) => ({ type: a.type, id: a.id }));
      await routingApi.unassign(routing.id, targets);
      toast.success(`${targets.length} account(s) removed`);
      setChecked(new Set());
      await Promise.all([loadAssigned(), loadOptions()]);
    } catch (e) {
      toast.error(errorMessage(e, "Could not remove"));
    } finally {
      setBusy(false);
    }
  };

  const toggle = (a: Assignment) =>
    setChecked((prev) => {
      const next = new Set(prev);
      if (next.has(keyOf(a))) next.delete(keyOf(a));
      else next.add(keyOf(a));
      return next;
    });

  const allShownChecked = shown.length > 0 && shown.every((a) => checked.has(keyOf(a)));

  return (
    <Modal
      opened
      onClose={onClose}
      size="xl"
      centered
      title={
        <div>
          <div className="text-lg font-bold">Accounts on "{routing.name}"</div>
          <div className="text-xs text-slate-500">{routing.subProductTitle}</div>
        </div>
      }
    >
      <div className="flex flex-col gap-5">
        <div className="rounded-lg border border-slate-200 p-4">
          <h3 className="mb-3 text-sm font-semibold text-slate-800">Add accounts</h3>
          <SegmentedControl
            fullWidth
            size="xs"
            value={type}
            onChange={setType}
            data={ACCOUNT_TYPES.map((t) => ({ value: t.value, label: t.label }))}
            className="mb-3"
          />
          <MultiSelect
            label={`${typeLabel(type)}s with no routing for ${routing.subProductTitle} (${unassignedCount})`}
            placeholder="Search and select…"
            data={selectData}
            value={picked}
            onChange={setPicked}
            searchable
            clearable
            limit={200}
            maxDropdownHeight={260}
            nothingFoundMessage="No account found"
          />
          <Checkbox
            className="mt-2"
            size="xs"
            label="Also show accounts on another routing (assigning moves them here)"
            checked={includeOther}
            onChange={(e) => setIncludeOther(e.currentTarget.checked)}
          />
          <div className="mt-3 flex flex-wrap gap-2">
            <Button size="xs" variant="default" disabled={available.length === 0} onClick={() => setPicked(available.map((o) => o.id))}>
              Select all {available.length}
            </Button>
            <Button size="xs" variant="default" disabled={picked.length === 0} onClick={() => setPicked([])}>
              Clear
            </Button>
            <Button size="xs" color="teal" className="ml-auto" loading={busy} disabled={picked.length === 0} onClick={assign}>
              Assign {picked.length || ""}
            </Button>
          </div>
        </div>

        <div>
          <div className="mb-2 flex flex-wrap items-center gap-3">
            <h3 className="text-sm font-semibold text-slate-800">Assigned ({assigned.length})</h3>
            <TextInput
              size="xs"
              leftSection={<IconSearch size={14} />}
              value={search}
              onChange={(e) => setSearch(e.currentTarget.value)}
              placeholder="Search…"
              className="max-w-xs flex-1"
            />
            <Button size="xs" variant="outline" color="red" className="ml-auto" leftSection={<IconTrash size={14} />} disabled={busy || checked.size === 0} onClick={remove}>
              Remove {checked.size || ""}
            </Button>
          </div>
          <div className="max-h-72 overflow-y-auto rounded-lg border border-slate-200">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-slate-50 text-[11px] uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="w-10 px-3 py-2 text-left">
                    <Checkbox
                      size="xs"
                      checked={allShownChecked}
                      onChange={() =>
                        setChecked((prev) => {
                          const next = new Set(prev);
                          shown.forEach((a) => (allShownChecked ? next.delete(keyOf(a)) : next.add(keyOf(a))));
                          return next;
                        })
                      }
                      aria-label="Select all shown"
                    />
                  </th>
                  <th className="px-3 py-2 text-left">Account</th>
                  <th className="px-3 py-2 text-left">Type</th>
                  <th className="px-3 py-2 text-left">Id</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {shown.length === 0 && (
                  <tr>
                    <td colSpan={4} className="px-3 py-6 text-center text-slate-400">
                      No accounts on this routing yet
                    </td>
                  </tr>
                )}
                {shown.map((a) => (
                  <tr key={keyOf(a)} className="hover:bg-slate-50">
                    <td className="px-3 py-2">
                      <Checkbox size="xs" checked={checked.has(keyOf(a))} onChange={() => toggle(a)} aria-label={`Select ${a.id}`} />
                    </td>
                    <td className="px-3 py-2 font-medium text-slate-800">{a.name}</td>
                    <td className="px-3 py-2 text-slate-500">{typeLabel(a.type)}</td>
                    <td className="px-3 py-2 text-slate-500">{a.id}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </Modal>
  );
};

export default AssignmentsModal;
