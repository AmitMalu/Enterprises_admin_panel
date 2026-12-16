import { Navigate, Outlet, useLocation } from "react-router-dom";
import { checkTokenValidity, clearStorage } from "../Utils/utils";
import { getAllowedBaseLinks } from "../Utils/getAllowedBaseLinks";
import { canManageEmployees } from "../Utils/hierarchyRole";

const ProtectedRoutes = () => {
  const token = localStorage.getItem("token");
  const isValid = checkTokenValidity(token);
  const location = useLocation();

  if (!isValid) {
    clearStorage();
    return <Navigate to="/login" />;
  }

  const userInfo = JSON.parse(localStorage.getItem("userInfo") || "{}");
  const role = userInfo?.role || "";
  const permissions = (userInfo?.permissions || "")
    .split(",")
    .map((p: string) => p.trim()) // ["0101", "0203", "0103"]
    .filter(Boolean);

  // A temporary password (given by an admin) must be replaced before anything else can be used.
  if (userInfo?.mustChangePassword === true && location.pathname !== "/change-password") {
    return <Navigate to="/change-password" replace />;
  }

  // Employee Management is for SuperAdmin and Admin only (the server checks this too).
  if (location.pathname.startsWith("/employees") && !canManageEmployees()) {
    return <Navigate to="/" replace />;
  }

  if (role === "AU" || role === "WLAU") {
    const allowedBaseLinks = getAllowedBaseLinks(role, permissions);
    const alwaysAllowedPaths = ["/", "/account/profile", "/change-password"];
    const isAllowed =
      alwaysAllowedPaths.includes(location.pathname) || // Dashboard always allowed
      allowedBaseLinks.some((base) => location.pathname.startsWith(base));

    if (!isAllowed) {
      return <Navigate to="/" replace />;
    }
  }

  return <Outlet />;
};

export default ProtectedRoutes;
