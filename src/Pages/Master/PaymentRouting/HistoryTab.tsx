import { useCallback, useEffect, useState } from "react";
import { Pagination } from "@mantine/core";
import { toast } from "react-toastify";
import { AuditRow, errorMessage, formatDateTime, PageResult, routingApi } from "./routingApi";
import { card, EmptyRow, td, th } from "./shared";

const ACTION_LABEL: Record<string, string> = {
  ROUTING_CREATED: "Routing created",
  ROUTING_UPDATED: "Routing edited",
  ROUTING_DELETED: "Routing deleted",
  ROUTING_ON: "Routing switched on",
  ROUTING_OFF: "Routing switched off",
  ACCOUNTS_ASSIGNED: "Accounts assigned",
  ACCOUNTS_REMOVED: "Accounts removed",
  LINK_ADDED: "Vendor linked",
  LINK_UPDATED: "Vendor link changed",
  LINK_REMOVED: "Vendor unlinked",
  ENGINE_CHANGED: "Routing Engine changed",
  MENU_RULES_CHANGED: "Menu Rules changed",
};

/** Every change made on this page: who, when and what. */
const HistoryTab = () => {
  const [data, setData] = useState<PageResult<AuditRow> | null>(null);
  const [page, setPage] = useState(1);

  const load = useCallback(async () => {
    try {
      setData(await routingApi.audit(page - 1));
    } catch (e) {
      toast.error(errorMessage(e, "Could not load the history"));
    }
  }, [page]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className={`${card} overflow-hidden`}>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[800px]">
          <thead className="border-b border-slate-200 bg-slate-50">
            <tr>
              <th className={th}>When</th>
              <th className={th}>Who</th>
              <th className={th}>What</th>
              <th className={th}>Details</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {(data?.rows.length ?? 0) === 0 && <EmptyRow cols={4} text="Nothing has been changed yet." />}
            {data?.rows.map((r) => (
              <tr key={r.id} className="align-top">
                <td className={`${td} whitespace-nowrap`}>{formatDateTime(r.at)}</td>
                <td className={td}>{r.actor}</td>
                <td className={`${td} whitespace-nowrap font-medium text-slate-800`}>{ACTION_LABEL[r.action] ?? r.action}</td>
                <td className={`${td} whitespace-pre-line text-xs text-slate-600`}>{r.details}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {data && data.total > data.size && (
        <div className="flex justify-start border-t border-slate-100 px-4 py-3">
          <Pagination total={Math.ceil(data.total / data.size)} value={page} onChange={setPage} size="sm" color="teal" />
        </div>
      )}
    </div>
  );
};

export default HistoryTab;
