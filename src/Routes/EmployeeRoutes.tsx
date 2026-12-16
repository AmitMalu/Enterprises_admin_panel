import { lazy } from "react";
import { Route } from "react-router-dom";

const EmployeesListPage = lazy(() => import("../Pages/Employees/EmployeesListPage"));
const EmployeeFormPage = lazy(() => import("../Pages/Employees/EmployeeFormPage"));
const DepartmentsPage = lazy(() => import("../Pages/Employees/DepartmentsPage"));
const ShiftsPage = lazy(() => import("../Pages/Employees/ShiftsPage"));

// SuperAdmin and Admin only: ProtectedRoutes sends everyone else to the home page; the server checks it again.
export const EmployeeRoutes = (
  <>
    <Route path="/employees" element={<EmployeesListPage />} />
    <Route path="/employees/add" element={<EmployeeFormPage />} />
    <Route path="/employees/departments" element={<DepartmentsPage />} />
    <Route path="/employees/shifts" element={<ShiftsPage />} />
  </>
);
