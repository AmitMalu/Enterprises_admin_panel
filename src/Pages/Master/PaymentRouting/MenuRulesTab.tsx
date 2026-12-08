import { useCallback, useEffect, useState } from "react";
import { IconLayoutSidebar } from "@tabler/icons-react";
import { toast } from "react-toastify";
import { errorMessage, routingApi, SwitchStatus } from "./routingApi";
import SwitchPanel from "./SwitchPanel";

const OPTIONS = [
  { value: "OFF" as const, label: "Off", help: "Menus in the retailer portal stay exactly as today." },
  {
    value: "PILOT" as const,
    label: "Only these accounts",
    help: "For the listed accounts, a product menu shows only when the account has a routing for it.",
  },
  {
    value: "ON" as const,
    label: "Everyone",
    help: "For every account, a product menu shows only when the account has a routing for it.",
  },
];

/** Menu Rules: which product menus an account sees, from its routings. */
const MenuRulesTab = () => {
  const [status, setStatus] = useState<SwitchStatus | null>(null);

  useEffect(() => {
    routingApi
      .menuRules()
      .then(setStatus)
      .catch((e) => toast.error(errorMessage(e, "Could not load the menu rules")));
  }, []);

  const listOf = useCallback((s: SwitchStatus) => s.accounts ?? [], []);

  return (
    <div className="flex flex-col gap-4">
      <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
        Before choosing <b>Everyone</b>, assign a routing to every account that must keep its menus. The{" "}
        <b>Set Up &amp; Coverage</b> tab shows who has no routing and can assign them in one click. An account with no routing for a product will not see that product. Wallet functions (fund request,
        transfers, reversals) and Verification are never hidden. Changes show after the account logs in again, and any
        error keeps the menu visible.
      </div>
      <SwitchPanel
        title="Menu Rules"
        icon={<IconLayoutSidebar size={18} className="text-teal-600" />}
        options={OPTIONS}
        pilotLabel="Accounts"
        status={status}
        listOf={listOf}
        onSave={async (mode, accounts) => {
          setStatus(await routingApi.saveMenuRules(mode, accounts));
        }}
        confirmText={(mode, n) =>
          mode === "OFF"
            ? "Switch Menu Rules OFF? Menus go back to how they are today."
            : mode === "PILOT"
            ? `Apply menu rules to ${n} account(s)?`
            : "Apply menu rules to EVERY account? Accounts without a routing will lose those product menus."
        }
      />
    </div>
  );
};

export default MenuRulesTab;
