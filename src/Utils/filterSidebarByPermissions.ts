// utils/filterSidebarByPermissions.ts

import { sidebarData } from "../Config/Menus/MenuItems";
import { canManageEmployees, isSuperAdmin } from "./hierarchyRole";

// ─── WL Exclusion Config ─────────────────────────────────────────────────────
// Menus never shown to WL-hierarchy roles (WLAD / WLAU).
export const WL_EXCLUDED_MENUS = ["Masters", "Activity Logs", "Notifications", "Monitoring", "Employee Management"];

// Menus that can never be given to an Admin User / White-label User through permissions. They must stay LAST in
// sidebarData so leaving them out of the permission list does not shift the codes of the other menus.
export const NON_DELEGABLE_MENUS = ["Employee Management"];

// Submenus only the SuperAdmin sees, keyed by parent menu label.
export const SUPER_ADMIN_ONLY_SUBMENUS: Record<string, string[]> = {
  "Employee Management": ["Departments", "Shifts"],
};

// Submenus never shown to WL-hierarchy roles, keyed by parent menu label.
// Add new entries here whenever a submenu needs to be hidden for all WL roles.
export const WL_EXCLUDED_SUBMENUS: Record<string, string[]> = {
  Reports: ["Report Downloads"],
};
// ─────────────────────────────────────────────────────────────────────────────

export const filterSidebarByPermissions = (
  role: string,
  permissions: string[]
) => {
  const isWL = role === "WLAD" || role === "WLAU";
  const isPermissionBased = role === "AU" || role === "WLAU"; // only these roles use permissions

  // Strip WL-excluded submenus from each menu's links for WL roles.
  const getVisibleLinks = (menuLabel: string, links: typeof sidebarData[number]["links"]) => {
    if (!links) return links;
    const excluded = [
      ...(isWL ? WL_EXCLUDED_SUBMENUS[menuLabel] ?? [] : []),
      ...(isSuperAdmin() ? [] : SUPER_ADMIN_ONLY_SUBMENUS[menuLabel] ?? []),
    ];
    return excluded.length ? links.filter((l) => !excluded.includes(l.label)) : links;
  };

  // The list of menus actually visible to this role (excluding dashboard).
  // This must match exactly what the permission-assignment UI shows,
  // so that permission codes (e.g. "01", "04") resolve to the right menus.
  const visibleMenus = sidebarData
    .filter((m) => {
      if (m.link === "/") return false; // Overview (dashboard) is never permission-controlled
      if (isWL && WL_EXCLUDED_MENUS.includes(m.label)) return false;
      return true;
    })
    .map((m) => ({
      ...m,
      links: getVisibleLinks(m.label, m.links),
    }));

  return sidebarData
    .map((menu) => {
      // Always show Dashboard
      if (menu.link === "/") return menu;

      // WL roles never see these menus
      if (isWL && WL_EXCLUDED_MENUS.includes(menu.label)) return null;

      // Employee Management: SuperAdmin and Admin only, never through permissions
      if (NON_DELEGABLE_MENUS.includes(menu.label) && (isPermissionBased || !canManageEmployees())) return null;

      // Strip WL-excluded submenus for this menu
      const visibleLinks = getVisibleLinks(menu.label, menu.links);
      const menuWithFilteredLinks = visibleLinks !== menu.links
        ? { ...menu, links: visibleLinks }
        : menu;

      // WLAD and AD see all remaining menus/submenus without permission filtering
      if (!isPermissionBased) return menuWithFilteredLinks;

      // --- AU / WLAU: permission-based filtering below ---

      // No permissions assigned → only Dashboard
      if (permissions.length === 0) return null;

      // menuCode is the 1-based index within the role's visible menu list,
      // matching the code used when permissions were assigned.
      const menuIndex = visibleMenus.findIndex((m) => m.label === menu.label);
      const menuCode = String(menuIndex + 1).padStart(2, "0");

      // Menu with no sublinks → allow if any permission starts with this menuCode
      if (!visibleLinks) {
        return permissions.some((p) => p.startsWith(menuCode)) ? menuWithFilteredLinks : null;
      }

      // Menu with sublinks → keep only permitted submenus
      const allowedLinks = visibleLinks.filter((_, subIndex) =>
        permissions.includes(menuCode + String(subIndex + 1).padStart(2, "0"))
      );

      return allowedLinks.length > 0 ? { ...menu, links: allowedLinks } : null;
    })
    .filter(Boolean);
};
