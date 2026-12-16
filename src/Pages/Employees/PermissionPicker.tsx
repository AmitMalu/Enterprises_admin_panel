import { useMemo } from "react";
import { Checkbox } from "@mantine/core";
import { sidebarData } from "../../Config/Menus/MenuItems";
import { NON_DELEGABLE_MENUS } from "../../Utils/filterSidebarByPermissions";

export type MenuGroup = { code: string; label: string; subs: { code: string; label: string }[] };

/**
 * The menus a permission can be given for, with the same codes the sidebar filter uses:
 * menu position (2 digits, Dashboard not counted) + sub-menu position (2 digits).
 * A menu without sub-menus gets the code "XX00". Menus that can never be delegated are left out; they are the last
 * menu, so leaving them out does not change the code of any other menu.
 */
export const buildMenuGroups = (): MenuGroup[] => {
  const menus = sidebarData.filter((m) => m.link !== "/" && !NON_DELEGABLE_MENUS.includes(m.label));
  return menus.map((m, i) => {
    const menuCode = String(i + 1).padStart(2, "0");
    const links = ((m as { links?: { label: string }[] }).links ?? []);
    const subs = links.length
      ? links.map((l, j) => ({ code: menuCode + String(j + 1).padStart(2, "0"), label: l.label }))
      : [{ code: `${menuCode}00`, label: m.label }];
    return { code: menuCode, label: m.label, subs };
  });
};

type Props = {
  /** Codes that are ticked. */
  value: string[];
  onChange: (codes: string[]) => void;
  /** The department preset: ticked-by-default codes are marked, and changes against it are highlighted. */
  presetCodes?: string[];
  disabled?: boolean;
};

/** Tick the menus an employee may open. Changes against the department preset are marked "added" / "removed". */
const PermissionPicker = ({ value, onChange, presetCodes = [], disabled = false }: Props) => {
  const groups = useMemo(buildMenuGroups, []);
  const selected = useMemo(() => new Set(value), [value]);
  const preset = useMemo(() => new Set(presetCodes), [presetCodes]);

  const toggle = (code: string, checked: boolean) => {
    const next = new Set(selected);
    if (checked) next.add(code);
    else next.delete(code);
    onChange([...next]);
  };

  const toggleGroup = (g: MenuGroup, checked: boolean) => {
    const next = new Set(selected);
    g.subs.forEach((s) => (checked ? next.add(s.code) : next.delete(s.code)));
    onChange([...next]);
  };

  const note = (code: string) => {
    const on = selected.has(code);
    const inPreset = preset.has(code);
    if (on && !inPreset) return <span className="ml-2 text-[10px] font-semibold uppercase text-emerald-600">added</span>;
    if (!on && inPreset) return <span className="ml-2 text-[10px] font-semibold uppercase text-rose-600">removed</span>;
    if (on && inPreset) return <span className="ml-2 text-[10px] font-medium uppercase text-slate-400">department</span>;
    return null;
  };

  return (
    <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
      {groups.map((g) => {
        const ticked = g.subs.filter((s) => selected.has(s.code)).length;
        return (
          <div key={g.code} className="rounded-lg border border-slate-200 bg-white p-3">
            <Checkbox
              disabled={disabled}
              label={<span className="font-semibold text-slate-800">{g.label}</span>}
              checked={ticked === g.subs.length}
              indeterminate={ticked > 0 && ticked < g.subs.length}
              onChange={(e) => toggleGroup(g, e.currentTarget.checked)}
            />
            {!(g.subs.length === 1 && g.subs[0].code.endsWith("00")) && (
              <div className="mt-2 flex flex-col gap-1.5 pl-6">
                {g.subs.map((s) => (
                  <Checkbox
                    key={s.code}
                    size="xs"
                    disabled={disabled}
                    checked={selected.has(s.code)}
                    onChange={(e) => toggle(s.code, e.currentTarget.checked)}
                    label={
                      <span className="text-[13px] text-slate-700">
                        {s.label}
                        {note(s.code)}
                      </span>
                    }
                  />
                ))}
              </div>
            )}
            {g.subs.length === 1 && g.subs[0].code.endsWith("00") && <div className="pl-6">{note(g.subs[0].code)}</div>}
          </div>
        );
      })}
    </div>
  );
};

export default PermissionPicker;
