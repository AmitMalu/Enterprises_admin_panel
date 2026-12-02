import { useCallback, useEffect, useState } from "react";
import { Button, Select, Tooltip } from "@mantine/core";
import { IconEdit, IconPlus, IconTrash, IconUsers } from "@tabler/icons-react";
import { toast } from "react-toastify";
import { errorMessage, money, Routing, routingApi, RoutingVendor, SubProductOption } from "./routingApi";
import { card, EmptyRow, OnOffPill, subProductSelectData, td, th } from "./shared";
import RoutingFormModal from "./RoutingFormModal";
import AssignmentsModal from "./AssignmentsModal";

const limitText = (v: RoutingVendor) => {
  const parts: string[] = [];
  if (v.minAmount != null) parts.push(`Min ${money(v.minAmount)}`);
  if (v.maxAmount != null) parts.push(`Max ${money(v.maxAmount)}`);
  if (v.dailyTransactionLimit != null) parts.push(`Daily ${v.dailyTransactionLimit} txns`);
  if (v.dailyAmountLimit != null) parts.push(`Daily ${money(v.dailyAmountLimit)}`);
  if (v.monthlyTransactionLimit != null) parts.push(`Monthly ${v.monthlyTransactionLimit} txns`);
  if (v.monthlyAmountLimit != null) parts.push(`Monthly ${money(v.monthlyAmountLimit)}`);
  if (v.yearlyTransactionLimit != null) parts.push(`Yearly ${v.yearlyTransactionLimit} txns`);
  if (v.yearlyAmountLimit != null) parts.push(`Yearly ${money(v.yearlyAmountLimit)}`);
  return parts.length ? parts.join(" · ") : "No limits";
};

const RoutingsTab = ({ subProducts }: { subProducts: SubProductOption[] }) => {
  const [filter, setFilter] = useState<string | null>(null);
  const [rows, setRows] = useState<Routing[]>([]);
  const [loading, setLoading] = useState(false);
  const [editing, setEditing] = useState<Routing | "new" | null>(null);
  const [managing, setManaging] = useState<Routing | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setRows(await routingApi.list(filter ?? undefined));
    } catch (e) {
      toast.error(errorMessage(e, "Could not load the routings"));
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => {
    load();
  }, [load]);

  const toggleStatus = async (r: Routing) => {
    const next = !r.status;
    if (!next && !window.confirm(`Switch off "${r.name}"? Its ${r.assignedCount} account(s) will go back to the default Vendor Routing for ${r.subProductTitle}.`)) return;
    try {
      await routingApi.setStatus(r.id, next);
      toast.success(`"${r.name}" is ${next ? "on" : "off"}`);
      load();
    } catch (e) {
      toast.error(errorMessage(e, "Could not change the status"));
    }
  };

  const remove = async (r: Routing) => {
    if (!window.confirm(`Delete the routing "${r.name}"? This cannot be undone.`)) return;
    try {
      await routingApi.remove(r.id);
      toast.success("Routing deleted");
      load();
    } catch (e) {
      toast.error(errorMessage(e, "Could not delete"));
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <Select
          label="Sub-product"
          placeholder="All sub-products"
          data={subProductSelectData(subProducts)}
          value={filter}
          onChange={setFilter}
          clearable
          searchable
          className="w-full sm:w-96"
        />
        <Button leftSection={<IconPlus size={16} />} color="teal" onClick={() => setEditing("new")}>
          Add Routing
        </Button>
      </div>

      <div className={`${card} overflow-x-auto`}>
        <table className="w-full min-w-[900px]">
          <thead className="border-b border-slate-200 bg-slate-50">
            <tr>
              <th className={th}>Routing</th>
              <th className={th}>Sub-product</th>
              <th className={th}>Vendors, in order</th>
              <th className={th}>Retries</th>
              <th className={th}>Accounts</th>
              <th className={th}>Status</th>
              <th className={`${th} text-right`}>Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.length === 0 && (
              <EmptyRow cols={7} text={loading ? "Loading…" : "No routings yet. Link vendors in the Product Vendors tab, then press Add Routing."} />
            )}
            {rows.map((r) => (
              <tr key={r.id} className="hover:bg-slate-50/60">
                <td className={`${td} font-semibold text-slate-900`}>{r.name}</td>
                <td className={td}>
                  <div>{r.subProductTitle}</div>
                  <div className="text-xs text-slate-400">{r.productName}</div>
                </td>
                <td className={td}>
                  <div className="flex flex-wrap gap-1.5">
                    {r.vendors.map((v) => (
                      <Tooltip key={v.vendorId} label={limitText(v)} withArrow multiline maw={320}>
                        <span
                          className={`rounded-md px-2 py-0.5 text-xs font-medium ring-1 ${
                            v.enabled && v.vendorActive
                              ? "bg-sky-50 text-sky-700 ring-sky-200"
                              : "bg-slate-100 text-slate-400 line-through ring-slate-200"
                          }`}
                        >
                          {v.priority}. {v.vendorName}
                        </span>
                      </Tooltip>
                    ))}
                  </div>
                </td>
                <td className={td}>
                  {r.retryCount} × {r.retryWaitSeconds}s
                </td>
                <td className={td}>
                  <button
                    type="button"
                    onClick={() => setManaging(r)}
                    className="flex items-center gap-1 rounded-md border border-slate-300 px-2 py-1 text-xs text-slate-700 hover:border-teal-400 hover:bg-teal-50"
                  >
                    <IconUsers size={14} /> {r.assignedCount} · Manage
                  </button>
                </td>
                <td className={td}>
                  <OnOffPill on={r.status} onClick={() => toggleStatus(r)} title="Click to switch" />
                </td>
                <td className={`${td} text-right`}>
                  <div className="flex justify-end gap-2">
                    <Tooltip label="Edit">
                      <button type="button" onClick={() => setEditing(r)} className="text-teal-600 hover:text-teal-800" aria-label="Edit routing">
                        <IconEdit size={18} />
                      </button>
                    </Tooltip>
                    <Tooltip label="Delete">
                      <button type="button" onClick={() => remove(r)} className="text-rose-500 hover:text-rose-700" aria-label="Delete routing">
                        <IconTrash size={18} />
                      </button>
                    </Tooltip>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {editing && (
        <RoutingFormModal
          routing={editing === "new" ? null : editing}
          subProducts={subProducts}
          defaultSubProduct={filter}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            load();
          }}
        />
      )}
      {managing && (
        <AssignmentsModal
          routing={managing}
          onClose={() => {
            setManaging(null);
            load();
          }}
        />
      )}
    </div>
  );
};

export default RoutingsTab;
