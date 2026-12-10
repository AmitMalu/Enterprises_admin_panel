import { useCallback, useEffect, useState } from "react";
import { Tooltip } from "@mantine/core";
import { IconAlertTriangle, IconCircleCheck, IconShieldCheck, IconShieldExclamation } from "@tabler/icons-react";
import { useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import BreadCrumb from "../../Components/Molecules/BreadCrumb";
import AlertsPanel from "./AlertsPanel";
import { ALERTS_CHANGED_EVENT, Dashboard, errorMessage, formatDateTime, money, monitoringApi, Severity, typeLabel } from "./monitoringApi";

const card = "rounded-xl border border-slate-200 bg-white shadow-sm";
const SEVERITIES: { key: Severity; label: string; tone: string }[] = [
  { key: "CRITICAL", label: "Critical", tone: "text-rose-700 bg-rose-50 ring-rose-200" },
  { key: "HIGH", label: "High", tone: "text-rose-600 bg-rose-50/60 ring-rose-100" },
  { key: "MEDIUM", label: "Medium", tone: "text-amber-700 bg-amber-50 ring-amber-200" },
  { key: "LOW", label: "Low", tone: "text-sky-700 bg-sky-50 ring-sky-200" },
];

const shortTable = (t: string) =>
  t.replace("_transaction_details", "").replace("super_distributor", "SD").replace("white_label", "WL").replace(/_/g, " ");

/** Monitoring > Dashboard: what needs review now, the last 24 hours, and the alerts queue. */
const MonitoringDashboardPage = () => {
  const navigate = useNavigate();
  const [d, setD] = useState<Dashboard | null>(null);

  const load = useCallback(async () => {
    try {
      setD(await monitoringApi.dashboard());
    } catch (e) {
      toast.error(errorMessage(e, "Could not load the monitoring dashboard"));
    }
  }, []);

  useEffect(() => {
    load();
    const t = window.setInterval(load, 60_000);
    window.addEventListener(ALERTS_CHANGED_EVENT, load);
    return () => {
      window.clearInterval(t);
      window.removeEventListener(ALERTS_CHANGED_EVENT, load);
    };
  }, [load]);

  const scannerErrors = d?.scanner.filter((s) => s.lastError) ?? [];
  const failRate = d && d.last24hTotal ? Math.round((d.last24hFailed / d.last24hTotal) * 100) : 0;

  return (
    <div className="flex flex-col gap-4 pb-8">
      <div>
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
            <IconShieldExclamation size={22} />
          </span>
          <div>
            <h1 className="text-xl font-bold text-slate-900">Transaction Monitoring</h1>
            <p className="text-sm text-slate-500">
              Unusual activity across every product, flagged by the monitoring rules for review. Alerts never stop or change a transaction.
            </p>
          </div>
        </div>
        <div className="mt-2">
          <BreadCrumb type="Dashboard" text="Monitoring" />
        </div>
      </div>

      {d && !d.enabled && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Monitoring is switched off on the server (monitoring.enabled=false). No new transactions are being checked.
        </div>
      )}
      {scannerErrors.length > 0 && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Monitoring could not read {scannerErrors.length} table(s) on its last run:{" "}
          {scannerErrors.map((s) => shortTable(s.sourceTable)).join(", ")}. Transactions are not affected.
        </div>
      )}

      {/* needs review */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-[1.2fr_2fr]">
        <div className={`${card} flex items-center gap-4 px-5 py-4 ${d && d.openTotal > 0 ? "border-rose-200" : ""}`}>
          <span
            className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${
              d && d.openTotal > 0 ? "bg-rose-50 text-rose-600" : "bg-emerald-50 text-emerald-600"
            }`}
          >
            {d && d.openTotal > 0 ? <IconAlertTriangle size={26} /> : <IconShieldCheck size={26} />}
          </span>
          <div>
            <div className="text-xs font-medium text-slate-500">Alerts that need review</div>
            <div className={`text-3xl font-bold ${d && d.openTotal > 0 ? "text-rose-600" : "text-emerald-600"}`}>{d ? d.openTotal : "–"}</div>
            <div className="text-xs text-slate-400">{d ? `${d.activeRules} rule(s) on · checked ${formatDateTime(d.lastSweepAt)}` : ""}</div>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {SEVERITIES.map((s) => (
            <div key={s.key} className={`${card} px-4 py-3`}>
              <div className="text-xs text-slate-500">{s.label}</div>
              <div className={`mt-1 inline-block rounded-lg px-2 text-2xl font-bold ring-1 ${s.tone}`}>{d ? d.openBySeverity[s.key] ?? 0 : "–"}</div>
            </div>
          ))}
        </div>
      </div>

      {/* last 24 hours */}
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-[2fr_1fr]">
        <div className={`${card} overflow-hidden`}>
          <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-100 px-4 py-3">
            <h2 className="text-base font-semibold text-slate-900">Last 24 hours by product</h2>
            {d && (
              <span className="text-xs text-slate-500">
                {d.last24hTotal.toLocaleString("en-IN")} transactions · {money(d.last24hAmount)} not failed ·{" "}
                <span className={failRate >= 10 ? "font-semibold text-rose-600" : ""}>{failRate}% failed</span> · {d.last24hPending} pending
              </span>
            )}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-sm">
              <thead className="bg-slate-50 text-[11px] uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-2 text-left font-semibold">Product</th>
                  <th className="px-4 py-2 text-right font-semibold">Total</th>
                  <th className="px-4 py-2 text-right font-semibold">Success</th>
                  <th className="px-4 py-2 text-right font-semibold">Failed</th>
                  <th className="px-4 py-2 text-right font-semibold">Pending</th>
                  <th className="px-4 py-2 text-right font-semibold">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(!d || d.last24hByProduct.length === 0) && (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                      {d ? "No transactions in the last 24 hours." : "Loading…"}
                    </td>
                  </tr>
                )}
                {d?.last24hByProduct.map((p) => {
                  const rate = p.total ? Math.round((p.failed / p.total) * 100) : 0;
                  return (
                    <tr key={(p.subProductId ?? "") + p.title}>
                      <td className="px-4 py-2 font-medium text-slate-800">{p.title || "-"}</td>
                      <td className="px-4 py-2 text-right">{p.total.toLocaleString("en-IN")}</td>
                      <td className="px-4 py-2 text-right text-emerald-700">{p.success.toLocaleString("en-IN")}</td>
                      <td className={`px-4 py-2 text-right ${rate >= 10 ? "font-semibold text-rose-600" : "text-slate-600"}`}>
                        {p.failed.toLocaleString("en-IN")}
                        {p.failed > 0 && <span className="ml-1 text-xs text-slate-400">({rate}%)</span>}
                      </td>
                      <td className={`px-4 py-2 text-right ${p.pending ? "text-amber-600" : "text-slate-400"}`}>{p.pending.toLocaleString("en-IN")}</td>
                      <td className="px-4 py-2 text-right text-slate-700">{money(p.amount)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        <div className="flex flex-col gap-3">
          <div className={`${card} overflow-hidden`}>
            <div className="border-b border-slate-100 px-4 py-3">
              <h2 className="text-base font-semibold text-slate-900">Most open alerts</h2>
            </div>
            <ul className="divide-y divide-slate-100">
              {(!d || d.topAccounts.length === 0) && (
                <li className="flex items-center gap-2 px-4 py-6 text-sm text-slate-400">
                  <IconCircleCheck size={16} className="text-emerald-500" /> {d ? "No account has an open alert." : "Loading…"}
                </li>
              )}
              {d?.topAccounts.map((a) => (
                <li key={a.accountType + a.accountId} className="flex items-center justify-between gap-2 px-4 py-2.5">
                  <div className="min-w-0">
                    <div className="truncate text-sm font-medium text-slate-900">{a.accountName || a.accountId}</div>
                    <div className="text-xs text-slate-400">
                      {typeLabel(a.accountType)} · {a.accountId}
                    </div>
                  </div>
                  <span className="rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-700 ring-1 ring-rose-200">{a.openAlerts}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className={`${card} px-4 py-3`}>
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900">Scanner</h2>
              <button type="button" className="text-xs font-medium text-teal-700 hover:underline" onClick={() => navigate("/monitoring/rules")}>
                Manage rules →
              </button>
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {d?.scanner.map((s) => (
                <Tooltip
                  key={s.sourceTable}
                  multiline
                  maw={320}
                  label={`${s.sourceTable}: last row ${s.lastId}, ${s.rowsAdded} transaction(s) read, last run ${formatDateTime(s.lastRunAt)}${
                    s.lastError ? `. Error: ${s.lastError}` : ""
                  }`}
                >
                  <span
                    className={`rounded-md px-2 py-0.5 text-[11px] font-medium capitalize ring-1 ${
                      s.lastError ? "bg-amber-50 text-amber-700 ring-amber-200" : "bg-emerald-50 text-emerald-700 ring-emerald-200"
                    }`}
                  >
                    {shortTable(s.sourceTable)}
                  </span>
                </Tooltip>
              ))}
              {d && d.scanner.length === 0 && <span className="text-xs text-slate-400">Starts within a minute of the server starting.</span>}
            </div>
          </div>
        </div>
      </div>

      <AlertsPanel onChanged={load} />
    </div>
  );
};

export default MonitoringDashboardPage;
