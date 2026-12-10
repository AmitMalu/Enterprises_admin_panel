import { useEffect, useMemo, useState } from "react";
import { ActionIcon, Indicator, Tooltip } from "@mantine/core";
import { IconBell } from "@tabler/icons-react";
import { useNavigate } from "react-router-dom";
import { filterSidebarByPermissions } from "../../Utils/filterSidebarByPermissions";
import { ALERTS_CHANGED_EVENT, monitoringApi } from "../../Pages/Monitoring/monitoringApi";

/**
 * Open monitoring alerts in the header. Shown only to admins who can open the Monitoring menu.
 * Checks every minute and right after an alert is acted on; a failed check just keeps the last number.
 */
const MonitoringBell = () => {
  const navigate = useNavigate();
  const [open, setOpen] = useState(0);

  const allowed = useMemo(() => {
    try {
      const info = JSON.parse(localStorage.getItem("userInfo") || "{}");
      const role = info?.role || info?.hierarchyId?.split("-")[1] || "";
      const permissions = String(info?.permissions || "")
        .split(",")
        .map((p: string) => p.trim())
        .filter(Boolean);
      return filterSidebarByPermissions(role, permissions).some((m) => m?.label === "Monitoring");
    } catch {
      return false;
    }
  }, []);

  useEffect(() => {
    if (!allowed) return;
    let alive = true;
    const load = () =>
      monitoringApi
        .openCount()
        .then((r) => alive && setOpen(r.open))
        .catch(() => undefined);
    load();
    const t = window.setInterval(load, 60_000);
    window.addEventListener(ALERTS_CHANGED_EVENT, load);
    return () => {
      alive = false;
      window.clearInterval(t);
      window.removeEventListener(ALERTS_CHANGED_EVENT, load);
    };
  }, [allowed]);

  if (!allowed) return null;

  return (
    <Tooltip label={open ? `${open} monitoring alert(s) need review` : "No monitoring alerts to review"}>
      <Indicator label={open > 99 ? "99+" : open} size={18} color="red" disabled={open === 0} offset={4}>
        <ActionIcon
          variant="subtle"
          color="gray"
          size="lg"
          radius="md"
          onClick={() => navigate("/monitoring")}
          aria-label="Monitoring alerts"
          className="!text-slate-300 hover:!bg-white/10"
        >
          <IconBell size={19} />
        </ActionIcon>
      </Indicator>
    </Tooltip>
  );
};

export default MonitoringBell;
