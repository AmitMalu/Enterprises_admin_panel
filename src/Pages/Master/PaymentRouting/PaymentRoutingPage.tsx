import { useEffect, useState } from "react";
import { Tabs } from "@mantine/core";
import { IconInfoCircle, IconRoute } from "@tabler/icons-react";
import { toast } from "react-toastify";
import BreadCrumb from "../../../Components/Molecules/BreadCrumb";
import RoutingsTab from "./RoutingsTab";
import ProductVendorsTab from "./ProductVendorsTab";
import CheckAccountTab from "./CheckAccountTab";
import SetupTab from "./SetupTab";
import EngineTab from "./EngineTab";
import MenuRulesTab from "./MenuRulesTab";
import HistoryTab from "./HistoryTab";
import { errorMessage, routingApi, SubProductOption } from "./routingApi";

/**
 * Masters > Payment Vendor Routing.
 * Same tabs and rules as the merchant portal's routing page. Transactions keep using the old Vendor Routing
 * until the Routing Engine is switched on.
 */
const PaymentRoutingPage = () => {
  const [tab, setTab] = useState<string | null>("routings");
  const [subProducts, setSubProducts] = useState<SubProductOption[]>([]);

  useEffect(() => {
    routingApi
      .subProducts()
      .then(setSubProducts)
      .catch((e) => toast.error(errorMessage(e, "Could not load the sub-products")));
  }, []);

  return (
    <div className="flex flex-col gap-4 pb-8">
      <div>
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
            <IconRoute size={22} />
          </span>
          <div>
            <h1 className="text-xl font-bold text-slate-900">Payment Vendor Routing</h1>
            <p className="text-sm text-slate-500">
              Choose which vendors a product uses, in what order, with what limits, and which accounts get it.
            </p>
          </div>
        </div>
        <div className="mt-2">
          <BreadCrumb type="Payment Vendor Routing" text="Masters" />
        </div>
      </div>

      <div className="flex items-start gap-2 rounded-lg border border-sky-200 bg-sky-50 px-4 py-3 text-sm text-sky-900">
        <IconInfoCircle size={18} className="mt-0.5 shrink-0" />
        <span>
          Transactions follow these routings only when the <b>Routing Engine</b> is switched on (Routing Engine tab),
          and only for accounts that have a routing assigned. Menus follow routing only for the accounts chosen in the
          Menu Rules tab. Everyone else keeps using the default <b>Vendor Routing</b> master exactly as today, and
          switching the engine Off brings every account back to it.
        </span>
      </div>

      <Tabs value={tab} onChange={setTab} color="teal" keepMounted={false}>
        <Tabs.List>
          <Tabs.Tab value="routings">Routings</Tabs.Tab>
          <Tabs.Tab value="vendors">Product Vendors</Tabs.Tab>
          <Tabs.Tab value="setup">Set Up &amp; Coverage</Tabs.Tab>
          <Tabs.Tab value="check">Check an Account</Tabs.Tab>
          <Tabs.Tab value="engine">Routing Engine</Tabs.Tab>
          <Tabs.Tab value="menus">Menu Rules</Tabs.Tab>
          <Tabs.Tab value="history">History</Tabs.Tab>
        </Tabs.List>

        <div className="pt-4">
          <Tabs.Panel value="routings">
            <RoutingsTab subProducts={subProducts} />
          </Tabs.Panel>
          <Tabs.Panel value="vendors">
            <ProductVendorsTab subProducts={subProducts} />
          </Tabs.Panel>
          <Tabs.Panel value="setup">
            <SetupTab />
          </Tabs.Panel>
          <Tabs.Panel value="check">
            <CheckAccountTab subProducts={subProducts} />
          </Tabs.Panel>
          <Tabs.Panel value="engine">
            <EngineTab />
          </Tabs.Panel>
          <Tabs.Panel value="menus">
            <MenuRulesTab />
          </Tabs.Panel>
          <Tabs.Panel value="history">
            <HistoryTab />
          </Tabs.Panel>
        </div>
      </Tabs>
    </div>
  );
};

export default PaymentRoutingPage;
