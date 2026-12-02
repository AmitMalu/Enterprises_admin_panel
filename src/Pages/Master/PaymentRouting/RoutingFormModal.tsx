import { useEffect, useMemo, useState } from "react";
import { Button, Checkbox, Modal, NumberInput, Select, TextInput } from "@mantine/core";
import { IconArrowDown, IconArrowUp, IconPlus, IconTrash } from "@tabler/icons-react";
import { toast } from "react-toastify";
import { errorMessage, Routing, routingApi, RoutingVendor, SubProductOption, VendorOption } from "./routingApi";
import { subProductSelectData } from "./shared";

const MAX_VENDORS = 10;

const blankVendor = (): RoutingVendor => ({
  vendorId: "",
  enabled: true,
  minAmount: null,
  maxAmount: null,
  dailyTransactionLimit: null,
  dailyAmountLimit: null,
  monthlyTransactionLimit: null,
  monthlyAmountLimit: null,
  yearlyTransactionLimit: null,
  yearlyAmountLimit: null,
});

type LimitKey = Exclude<keyof RoutingVendor, "vendorId" | "vendorName" | "priority" | "enabled" | "vendorActive">;

const LIMIT_FIELDS: { key: LimitKey; label: string; count?: boolean }[] = [
  { key: "minAmount", label: "Min amount per transaction" },
  { key: "maxAmount", label: "Max amount per transaction" },
  { key: "dailyTransactionLimit", label: "Daily transactions", count: true },
  { key: "dailyAmountLimit", label: "Daily amount" },
  { key: "monthlyTransactionLimit", label: "Monthly transactions", count: true },
  { key: "monthlyAmountLimit", label: "Monthly amount" },
  { key: "yearlyTransactionLimit", label: "Yearly transactions", count: true },
  { key: "yearlyAmountLimit", label: "Yearly amount" },
];

type Props = {
  routing: Routing | null;
  subProducts: SubProductOption[];
  defaultSubProduct: string | null;
  onClose: () => void;
  onSaved: () => void;
};

const RoutingFormModal = ({ routing, subProducts, defaultSubProduct, onClose, onSaved }: Props) => {
  const isEdit = !!routing;
  const [subProductId, setSubProductId] = useState<string | null>(routing?.subProductId ?? defaultSubProduct);
  const [name, setName] = useState(routing?.name ?? "");
  const [status, setStatus] = useState(routing?.status ?? true);
  const [retryCount, setRetryCount] = useState<number>(routing?.retryCount ?? 3);
  const [retryWait, setRetryWait] = useState<number>(routing?.retryWaitSeconds ?? 3);
  const [vendors, setVendors] = useState<RoutingVendor[]>(
    routing?.vendors?.length ? routing.vendors.map((v) => ({ ...v })) : [blankVendor()]
  );
  const [options, setOptions] = useState<VendorOption[]>([]);
  const [optionsLoaded, setOptionsLoaded] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setOptionsLoaded(false);
    if (!subProductId) {
      setOptions([]);
      return;
    }
    routingApi
      .vendors(subProductId)
      .then((list) => {
        setOptions(list);
        setOptionsLoaded(true);
      })
      .catch((e) => toast.error(errorMessage(e, "Could not load the vendors")));
  }, [subProductId]);

  // Only vendors linked to this sub-product in the Product Vendors tab can be chosen.
  const linked = useMemo(() => options.filter((o) => o.linked), [options]);

  const update = (i: number, patch: Partial<RoutingVendor>) =>
    setVendors((prev) => prev.map((v, idx) => (idx === i ? { ...v, ...patch } : v)));

  const move = (i: number, dir: -1 | 1) =>
    setVendors((prev) => {
      const j = i + dir;
      if (j < 0 || j >= prev.length) return prev;
      const next = [...prev];
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });

  const save = async () => {
    if (!subProductId) return toast.error("Choose the sub-product");
    if (name.trim().length < 2) return toast.error("Enter a routing name");
    if (vendors.some((v) => !v.vendorId)) return toast.error("Every vendor row needs a vendor. Remove empty rows.");
    setSaving(true);
    try {
      const body = {
        subProductId,
        name: name.trim(),
        status,
        retryCount,
        retryWaitSeconds: retryWait,
        vendors: vendors.map((v, i) => ({ ...v, enabled: i === 0 ? true : v.enabled })),
      };
      if (isEdit) await routingApi.update(routing!.id, body);
      else await routingApi.create(body);
      toast.success(isEdit ? "Routing saved" : "Routing created");
      onSaved();
    } catch (e) {
      toast.error(errorMessage(e, "Could not save the routing"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal opened onClose={onClose} title={<span className="text-lg font-bold">{isEdit ? "Edit Routing" : "Add Routing"}</span>} size="xl" centered>
      <div className="flex flex-col gap-5">
        <div className="grid gap-3 sm:grid-cols-3">
          <Select
            label="Sub-product"
            withAsterisk
            data={subProductSelectData(subProducts)}
            value={subProductId}
            onChange={(v) => {
              setSubProductId(v);
              setVendors([blankVendor()]);
            }}
            searchable
            disabled={isEdit}
          />
          <TextInput label="Routing name" withAsterisk value={name} onChange={(e) => setName(e.currentTarget.value)} placeholder="e.g. Payout - Default" />
          <Select label="Status" data={[{ value: "on", label: "On" }, { value: "off", label: "Off" }]} value={status ? "on" : "off"} onChange={(v) => setStatus(v === "on")} allowDeselect={false} />
        </div>

        <div>
          <div className="mb-2 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-800">Vendors, in order</h3>
            <Button
              size="xs"
              variant="light"
              color="teal"
              leftSection={<IconPlus size={14} />}
              disabled={vendors.length >= MAX_VENDORS || !subProductId}
              onClick={() => setVendors((p) => [...p, blankVendor()])}
            >
              Add vendor
            </Button>
          </div>

          {subProductId && optionsLoaded && linked.length === 0 && (
            <p className="mb-2 rounded-md bg-amber-50 px-3 py-2 text-xs text-amber-800">
              No vendor is linked to this sub-product yet. Link vendors in the Product Vendors tab first.
            </p>
          )}

          <div className="flex max-h-[46vh] flex-col gap-3 overflow-y-auto pr-1">
            {vendors.map((v, i) => {
              const taken = new Set(vendors.filter((_, j) => j !== i).map((x) => x.vendorId));
              return (
                <div key={i} className="rounded-lg border border-slate-200 bg-slate-50/60 p-3">
                  <div className="mb-3 flex flex-wrap items-center gap-3">
                    <span className={`rounded-md px-2 py-1 text-xs font-semibold text-white ${i === 0 ? "bg-teal-600" : "bg-slate-500"}`}>
                      Vendor {i + 1}
                      {i === 0 ? " (required)" : ""}
                    </span>
                    <Select
                      className="min-w-[220px] flex-1"
                      placeholder="Choose vendor"
                      data={linked.map((o) => ({
                        value: o.id,
                        label: `${o.name}${o.active ? "" : " (inactive)"}`,
                        disabled: taken.has(o.id) || !o.active,
                      }))}
                      value={v.vendorId || null}
                      onChange={(val) => update(i, { vendorId: val ?? "" })}
                    />
                    <Checkbox
                      label="On"
                      checked={i === 0 ? true : v.enabled}
                      disabled={i === 0}
                      onChange={(e) => update(i, { enabled: e.currentTarget.checked })}
                    />
                    <div className="ml-auto flex items-center gap-2 text-slate-400">
                      <button type="button" disabled={i === 0} onClick={() => move(i, -1)} className="hover:text-slate-700 disabled:opacity-30" aria-label="Move up">
                        <IconArrowUp size={16} />
                      </button>
                      <button type="button" disabled={i === vendors.length - 1} onClick={() => move(i, 1)} className="hover:text-slate-700 disabled:opacity-30" aria-label="Move down">
                        <IconArrowDown size={16} />
                      </button>
                      <button
                        type="button"
                        disabled={vendors.length === 1}
                        onClick={() => setVendors((p) => p.filter((_, j) => j !== i))}
                        className="text-rose-400 hover:text-rose-600 disabled:opacity-30"
                        aria-label="Remove vendor"
                      >
                        <IconTrash size={16} />
                      </button>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
                    {LIMIT_FIELDS.map((f) => (
                      <NumberInput
                        key={f.key}
                        size="xs"
                        label={f.label}
                        value={v[f.key] ?? ""}
                        min={0}
                        allowDecimal={!f.count}
                        allowNegative={false}
                        thousandSeparator=","
                        thousandsGroupStyle="lakh"
                        onChange={(val) => update(i, { [f.key]: val === "" || val === null ? null : Number(val) } as Partial<RoutingVendor>)}
                      />
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
          <p className="mt-2 text-xs text-slate-500">
            Leave a limit empty for no limit. Limits are per vendor (all accounts together), and pending transactions
            count toward them. Monthly means the calendar month, yearly the calendar year. A longer period cannot be
            smaller than a shorter one.
          </p>
        </div>

        <div className="grid items-end gap-3 sm:grid-cols-3">
          <NumberInput label="Retries on the same vendor" value={retryCount} min={0} max={5} allowDecimal={false} onChange={(v) => setRetryCount(Number(v) || 0)} />
          <NumberInput label="Wait between attempts (seconds)" value={retryWait} min={0} max={30} allowDecimal={false} onChange={(v) => setRetryWait(Number(v) || 0)} />
          <p className="text-xs text-slate-500">
            After the retries are used up, the next vendor is tried. Retries and switching only happen when a vendor
            clearly did not process the transaction.
          </p>
        </div>

        <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
          <Button variant="default" onClick={onClose}>
            Cancel
          </Button>
          <Button color="teal" loading={saving} onClick={save}>
            {isEdit ? "Save changes" : "Create routing"}
          </Button>
        </div>
      </div>
    </Modal>
  );
};

export default RoutingFormModal;
