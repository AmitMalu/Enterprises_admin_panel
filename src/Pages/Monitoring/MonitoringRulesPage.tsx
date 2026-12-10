import { useCallback, useEffect, useMemo, useState } from "react";
import { Button, Tooltip } from "@mantine/core";
import { IconAdjustments, IconEdit, IconPlus, IconTrash } from "@tabler/icons-react";
import { toast } from "react-toastify";
import BreadCrumb from "../../Components/Molecules/BreadCrumb";
import RuleFormModal from "./RuleFormModal";
import { errorMessage, formatDateTime, Meta, monitoringApi, Pill, Rule, SEVERITY_STYLE, typeLabel } from "./monitoringApi";

const card = "rounded-xl border border-slate-200 bg-white shadow-sm";
const th = "px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wide text-slate-500";
const td = "px-4 py-3 align-middle text-sm text-slate-700";

/** Monitoring > Rules: what is flagged, at what severity. Changes apply from the next check (within a minute). */
const MonitoringRulesPage = () => {
  const [rules, setRules] = useState<Rule[]>([]);
  const [meta, setMeta] = useState<Meta | null>(null);
  const [loading, setLoading] = useState(false);
  const [editing, setEditing] = useState<Rule | "new" | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [r, m] = await Promise.all([monitoringApi.rules(), monitoringApi.meta()]);
      setRules(r);
      setMeta(m);
    } catch (e) {
      toast.error(errorMessage(e, "Could not load the rules"));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const typeName = useMemo(() => Object.fromEntries((meta?.ruleTypes ?? []).map((t) => [t.type, t.label])), [meta]);
  const spName = useMemo(() => Object.fromEntries((meta?.subProducts ?? []).map((s) => [s.value, s.label])), [meta]);

  const toggle = async (r: Rule) => {
    try {
      await monitoringApi.setRuleActive(r.id, !r.active);
      toast.success(`"${r.name}" is ${r.active ? "off" : "on"}`);
      load();
    } catch (e) {
      toast.error(errorMessage(e, "Could not change the rule"));
    }
  };

  const remove = async (r: Rule) => {
    if (!window.confirm(`Delete the rule "${r.name}"? Its past alerts are kept. To pause it instead, switch it off.`)) return;
    try {
      await monitoringApi.deleteRule(r.id);
      toast.success("Rule deleted");
      load();
    } catch (e) {
      toast.error(errorMessage(e, "Could not delete"));
    }
  };

  return (
    <div className="flex flex-col gap-4 pb-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-teal-600">
              <IconAdjustments size={22} />
            </span>
            <div>
              <h1 className="text-xl font-bold text-slate-900">Monitoring Rules</h1>
              <p className="text-sm text-slate-500">What gets flagged for review. Changes apply from the next check, within a minute.</p>
            </div>
          </div>
          <div className="mt-2">
            <BreadCrumb type="Rules" text="Monitoring" />
          </div>
        </div>
        <Button color="teal" leftSection={<IconPlus size={16} />} onClick={() => setEditing("new")} disabled={!meta}>
          Add rule
        </Button>
      </div>

      <div className={`${card} overflow-x-auto`}>
        <table className="w-full min-w-[900px]">
          <thead className="border-b border-slate-200 bg-slate-50">
            <tr>
              <th className={th}>Rule</th>
              <th className={th}>Type</th>
              <th className={th}>Alerts when</th>
              <th className={th}>Applies to</th>
              <th className={th}>Severity</th>
              <th className={th}>Status</th>
              <th className={`${th} text-right`}>Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rules.length === 0 && (
              <tr>
                <td colSpan={7} className="px-4 py-10 text-center text-sm text-slate-400">
                  {loading ? "Loading…" : "No rules yet. The default rules are created within a minute of the server starting."}
                </td>
              </tr>
            )}
            {rules.map((r) => (
              <tr key={r.id} className={`hover:bg-slate-50/60 ${r.active ? "" : "opacity-60"}`}>
                <td className={td}>
                  <div className="font-semibold text-slate-900">{r.name}</div>
                  {r.description && <div className="max-w-[280px] text-xs text-slate-400">{r.description}</div>}
                </td>
                <td className={td}>{typeName[r.ruleType] ?? r.ruleType}</td>
                <td className={`${td} font-medium`}>{r.summary}</td>
                <td className={`${td} text-xs`}>
                  <div>{r.subProducts.length ? r.subProducts.map((s) => spName[s] ?? s).join(", ") : "All products"}</div>
                  <div className="text-slate-400">{r.accountTypes.length ? r.accountTypes.map((t) => typeLabel(t)).join(", ") : "All account types"}</div>
                </td>
                <td className={td}>
                  <Pill text={r.severity[0] + r.severity.slice(1).toLowerCase()} className={SEVERITY_STYLE[r.severity]} />
                </td>
                <td className={td}>
                  <button
                    type="button"
                    onClick={() => toggle(r)}
                    title="Click to switch"
                    className={`rounded-full px-3 py-0.5 text-xs font-semibold ring-1 ${
                      r.active ? "bg-emerald-50 text-emerald-700 ring-emerald-200 hover:bg-emerald-100" : "bg-slate-100 text-slate-500 ring-slate-200 hover:bg-slate-200"
                    }`}
                  >
                    {r.active ? "On" : "Off"}
                  </button>
                </td>
                <td className={`${td} text-right`}>
                  <div className="flex items-center justify-end gap-2">
                    <span className="hidden text-[11px] text-slate-400 xl:inline">
                      {r.updatedBy ? `${r.updatedBy} · ${formatDateTime(r.updatedAt)}` : ""}
                    </span>
                    <Tooltip label="Edit">
                      <button type="button" onClick={() => setEditing(r)} className="text-teal-600 hover:text-teal-800" aria-label={`Edit ${r.name}`}>
                        <IconEdit size={18} />
                      </button>
                    </Tooltip>
                    <Tooltip label="Delete">
                      <button type="button" onClick={() => remove(r)} className="text-rose-500 hover:text-rose-700" aria-label={`Delete ${r.name}`}>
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

      {editing && meta && (
        <RuleFormModal
          rule={editing === "new" ? null : editing}
          meta={meta}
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

export default MonitoringRulesPage;
