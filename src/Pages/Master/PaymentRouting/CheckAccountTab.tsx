import { useEffect, useMemo, useState } from "react";
import { Button, NumberInput, Select } from "@mantine/core";
import { IconCircleCheck, IconCircleX, IconSearch } from "@tabler/icons-react";
import { toast } from "react-toastify";
import { ACCOUNT_TYPES, errorMessage, routingApi, SimulationResult, SubProductOption } from "./routingApi";
import { card, subProductSelectData } from "./shared";

/** "Which vendor would this account get?" Read only: nothing is paid or changed. */
const CheckAccountTab = ({ subProducts }: { subProducts: SubProductOption[] }) => {
  const [subProductId, setSubProductId] = useState<string | null>(null);
  const [type, setType] = useState<string | null>("RT");
  const [accounts, setAccounts] = useState<{ id: string; name: string }[]>([]);
  const [accountId, setAccountId] = useState<string | null>(null);
  const [amount, setAmount] = useState<number | string>("");
  const [result, setResult] = useState<SimulationResult | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setAccountId(null);
    setAccounts([]);
    if (!type) return;
    routingApi
      .accountList(type)
      .then(setAccounts)
      .catch((e) => toast.error(errorMessage(e, "Could not load the accounts")));
  }, [type]);

  const accountData = useMemo(
    () => accounts.map((a) => ({ value: a.id, label: `${a.name || a.id} (${a.id})` })),
    [accounts]
  );

  const check = async () => {
    if (!subProductId || !type || !accountId) return toast.error("Choose the sub-product and the account");
    setBusy(true);
    try {
      setResult(
        await routingApi.simulate({
          subProductId,
          type,
          accountId,
          amount: amount === "" ? undefined : Number(amount),
        })
      );
    } catch (e) {
      setResult(null);
      toast.error(errorMessage(e, "Could not check"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <div className={`${card} p-4`}>
        <div className="grid items-end gap-3 md:grid-cols-2 xl:grid-cols-[1.3fr_0.8fr_1.3fr_0.7fr_auto]">
          <Select label="Sub-product" data={subProductSelectData(subProducts)} value={subProductId} onChange={setSubProductId} searchable placeholder="Choose sub-product" />
          <Select label="Account type" data={ACCOUNT_TYPES} value={type} onChange={setType} allowDeselect={false} />
          <Select label="Account" data={accountData} value={accountId} onChange={setAccountId} searchable limit={200} placeholder="Search by name or id" nothingFoundMessage="No account found" />
          <NumberInput label="Amount (optional)" value={amount} onChange={setAmount} min={0} thousandSeparator="," thousandsGroupStyle="lakh" />
          <Button color="teal" leftSection={<IconSearch size={16} />} loading={busy} onClick={check}>
            Check
          </Button>
        </div>
        <p className="mt-2 text-xs text-slate-500">Read only: nothing is paid or changed.</p>
      </div>

      {result && (
        <div className={`${card} p-5`}>
          <div className="text-sm text-slate-500">{result.accountName}</div>
          <div className="mt-1 text-base font-semibold text-slate-900">
            {result.routingName ? <>Routing: "{result.routingName}"</> : "No routing"}
          </div>
          <p className={`mt-3 rounded-lg px-3 py-2 text-sm ${result.chosenVendor ? "bg-emerald-50 text-emerald-800" : result.usesDefault ? "bg-sky-50 text-sky-800" : "bg-rose-50 text-rose-700"}`}>
            {result.message}
          </p>
          {result.vendors.length > 0 && (
            <ul className="mt-4 divide-y divide-slate-100 rounded-lg border border-slate-200">
              {result.vendors.map((v) => (
                <li key={v.vendorId} className="flex items-center gap-3 px-4 py-2.5 text-sm">
                  {v.eligible ? <IconCircleCheck size={18} className="text-emerald-500" /> : <IconCircleX size={18} className="text-rose-400" />}
                  <span className="w-6 text-xs font-bold text-slate-400">{v.priority}.</span>
                  <span className="font-medium text-slate-800">{v.vendorName}</span>
                  <span className="ml-auto text-xs text-slate-500">{v.reason}</span>
                </li>
              ))}
            </ul>
          )}
          {result.defaultVendor && (
            <p className="mt-3 text-xs text-slate-500">
              Default Vendor Routing for this sub-product (used when the engine is off or there is no routing): <b>{result.defaultVendor}</b>
            </p>
          )}
        </div>
      )}
    </div>
  );
};

export default CheckAccountTab;
