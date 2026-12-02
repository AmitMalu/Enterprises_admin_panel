import { SubProductOption } from "./routingApi";

/** Sub-product dropdown entries: "DMT · Domestic Money Transfer (03)". */
export const subProductSelectData = (subProducts: SubProductOption[]) =>
  subProducts.map((s) => ({
    value: s.id,
    label: `${s.productName ? `${s.productName} · ` : ""}${s.title} (${s.id})${s.active ? "" : " · inactive"}`,
  }));

export const card = "rounded-xl border border-slate-200 bg-white shadow-sm";
export const th = "px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wide text-slate-500";
export const td = "px-4 py-3 align-middle text-sm text-slate-700";

export const OnOffPill = ({ on, onClick, title }: { on: boolean; onClick?: () => void; title?: string }) => (
  <button
    type="button"
    title={title}
    onClick={onClick}
    disabled={!onClick}
    className={`rounded-full px-3 py-0.5 text-xs font-semibold ring-1 transition ${
      on ? "bg-emerald-50 text-emerald-700 ring-emerald-200 hover:bg-emerald-100" : "bg-slate-100 text-slate-500 ring-slate-200 hover:bg-slate-200"
    } disabled:cursor-default`}
  >
    {on ? "On" : "Off"}
  </button>
);

export const EmptyRow = ({ cols, text }: { cols: number; text: string }) => (
  <tr>
    <td colSpan={cols} className="px-4 py-10 text-center text-sm text-slate-400">
      {text}
    </td>
  </tr>
);
