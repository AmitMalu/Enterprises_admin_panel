import { useCallback, useEffect, useState } from "react";
import { Button, Select, Tooltip } from "@mantine/core";
import { IconLink, IconTrash } from "@tabler/icons-react";
import { toast } from "react-toastify";
import { errorMessage, ProductVendor, routingApi, SubProductOption, VendorOption } from "./routingApi";
import { card, EmptyRow, OnOffPill, subProductSelectData, td, th } from "./shared";

/** Which vendors may serve which sub-product. The routing form offers only vendors linked here. */
const ProductVendorsTab = ({ subProducts }: { subProducts: SubProductOption[] }) => {
  const [filter, setFilter] = useState<string | null>(null);
  const [rows, setRows] = useState<ProductVendor[]>([]);
  const [loading, setLoading] = useState(false);
  const [newSub, setNewSub] = useState<string | null>(null);
  const [vendorOptions, setVendorOptions] = useState<VendorOption[]>([]);
  const [newVendor, setNewVendor] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setRows(await routingApi.productVendors(filter ?? undefined));
    } catch (e) {
      toast.error(errorMessage(e, "Could not load the links"));
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    setNewVendor(null);
    if (!newSub) {
      setVendorOptions([]);
      return;
    }
    routingApi
      .vendors(newSub)
      .then(setVendorOptions)
      .catch((e) => toast.error(errorMessage(e, "Could not load the vendors")));
  }, [newSub]);

  const add = async () => {
    if (!newSub || !newVendor) return toast.error("Choose the sub-product and the vendor");
    setSaving(true);
    try {
      await routingApi.saveProductVendor({ subProductId: newSub, vendorId: newVendor, enabled: true });
      toast.success("Vendor linked");
      setNewVendor(null);
      setVendorOptions(await routingApi.vendors(newSub));
      load();
    } catch (e) {
      toast.error(errorMessage(e, "Could not link the vendor"));
    } finally {
      setSaving(false);
    }
  };

  const toggle = async (r: ProductVendor) => {
    try {
      await routingApi.saveProductVendor({ subProductId: r.subProductId, vendorId: r.vendorId, enabled: !r.enabled });
      load();
    } catch (e) {
      toast.error(errorMessage(e, "Could not change it"));
    }
  };

  const remove = async (r: ProductVendor) => {
    if (!window.confirm(`Unlink ${r.vendorName} from ${r.subProductTitle}?`)) return;
    try {
      await routingApi.removeProductVendor(r.id);
      toast.success("Link removed");
      load();
    } catch (e) {
      toast.error(errorMessage(e, "Could not remove the link"));
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <div className={`${card} p-4`}>
        <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-800">
          <IconLink size={16} className="text-teal-600" /> Link a vendor to a sub-product
        </h3>
        <div className="grid items-end gap-3 md:grid-cols-[1fr_1fr_auto]">
          <Select label="Sub-product" placeholder="Choose sub-product" data={subProductSelectData(subProducts)} value={newSub} onChange={setNewSub} searchable />
          <Select
            label="Vendor"
            placeholder={newSub ? "Choose vendor" : "Choose the sub-product first"}
            data={vendorOptions.map((v) => ({
              value: v.id,
              label: `${v.name}${v.active ? "" : " (inactive)"}${v.linked ? " · already linked" : ""}`,
              disabled: v.linked,
            }))}
            value={newVendor}
            onChange={setNewVendor}
            disabled={!newSub}
            nothingFoundMessage="This product has no vendors (Vendor Setup)"
          />
          <Button color="teal" loading={saving} onClick={add} disabled={!newSub || !newVendor}>
            Link
          </Button>
        </div>
        <p className="mt-2 text-xs text-slate-500">
          Only vendors of the same product can be linked (a vendor belongs to one product in Vendor Setup). An inactive
          vendor can be linked but cannot be chosen in a routing until it is made active.
        </p>
      </div>

      <div className="flex items-end">
        <Select label="Show" placeholder="All sub-products" data={subProductSelectData(subProducts)} value={filter} onChange={setFilter} clearable searchable className="w-full sm:w-96" />
      </div>

      <div className={`${card} overflow-x-auto`}>
        <table className="w-full min-w-[700px]">
          <thead className="border-b border-slate-200 bg-slate-50">
            <tr>
              <th className={th}>Sub-product</th>
              <th className={th}>Vendor</th>
              <th className={th}>Vendor status</th>
              <th className={th}>Used in routings</th>
              <th className={th}>Link</th>
              <th className={`${th} text-right`}>Remove</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.length === 0 && <EmptyRow cols={6} text={loading ? "Loading…" : "No vendor is linked yet."} />}
            {rows.map((r) => (
              <tr key={r.id} className="hover:bg-slate-50/60">
                <td className={`${td} font-medium text-slate-900`}>
                  {r.subProductTitle} <span className="text-xs text-slate-400">({r.subProductId})</span>
                </td>
                <td className={td}>{r.vendorName}</td>
                <td className={td}>
                  <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${r.vendorActive ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-600"}`}>
                    {r.vendorActive ? "Active" : "Inactive"}
                  </span>
                </td>
                <td className={td}>{r.usedInRoutings}</td>
                <td className={td}>
                  <OnOffPill on={r.enabled} onClick={() => toggle(r)} title="Click to switch" />
                </td>
                <td className={`${td} text-right`}>
                  <Tooltip label={r.usedInRoutings > 0 ? "Remove it from the routings first" : "Unlink"}>
                    <button type="button" onClick={() => remove(r)} disabled={r.usedInRoutings > 0} className="text-rose-500 hover:text-rose-700 disabled:opacity-30" aria-label="Unlink vendor">
                      <IconTrash size={18} />
                    </button>
                  </Tooltip>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default ProductVendorsTab;
