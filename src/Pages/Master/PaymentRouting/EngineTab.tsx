import { useCallback, useEffect, useState } from "react";
import { Pagination } from "@mantine/core";
import { IconEngine, IconListDetails } from "@tabler/icons-react";
import { toast } from "react-toastify";
import { AttemptRow, errorMessage, formatDateTime, money, PageResult, routingApi, SwitchStatus } from "./routingApi";
import { card, EmptyRow, td, th } from "./shared";
import SwitchPanel from "./SwitchPanel";

const OPTIONS = [
  {
    value: "OFF" as const,
    label: "Off (default Vendor Routing)",
    help: "Every transaction uses the Vendor Routing master exactly as today. Safe choice; also the way back.",
  },
  {
    value: "PILOT" as const,
    label: "Only these accounts",
    help: "The listed accounts follow their routing. Everyone else stays on the default Vendor Routing.",
  },
  {
    value: "ON" as const,
    label: "Everyone",
    help: "Every account with a routing follows it. Accounts without a routing stay on the default Vendor Routing.",
  },
];

/** The Routing Engine switch and the list of vendor attempts. */
const EngineTab = () => {
  const [status, setStatus] = useState<SwitchStatus | null>(null);
  const [attempts, setAttempts] = useState<PageResult<AttemptRow> | null>(null);
  const [page, setPage] = useState(1);

  const loadStatus = useCallback(async () => {
    try {
      setStatus(await routingApi.engine());
    } catch (e) {
      toast.error(errorMessage(e, "Could not load the engine status"));
    }
  }, []);

  const loadAttempts = useCallback(async () => {
    try {
      setAttempts(await routingApi.attempts(page - 1));
    } catch (e) {
      toast.error(errorMessage(e, "Could not load the attempts"));
    }
  }, [page]);

  useEffect(() => {
    loadStatus();
  }, [loadStatus]);

  useEffect(() => {
    loadAttempts();
  }, [loadAttempts]);

  const listOf = useCallback((s: SwitchStatus) => s.pilotAccounts ?? [], []);

  return (
    <div className="flex flex-col gap-4">
      <SwitchPanel
        title="Routing Engine"
        icon={<IconEngine size={18} className="text-teal-600" />}
        options={OPTIONS}
        pilotLabel="Pilot accounts"
        status={status}
        listOf={listOf}
        onSave={async (mode, accounts) => {
          setStatus(await routingApi.saveEngine(mode, accounts));
        }}
        confirmText={(mode, n) =>
          mode === "OFF"
            ? "Switch the Routing Engine OFF? Every transaction will use the default Vendor Routing."
            : mode === "PILOT"
            ? `Turn routing on for ${n} pilot account(s) only?`
            : "Turn routing on for EVERY account that has a routing?"
        }
      />

      <div className={`${card} overflow-hidden`}>
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
          <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <IconListDetails size={16} className="text-teal-600" /> Attempts
          </h3>
          <span className="text-xs text-slate-500">Every vendor try is listed here once the engine is in use.</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px]">
            <thead className="border-b border-slate-200 bg-slate-50">
              <tr>
                <th className={th}>Time</th>
                <th className={th}>Transaction</th>
                <th className={th}>Account</th>
                <th className={th}>Amount</th>
                <th className={th}>Try</th>
                <th className={th}>Vendor</th>
                <th className={th}>Status</th>
                <th className={th}>Message</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(attempts?.rows.length ?? 0) === 0 && <EmptyRow cols={8} text="No attempts yet." />}
              {attempts?.rows.map((a) => (
                <tr key={a.id}>
                  <td className={td}>{formatDateTime(a.at)}</td>
                  <td className={td}>{a.transactionRef}</td>
                  <td className={td}>
                    {a.accountId} <span className="text-xs text-slate-400">{a.accountType}</span>
                  </td>
                  <td className={td}>{money(a.amount)}</td>
                  <td className={td}>{a.attemptNo}</td>
                  <td className={td}>
                    {a.vendorName}
                    {a.usedDefault && <span className="ml-1 rounded bg-slate-100 px-1.5 text-[10px] text-slate-500">default</span>}
                  </td>
                  <td className={td}>{a.status}</td>
                  <td className={`${td} max-w-xs truncate`} title={a.message}>
                    {a.message}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {attempts && attempts.total > attempts.size && (
          <div className="flex justify-start border-t border-slate-100 px-4 py-3">
            <Pagination total={Math.ceil(attempts.total / attempts.size)} value={page} onChange={setPage} size="sm" color="teal" />
          </div>
        )}
      </div>
    </div>
  );
};

export default EngineTab;
