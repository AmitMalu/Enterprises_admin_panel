import { useCallback, useEffect, useState } from "react";
import { Button, Modal, Pagination, Select, Textarea, TextInput, Tooltip } from "@mantine/core";
import { DatePickerInput } from "@mantine/dates";
import { IconCheck, IconDownload, IconEye, IconRefresh, IconX } from "@tabler/icons-react";
import { toast } from "react-toastify";
import {
  Alert,
  AlertFilters,
  errorMessage,
  formatDateTime,
  money,
  monitoringApi,
  notifyAlertsChanged,
  Pill,
  SEVERITY_STYLE,
  STATUS_STYLE,
  statusLabel,
  typeLabel,
} from "./monitoringApi";

const card = "rounded-xl border border-slate-200 bg-white shadow-sm";
const th = "px-3 py-3 text-left text-[11px] font-semibold uppercase tracking-wide text-slate-500";
const td = "px-3 py-3 align-top text-sm text-slate-700";

const toIso = (d: Date | null) =>
  d ? `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}` : null;

type CloseAction = { alert: Alert; kind: "resolve" | "false-positive" } | null;

/** The alerts work queue: filter, review, acknowledge, close with a note, export. */
const AlertsPanel = ({ onChanged }: { onChanged?: () => void }) => {
  const [status, setStatus] = useState<string | null>("NEEDS_REVIEW");
  const [severity, setSeverity] = useState<string | null>(null);
  const [accountType, setAccountType] = useState<string | null>(null);
  const [accountId, setAccountId] = useState("");
  const [range, setRange] = useState<[Date | null, Date | null]>([null, null]);
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState<Alert[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [closing, setClosing] = useState<CloseAction>(null);
  const [viewing, setViewing] = useState<Alert | null>(null);
  const size = 15;

  const filters = useCallback(
    (): AlertFilters => ({
      status,
      severity,
      accountType,
      accountId: accountId.trim() || null,
      from: toIso(range[0]),
      to: toIso(range[1]),
    }),
    [status, severity, accountType, accountId, range]
  );

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await monitoringApi.alerts(filters(), page - 1, size);
      setRows(r.rows);
      setTotal(r.total);
    } catch (e) {
      toast.error(errorMessage(e, "Could not load the alerts"));
    } finally {
      setLoading(false);
    }
  }, [filters, page]);

  useEffect(() => {
    load();
  }, [load]);

  const changed = () => {
    notifyAlertsChanged();
    onChanged?.();
    load();
  };

  const acknowledge = async (a: Alert) => {
    try {
      await monitoringApi.acknowledge(a.id);
      toast.success(`Alert #${a.id} acknowledged`);
      changed();
    } catch (e) {
      toast.error(errorMessage(e, "Could not acknowledge"));
    }
  };

  const exportCsv = async () => {
    try {
      const blob = await monitoringApi.exportCsv(filters());
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `monitoring-alerts-${toIso(new Date())}.csv`;
      link.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      toast.error(errorMessage(e, "Could not export"));
    }
  };

  const resetPage = <T,>(set: (v: T) => void) => (v: T) => {
    set(v);
    setPage(1);
  };

  return (
    <div className={`${card} flex flex-col`}>
      <div className="flex flex-wrap items-end gap-3 border-b border-slate-100 px-4 py-3">
        <h2 className="mr-auto text-base font-semibold text-slate-900">Alerts</h2>
        <Select
          label="Status"
          size="xs"
          w={170}
          value={status}
          onChange={resetPage(setStatus)}
          data={[
            { value: "NEEDS_REVIEW", label: "Needs review" },
            { value: "OPEN", label: "Open" },
            { value: "ACKNOWLEDGED", label: "Acknowledged" },
            { value: "RESOLVED", label: "Resolved" },
            { value: "FALSE_POSITIVE", label: "False positive" },
            { value: "AUTO_RESOLVED", label: "Auto-resolved" },
          ]}
          clearable
          placeholder="All"
        />
        <Select
          label="Severity"
          size="xs"
          w={120}
          value={severity}
          onChange={resetPage(setSeverity)}
          data={["CRITICAL", "HIGH", "MEDIUM", "LOW"].map((s) => ({ value: s, label: s[0] + s.slice(1).toLowerCase() }))}
          clearable
          placeholder="All"
        />
        <Select
          label="Account type"
          size="xs"
          w={150}
          value={accountType}
          onChange={resetPage(setAccountType)}
          data={["RT", "DT", "PT", "SD", "WL"].map((t) => ({ value: t, label: typeLabel(t) }))}
          clearable
          placeholder="All"
        />
        <TextInput
          label="Account ID"
          size="xs"
          w={140}
          placeholder="e.g. SCS-RT-001"
          value={accountId}
          onChange={(e) => {
            setAccountId(e.currentTarget.value);
            setPage(1);
          }}
        />
        <DatePickerInput
          type="range"
          label="Raised between"
          size="xs"
          w={220}
          value={range}
          onChange={(v) => {
            setRange(v as [Date | null, Date | null]);
            setPage(1);
          }}
          clearable
          placeholder="Any date"
          maxDate={new Date()}
        />
        <Tooltip label="Refresh">
          <Button size="xs" variant="default" onClick={load} loading={loading} aria-label="Refresh alerts">
            <IconRefresh size={15} />
          </Button>
        </Tooltip>
        <Button size="xs" variant="default" leftSection={<IconDownload size={15} />} onClick={exportCsv}>
          Export CSV
        </Button>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[1050px]">
          <thead className="border-b border-slate-200 bg-slate-50">
            <tr>
              <th className={th}>Raised</th>
              <th className={th}>Severity</th>
              <th className={th}>Rule</th>
              <th className={th}>Account</th>
              <th className={th}>What happened</th>
              <th className={th}>Amount</th>
              <th className={th}>Status</th>
              <th className={`${th} text-right`}>Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.length === 0 && (
              <tr>
                <td colSpan={8} className="px-4 py-12 text-center text-sm text-slate-400">
                  {loading ? "Loading…" : status === "NEEDS_REVIEW" ? "Nothing needs review. 🎉" : "No alerts match these filters."}
                </td>
              </tr>
            )}
            {rows.map((a) => {
              const open = a.status === "OPEN" || a.status === "ACKNOWLEDGED";
              return (
                <tr key={a.id} className="hover:bg-slate-50/60">
                  <td className={`${td} whitespace-nowrap text-xs text-slate-500`}>
                    <div className="font-medium text-slate-700">#{a.id}</div>
                    {formatDateTime(a.createdAt)}
                  </td>
                  <td className={td}>
                    <Pill text={a.severity[0] + a.severity.slice(1).toLowerCase()} className={SEVERITY_STYLE[a.severity]} />
                  </td>
                  <td className={`${td} font-medium text-slate-900`}>{a.ruleName}</td>
                  <td className={td}>
                    <div className="font-medium text-slate-900">{a.accountName || "-"}</div>
                    <div className="text-xs text-slate-400">
                      {typeLabel(a.accountType)} · {a.accountId || "-"}
                    </div>
                  </td>
                  <td className={`${td} max-w-[360px]`}>
                    <div className="line-clamp-2" title={a.message}>
                      {a.message}
                    </div>
                    {a.subProductTitle && <div className="text-xs text-slate-400">{a.subProductTitle}</div>}
                  </td>
                  <td className={`${td} whitespace-nowrap font-medium`}>{money(a.amount)}</td>
                  <td className={td}>
                    <Pill text={statusLabel(a.status)} className={STATUS_STYLE[a.status]} />
                  </td>
                  <td className={`${td} text-right`}>
                    <div className="flex justify-end gap-1.5">
                      <Tooltip label="Details">
                        <button type="button" onClick={() => setViewing(a)} className="rounded-md p-1 text-slate-500 hover:bg-slate-100" aria-label={`Details of alert ${a.id}`}>
                          <IconEye size={17} />
                        </button>
                      </Tooltip>
                      {a.status === "OPEN" && (
                        <Button size="compact-xs" variant="light" color="yellow" onClick={() => acknowledge(a)}>
                          Acknowledge
                        </Button>
                      )}
                      {open && (
                        <>
                          <Button size="compact-xs" variant="light" color="teal" leftSection={<IconCheck size={13} />} onClick={() => setClosing({ alert: a, kind: "resolve" })}>
                            Resolve
                          </Button>
                          <Button size="compact-xs" variant="light" color="gray" leftSection={<IconX size={13} />} onClick={() => setClosing({ alert: a, kind: "false-positive" })}>
                            False positive
                          </Button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {total > size && (
        <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3 text-xs text-slate-500">
          <span>{total} alert(s)</span>
          <Pagination size="sm" total={Math.ceil(total / size)} value={page} onChange={setPage} color="teal" />
        </div>
      )}

      {closing && (
        <CloseAlertModal
          action={closing}
          onClose={() => setClosing(null)}
          onDone={() => {
            setClosing(null);
            changed();
          }}
        />
      )}
      {viewing && <AlertDetails alert={viewing} onClose={() => setViewing(null)} />}
    </div>
  );
};

const CloseAlertModal = ({ action, onClose, onDone }: { action: NonNullable<CloseAction>; onClose: () => void; onDone: () => void }) => {
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const isResolve = action.kind === "resolve";

  const save = async () => {
    setBusy(true);
    try {
      if (isResolve) await monitoringApi.resolve(action.alert.id, notes);
      else await monitoringApi.falsePositive(action.alert.id, notes);
      toast.success(`Alert #${action.alert.id} ${isResolve ? "resolved" : "marked as false positive"}`);
      onDone();
    } catch (e) {
      toast.error(errorMessage(e, "Could not save"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal opened onClose={onClose} title={<span className="font-semibold">{isResolve ? "Resolve alert" : "Mark as false positive"} #{action.alert.id}</span>}>
      <div className="flex flex-col gap-3">
        <div className="rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-700">{action.alert.message}</div>
        <Textarea
          label={isResolve ? "What was checked and decided" : "Why this is not a real problem"}
          placeholder={isResolve ? "e.g. Called the retailer, genuine bulk payout for salaries" : "e.g. Test transactions by our team"}
          minRows={3}
          autosize
          maxLength={1000}
          value={notes}
          onChange={(e) => setNotes(e.currentTarget.value)}
          data-autofocus
        />
        <p className="text-xs text-slate-500">This note, your name and the time are saved with the alert as the review record.</p>
        <div className="flex justify-end gap-2">
          <Button variant="default" onClick={onClose}>
            Cancel
          </Button>
          <Button color={isResolve ? "teal" : "gray"} onClick={save} loading={busy} disabled={notes.trim().length < 3}>
            {isResolve ? "Resolve" : "Mark false positive"}
          </Button>
        </div>
      </div>
    </Modal>
  );
};

const AlertDetails = ({ alert: a, onClose }: { alert: Alert; onClose: () => void }) => {
  const row = (label: string, value: React.ReactNode) => (
    <div className="grid grid-cols-[140px_1fr] gap-2 py-1.5 text-sm">
      <span className="text-slate-500">{label}</span>
      <span className="break-words text-slate-900">{value || "-"}</span>
    </div>
  );
  return (
    <Modal opened onClose={onClose} size="lg" title={<span className="font-semibold">Alert #{a.id}</span>}>
      <div className="divide-y divide-slate-100">
        {row("Rule", a.ruleName)}
        {row("Severity", <Pill text={a.severity} className={SEVERITY_STYLE[a.severity]} />)}
        {row("Status", <Pill text={statusLabel(a.status)} className={STATUS_STYLE[a.status]} />)}
        {row("Raised", formatDateTime(a.createdAt))}
        {row("Account", `${a.accountName || "-"} (${typeLabel(a.accountType)} · ${a.accountId || "-"})`)}
        {row("Sub-product", a.subProductTitle)}
        {row("Transaction", a.transactionRef)}
        {row("Amount", money(a.amount))}
        {row("What happened", a.message)}
        {row("Acknowledged", a.acknowledgedBy ? `${a.acknowledgedBy} · ${formatDateTime(a.acknowledgedAt)}` : null)}
        {row("Closed", a.resolvedBy ? `${a.resolvedBy} · ${formatDateTime(a.resolvedAt)}` : null)}
        {row("Notes", a.resolutionNotes)}
      </div>
    </Modal>
  );
};

export default AlertsPanel;
