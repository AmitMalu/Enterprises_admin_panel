/**
 * Who is signed in, from the hierarchy id the server put in userInfo at login:
 * SCS-SA-001 -> SA (SuperAdmin), SCS-AD-001 -> AD (Admin), AD-AU-007 -> AU (Admin User), XYZ-WL-001 -> WL ...
 * SuperAdmin has no "role" field in userInfo, so the hierarchy id is the reliable source.
 */
export const getHierarchyRole = (): string => {
  try {
    const info = JSON.parse(localStorage.getItem("userInfo") || "{}");
    const id: string = info?.hierarchyId || "";
    return (id.split("-")[1] || "").toUpperCase();
  } catch {
    return "";
  }
};

export const isSuperAdmin = () => getHierarchyRole() === "SA";

/** Employee Management is for SuperAdmin and Admin only. */
export const canManageEmployees = () => ["SA", "AD"].includes(getHierarchyRole());
