import { useEffect, useMemo, useState } from "react";
import { Button, Checkbox, Modal, Select, TextInput } from "@mantine/core";
import { IconSearch } from "@tabler/icons-react";
import { toast } from "react-toastify";
import { AccountOption, CoverageRow, errorMessage, Routing, routingApi, typeLabel } from "./routingApi";

/**
 * The accounts of one type that have no routing for a sub-product (they use the default Vendor Routing),
 * with a quick way to assign them to one of the sub-product's routings.
 */
const UnassignedModal = ({ row, type, onClose }: { row: CoverageRow; type: string; onClose: (changed: boolean) => void }) => {
  const [accounts, setAccounts] = useState<AccountOption[]>([]);
  const [routings, setRoutings] = useState<Routing[]>([]);
  const [routingId, setRoutingId] = useState<string | null>(null);
  const [checked, setChecked] = useState<Set<string>>(new Set());
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [changed, setChanged] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const [a, r] = await Promise.all([routingApi.unassigned(row.subProductId, type), routingApi.list(row.subProductId)]);
      setAccounts(a);
      setRoutings(r);
      setChecked(new Set());
      if (!routingId) {
        const preferred = r.find((x) => x.status && x.name.toLowerCase().endsWith(" - default")) ?? r.find((x) => x.status);
        if (preferred) setRoutingId(String(preferred.id));
      }
    } catch (e) {
      toast.error(errorMessage(e, "Could not load the accounts"));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [row.subProductId, type]);

  const shown = useMemo(() => {
    const q = search.trim().toLowerCase();
    return q ? accounts.filter((a) => a.id.toLowerCase().includes(q) || (a.name || "").toLowerCase().includes(q)) : accounts;
  }, [accounts, search]);

  const allShownChecked = shown.length > 0 && shown.every((a) => checked.has(a.id));
  const toggleAll = () => {
    const next = new Set(checked);
    if (allShownChecked) shown.forEach((a) => next.delete(a.id));
    else shown.forEach((a) => next.add(a.id));
    setChecked(next);
  };
  const toggle = (id: string) => {
    const next = new Set(checked);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setChecked(next);
  };

  const assign = async () => {
    const target = routings.find((r) => String(r.id) === routingId);
    if (!target || checked.size === 0) return;
    if (!window.confirm(`Assign ${checked.size} ${typeLabel(type).toLowerCase()}(s) to "${target.name}"?`)) return;
    setBusy(true);
    try {
      const res = await routingApi.assign(target.id, [...checked].map((id) => ({ type, id })));
      toast.success(`${res.added ?? 0} account(s) assigned to "${target.name}"`);
      setChanged(true);
      await load();
    } catch (e) {
      toast.error(errorMessage(e, "Could not assign"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      opened
      onClose={() => onClose(changed)}
      size="lg"
      title={
        <div>
          <div className="font-semibold text-slate-900">
            {typeLabel(type)}s with no routing · {row.subProductTitle}
          </div>
          <div className="text-xs text-slate-500">
            These accounts use the default Vendor Routing{row.defaultVendors.length ? ` (${row.defaultVendors.join(" > ")})` : ""}.
          </div>
        </div>
      }
    >
      <div className="flex flex-col gap-3">
        {routings.length === 0 ? (
          <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
            This sub-product has no routing yet. Use <b>Set up defaults</b> or create one in the Routings tab first.
          </div>
        ) : (
          <div className="flex flex-wrap items-end gap-2">
            <Select
              label="Assign the selected accounts to"
              data={routings.map((r) => ({ value: String(r.id), label: `${r.name}${r.status ? "" : " (off)"}` }))}
              value={routingId}
              onChange={setRoutingId}
              className="min-w-[240px] flex-1"
            />
            <Button color="teal" onClick={assign} loading={busy} disabled={!routingId || checked.size === 0}>
              Assign {checked.size || ""}
            </Button>
          </div>
        )}

        <TextInput
          leftSection={<IconSearch size={16} />}
          placeholder="Search by id or name"
          value={search}
          onChange={(e) => setSearch(e.currentTarget.value)}
        />

        <div className="max-h-[50vh] overflow-y-auto rounded-lg border border-slate-200">
          <table className="w-full text-sm">
            <thead className="sticky top-0 bg-slate-50">
              <tr>
                <th className="w-10 px-3 py-2">
                  <Checkbox checked={allShownChecked} onChange={toggleAll} disabled={shown.length === 0} aria-label="Select all" />
                </th>
                <th className="px-3 py-2 text-left text-[11px] font-semibold uppercase text-slate-500">Id</th>
                <th className="px-3 py-2 text-left text-[11px] font-semibold uppercase text-slate-500">Name</th>
                <th className="px-3 py-2 text-left text-[11px] font-semibold uppercase text-slate-500">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {shown.length === 0 && (
                <tr>
                  <td colSpan={4} className="px-3 py-8 text-center text-slate-400">
                    {loading ? "Loading…" : accounts.length === 0 ? "Every account has a routing." : "No match."}
                  </td>
                </tr>
              )}
              {shown.map((a) => (
                <tr key={a.id} className="cursor-pointer hover:bg-slate-50" onClick={() => toggle(a.id)}>
                  <td className="px-3 py-2" onClick={(e) => e.stopPropagation()}>
                    <Checkbox checked={checked.has(a.id)} onChange={() => toggle(a.id)} aria-label={`Select ${a.id}`} />
                  </td>
                  <td className="px-3 py-2 font-mono text-xs">{a.id}</td>
                  <td className="px-3 py-2">{a.name || "-"}</td>
                  <td className="px-3 py-2 text-xs text-slate-500">{a.status || "-"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="text-xs text-slate-500">
          {accounts.length} account(s) with no routing{search ? ` · ${shown.length} shown` : ""}
        </div>
      </div>
    </Modal>
  );
};

export default UnassignedModal;
