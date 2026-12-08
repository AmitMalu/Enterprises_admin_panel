import { useCallback, useEffect, useMemo, useState } from "react";
import { Button, Checkbox, Modal, MultiSelect, SegmentedControl, Tooltip } from "@mantine/core";
import { IconRefresh, IconWand } from "@tabler/icons-react";
import { toast } from "react-toastify";
import { ACCOUNT_TYPES, CoverageRow, errorMessage, routingApi, SeedResult, typeLabel } from "./routingApi";
import { card, EmptyRow, td, th } from "./shared";
import UnassignedModal from "./UnassignedModal";

const TYPES = ["RT", "DT", "PT", "SD", "WL"];
const missingOf = (r: CoverageRow) => r.counts.reduce((s, c) => s + (c.total - c.withRouting), 0);
/** Wallet functions (fund request, transfers, reversals) have no vendor and no routing: they never need one. */
const vendorBased = (r: CoverageRow) => r.defaultVendors.length > 0 || r.routings > 0;

/**
 * Set Up & Coverage: who has no routing yet, and a one-click "Default" routing per sub-product that copies the old
 * Vendor Routing master (same vendors, same order, no limits) and assigns every account that has no routing.
 */
const SetupTab = () => {
  const [rows, setRows] = useState<CoverageRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [view, setView] = useState("gaps");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [types, setTypes] = useState<string[]>(TYPES);
  const [preview, setPreview] = useState<SeedResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [opened, setOpened] = useState<{ row: CoverageRow; type: string } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setRows(await routingApi.coverage());
    } catch (e) {
      toast.error(errorMessage(e, "Could not load the coverage"));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const shown = useMemo(() => {
    if (view === "gaps") return rows.filter((r) => r.active && vendorBased(r) && missingOf(r) > 0);
    if (view === "active") return rows.filter((r) => r.active && vendorBased(r));
    return rows;
  }, [rows, view]);

  const seedable = (r: CoverageRow) => r.defaultVendors.some((v) => !v.endsWith("(inactive)"));
  const selectable = shown.filter(seedable);
  const allChecked = selectable.length > 0 && selectable.every((r) => selected.has(r.subProductId));
  const toggleAll = () => {
    const next = new Set(selected);
    if (allChecked) selectable.forEach((r) => next.delete(r.subProductId));
    else selectable.forEach((r) => next.add(r.subProductId));
    setSelected(next);
  };
  const toggle = (id: string) => {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelected(next);
  };

  const totals = useMemo(() => {
    const active = rows.filter((r) => r.active && vendorBased(r));
    return {
      subProducts: active.length,
      withGaps: active.filter((r) => missingOf(r) > 0).length,
      missing: active.reduce((s, r) => s + missingOf(r), 0),
    };
  }, [rows]);

  const runPreview = async () => {
    if (selected.size === 0 || types.length === 0) return;
    setBusy(true);
    try {
      setPreview(await routingApi.seedDefaults(true, [...selected], types));
    } catch (e) {
      toast.error(errorMessage(e, "Could not prepare the preview"));
    } finally {
      setBusy(false);
    }
  };

  const apply = async () => {
    if (!window.confirm("Save these default routings and assignments now?")) return;
    setBusy(true);
    try {
      const r = await routingApi.seedDefaults(false, [...selected], types);
      toast.success(`Done: ${r.routingsCreated} routing(s) created, ${r.accountsAssigned} account(s) assigned, ${r.linksCreated} vendor link(s) added`);
      setPreview(null);
      setSelected(new Set());
      load();
    } catch (e) {
      toast.error(errorMessage(e, "Could not save"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className={`${card} px-4 py-3`}>
          <div className="text-xs text-slate-500">Active sub-products that use a vendor</div>
          <div className="text-2xl font-bold text-slate-900">{totals.subProducts}</div>
        </div>
        <div className={`${card} px-4 py-3`}>
          <div className="text-xs text-slate-500">Sub-products with accounts missing a routing</div>
          <div className={`text-2xl font-bold ${totals.withGaps ? "text-amber-600" : "text-emerald-600"}`}>{totals.withGaps}</div>
        </div>
        <div className={`${card} px-4 py-3`}>
          <div className="text-xs text-slate-500">Account-and-sub-product pairs with no routing</div>
          <div className={`text-2xl font-bold ${totals.missing ? "text-amber-600" : "text-emerald-600"}`}>
            {totals.missing.toLocaleString("en-IN")}
          </div>
        </div>
      </div>

      <div className={`${card} flex flex-col gap-3 px-4 py-4`}>
        <div className="flex items-start gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-teal-50 text-teal-600">
            <IconWand size={20} />
          </span>
          <div className="text-sm text-slate-600">
            <div className="font-semibold text-slate-900">Set up defaults</div>
            Tick the sub-products below. For each one this links the vendors of the <b>Vendor Routing</b> master, creates
            a routing named <b>"&lt;sub-product&gt; - Default"</b> with the same vendors in the same order and no limits,
            and assigns every account that has no routing yet. Existing routings and assignments are not changed. You
            see a preview first; nothing is saved until you press Save.
          </div>
        </div>
        <div className="flex flex-wrap items-end gap-3">
          <MultiSelect
            label="Account types to assign"
            data={ACCOUNT_TYPES}
            value={types}
            onChange={setTypes}
            className="min-w-[280px] flex-1"
          />
          <Button
            color="teal"
            leftSection={<IconWand size={16} />}
            onClick={runPreview}
            loading={busy && !preview}
            disabled={selected.size === 0 || types.length === 0}
          >
            Preview for {selected.size} sub-product(s)
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <SegmentedControl
          value={view}
          onChange={setView}
          data={[
            { value: "gaps", label: "Missing a routing" },
            { value: "active", label: "All active" },
            { value: "all", label: "All (incl. wallet functions)" },
          ]}
        />
        <Button variant="default" leftSection={<IconRefresh size={16} />} onClick={load} loading={loading}>
          Refresh
        </Button>
      </div>

      <div className={`${card} overflow-x-auto`}>
        <table className="w-full min-w-[1000px]">
          <thead className="border-b border-slate-200 bg-slate-50">
            <tr>
              <th className={`${th} w-10`}>
                <Checkbox checked={allChecked} onChange={toggleAll} disabled={selectable.length === 0} aria-label="Select all" />
              </th>
              <th className={th}>Sub-product</th>
              <th className={th}>Default vendors (master)</th>
              <th className={th}>Routings</th>
              {TYPES.map((t) => (
                <th key={t} className={`${th} text-center`}>
                  {typeLabel(t)}s
                  <div className="font-normal normal-case text-slate-400">no routing / total</div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {shown.length === 0 && (
              <EmptyRow
                cols={4 + TYPES.length}
                text={loading ? "Loading…" : view === "gaps" ? "Every account of every active sub-product has a routing." : "No sub-products."}
              />
            )}
            {shown.map((r) => (
              <tr key={r.subProductId} className="hover:bg-slate-50/60">
                <td className={td}>
                  <Tooltip label="No active vendor in the Vendor Routing master" disabled={seedable(r)}>
                    <span>
                      <Checkbox
                        checked={selected.has(r.subProductId)}
                        onChange={() => toggle(r.subProductId)}
                        disabled={!seedable(r)}
                        aria-label={`Select ${r.subProductTitle}`}
                      />
                    </span>
                  </Tooltip>
                </td>
                <td className={td}>
                  <div className="font-medium text-slate-900">
                    {r.subProductTitle} <span className="text-xs text-slate-400">({r.subProductId})</span>
                  </div>
                  <div className="text-xs text-slate-400">
                    {r.productName}
                    {r.active ? "" : " · inactive"}
                  </div>
                </td>
                <td className={td}>
                  {r.defaultVendors.length ? (
                    <span className="text-xs">{r.defaultVendors.map((v, i) => `${i + 1}. ${v}`).join("  ")}</span>
                  ) : (
                    <span className="text-xs text-slate-400">No vendor (wallet function)</span>
                  )}
                </td>
                <td className={td}>{r.routings}</td>
                {TYPES.map((t) => {
                  const c = r.counts.find((x) => x.type === t);
                  if (!c || c.total === 0) {
                    return (
                      <td key={t} className={`${td} text-center text-xs text-slate-300`}>
                        -
                      </td>
                    );
                  }
                  const missing = c.total - c.withRouting;
                  return (
                    <td key={t} className={`${td} text-center`}>
                      <button
                        type="button"
                        onClick={() => setOpened({ row: r, type: t })}
                        title="Show the accounts with no routing"
                        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ${
                          missing
                            ? "bg-amber-50 text-amber-700 ring-amber-200 hover:bg-amber-100"
                            : "bg-emerald-50 text-emerald-700 ring-emerald-200 hover:bg-emerald-100"
                        }`}
                      >
                        {missing} / {c.total}
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {preview && (
        <Modal opened onClose={() => setPreview(null)} size="xl" title={<span className="font-semibold">Preview: set up defaults</span>}>
          <div className="flex flex-col gap-3">
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded-lg bg-slate-50 px-3 py-2">
                <div className="text-xl font-bold text-slate-900">{preview.routingsCreated}</div>
                <div className="text-xs text-slate-500">routings to create</div>
              </div>
              <div className="rounded-lg bg-slate-50 px-3 py-2">
                <div className="text-xl font-bold text-slate-900">{preview.accountsAssigned.toLocaleString("en-IN")}</div>
                <div className="text-xs text-slate-500">accounts to assign</div>
              </div>
              <div className="rounded-lg bg-slate-50 px-3 py-2">
                <div className="text-xl font-bold text-slate-900">{preview.linksCreated}</div>
                <div className="text-xs text-slate-500">vendor links to add</div>
              </div>
            </div>
            <ul className="max-h-[45vh] list-disc overflow-y-auto rounded-lg border border-slate-200 py-2 pl-8 pr-3 text-sm text-slate-700">
              {preview.lines.map((l, i) => (
                <li key={i} className="py-0.5">
                  {l}
                </li>
              ))}
            </ul>
            <div className="rounded-lg border border-sky-200 bg-sky-50 px-3 py-2 text-xs text-sky-900">
              With the same vendors in the same order, these accounts keep getting the same vendor as today. Transactions
              follow routings only when the Routing Engine is on.
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="default" onClick={() => setPreview(null)}>
                Cancel
              </Button>
              <Button
                color="teal"
                onClick={apply}
                loading={busy}
                disabled={preview.routingsCreated + preview.accountsAssigned + preview.linksCreated === 0}
              >
                Save
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {opened && (
        <UnassignedModal
          row={opened.row}
          type={opened.type}
          onClose={(changed) => {
            setOpened(null);
            if (changed) load();
          }}
        />
      )}
    </div>
  );
};

export default SetupTab;
