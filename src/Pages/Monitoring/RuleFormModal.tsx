import { useMemo, useState } from "react";
import { Button, Modal, MultiSelect, NumberInput, Select, Switch, Textarea, TextInput } from "@mantine/core";
import { toast } from "react-toastify";
import { errorMessage, Meta, monitoringApi, Rule, RuleRequest, Severity } from "./monitoringApi";

const FIELD_LABEL: Record<string, string> = {
  minAmount: "Amount (₹) — alert at this amount or more",
  maxAmount: "Daily amount (₹) — alert above this",
  windowMinutes: "Window (minutes)",
  maxCount: "Count",
  stuckMinutes: "Pending for more than (minutes)",
};

const countLabel = (type: string) =>
  type === "VELOCITY"
    ? "Maximum transactions in the window"
    : type === "FAILURE_RATE"
    ? "Maximum failures in the window"
    : type === "REPEATED_AMOUNT"
    ? "Number of times the same amount"
    : "Count";

/** Add or edit a monitoring rule. Only the numbers the chosen type uses are shown. */
const RuleFormModal = ({ rule, meta, onClose, onSaved }: { rule: Rule | null; meta: Meta; onClose: () => void; onSaved: () => void }) => {
  const [form, setForm] = useState<RuleRequest>(() =>
    rule
      ? { ...rule }
      : {
          name: "",
          description: "",
          ruleType: "AMOUNT_THRESHOLD",
          severity: "HIGH",
          active: true,
          subProducts: [],
          accountTypes: [],
          minAmount: null,
          maxAmount: null,
          windowMinutes: null,
          maxCount: null,
          stuckMinutes: null,
        }
  );
  const [busy, setBusy] = useState(false);
  const typeInfo = useMemo(() => meta.ruleTypes.find((t) => t.type === form.ruleType), [meta, form.ruleType]);
  const set = <K extends keyof RuleRequest>(k: K, v: RuleRequest[K]) => setForm((f) => ({ ...f, [k]: v }));
  const num = (v: string | number) => (v === "" || v === null ? null : Number(v));

  const save = async () => {
    setBusy(true);
    try {
      if (rule) await monitoringApi.updateRule(rule.id, form);
      else await monitoringApi.createRule(form);
      toast.success(rule ? "Rule saved" : "Rule added");
      onSaved();
    } catch (e) {
      toast.error(errorMessage(e, "Could not save the rule"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal opened onClose={onClose} size="lg" title={<span className="font-semibold">{rule ? "Edit rule" : "Add rule"}</span>}>
      <div className="flex flex-col gap-3">
        <TextInput label="Name" required maxLength={150} value={form.name} onChange={(e) => set("name", e.currentTarget.value)} />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Select
            label="Rule type"
            required
            data={meta.ruleTypes.map((t) => ({ value: t.type, label: t.label }))}
            value={form.ruleType}
            onChange={(v) => v && set("ruleType", v)}
            allowDeselect={false}
          />
          <Select
            label="Severity"
            required
            data={meta.severities.map((s) => ({ value: s, label: s[0] + s.slice(1).toLowerCase() }))}
            value={form.severity}
            onChange={(v) => v && set("severity", v as Severity)}
            allowDeselect={false}
          />
        </div>
        {typeInfo && <div className="rounded-lg bg-sky-50 px-3 py-2 text-sm text-sky-900">{typeInfo.help}</div>}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {typeInfo?.fields.map((f) => (
            <NumberInput
              key={f}
              required
              label={f === "maxCount" ? countLabel(form.ruleType) : FIELD_LABEL[f]}
              min={f.endsWith("Amount") ? 1 : 1}
              allowDecimal={f.endsWith("Amount")}
              thousandSeparator=","
              thousandsGroupStyle={f.endsWith("Amount") ? "lakh" : "thousand"}
              value={(form[f as keyof RuleRequest] as number | null) ?? ""}
              onChange={(v) => set(f as keyof RuleRequest, num(v) as never)}
            />
          ))}
        </div>

        <MultiSelect
          label="Only these sub-products"
          description="Leave empty for every product"
          data={meta.subProducts}
          value={form.subProducts}
          onChange={(v) => set("subProducts", v)}
          searchable
          clearable
        />
        <MultiSelect
          label="Only these account types"
          description="Leave empty for every account type"
          data={meta.accountTypes}
          value={form.accountTypes}
          onChange={(v) => set("accountTypes", v)}
          clearable
        />
        <Textarea
          label="Description"
          maxLength={500}
          autosize
          minRows={2}
          value={form.description ?? ""}
          onChange={(e) => set("description", e.currentTarget.value)}
        />
        <Switch label="Rule is on" color="teal" checked={form.active} onChange={(e) => set("active", e.currentTarget.checked)} />

        <div className="flex justify-end gap-2">
          <Button variant="default" onClick={onClose}>
            Cancel
          </Button>
          <Button color="teal" onClick={save} loading={busy}>
            {rule ? "Save" : "Add rule"}
          </Button>
        </div>
      </div>
    </Modal>
  );
};

export default RuleFormModal;
