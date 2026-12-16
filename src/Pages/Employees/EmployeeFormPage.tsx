import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button, MultiSelect, Select, TextInput } from "@mantine/core";
import { IconCheck, IconKey, IconShieldLock, IconUserPlus } from "@tabler/icons-react";
import { toast } from "react-toastify";
import BreadCrumb from "../../Components/Molecules/BreadCrumb";
import PermissionPicker from "./PermissionPicker";
import { isSuperAdmin } from "../../Utils/hierarchyRole";
import {
  AdminOption,
  Department,
  EmployeeAction,
  employeeApi,
  errorMessage,
  parseCodes,
  Shift,
  todayIso,
  WEEK_DAYS,
} from "./employeeApi";

const card = "rounded-xl border border-slate-200 bg-white shadow-sm";
const EMAIL = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;

type Errors = Partial<Record<"name" | "email" | "mobileNumber" | "departmentId" | "shiftId" | "joiningDate" | "parentAccount", string>>;

/** Employee Management > Add Employee: creates the login account and the employee profile in one step. */
const EmployeeFormPage = () => {
  const navigate = useNavigate();
  const superAdmin = isSuperAdmin();

  const [departments, setDepartments] = useState<Department[]>([]);
  const [shifts, setShifts] = useState<Shift[]>([]);
  const [admins, setAdmins] = useState<AdminOption[]>([]);
  const [loading, setLoading] = useState(true);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [mobile, setMobile] = useState("");
  const [departmentId, setDepartmentId] = useState<string | null>(null);
  const [shiftId, setShiftId] = useState<string | null>(null);
  const [joiningDate, setJoiningDate] = useState(todayIso());
  const [designation, setDesignation] = useState("");
  const [weeklyOff, setWeeklyOff] = useState<string[]>(["SUNDAY"]);
  const [parentAccount, setParentAccount] = useState<string | null>(null);
  const [permissions, setPermissions] = useState<string[]>([]);
  const [showPermissions, setShowPermissions] = useState(false);

  const [errors, setErrors] = useState<Errors>({});
  const [busy, setBusy] = useState(false);
  const [created, setCreated] = useState<EmployeeAction | null>(null);

  useEffect(() => {
    Promise.all([employeeApi.departments("EMPLOYEE"), employeeApi.shifts(), employeeApi.admins()])
      .then(([d, s, a]) => {
        setDepartments(d);
        setShifts(s);
        setAdmins(a);
        const morning = s.find((x) => x.code === "MORNING") ?? s[0];
        if (morning) setShiftId(String(morning.id));
        if (a.length === 1) setParentAccount(a[0].id);
      })
      .catch((e) => toast.error(errorMessage(e, "Could not load the form")))
      .finally(() => setLoading(false));
  }, []);

  const department = useMemo(() => departments.find((d) => String(d.id) === departmentId) ?? null, [departments, departmentId]);
  const preset = useMemo(() => parseCodes(department?.defaultPermissions), [department]);

  const chooseDepartment = (id: string | null) => {
    setDepartmentId(id);
    const d = departments.find((x) => String(x.id) === id);
    setPermissions(parseCodes(d?.defaultPermissions)); // the new department's preset replaces the ticks
  };

  const validate = (): Errors => {
    const e: Errors = {};
    if (!/^\p{L}[\p{L} .'-]{1,99}$/u.test(name.trim())) e.name = "Enter the full name (letters only, at least 2 characters).";
    if (!EMAIL.test(email.trim())) e.email = "Enter a valid official email address.";
    if (!/^\d{10}$/.test(mobile)) e.mobileNumber = "Mobile number must be 10 digits.";
    if (!departmentId) e.departmentId = "Select a department.";
    if (!shiftId) e.shiftId = "Select a shift.";
    if (!joiningDate) e.joiningDate = "Select the joining date.";
    if (superAdmin && !parentAccount) e.parentAccount = "Select the Admin this employee belongs to.";
    return e;
  };

  const submit = async () => {
    const e = validate();
    setErrors(e);
    if (Object.keys(e).length) {
      toast.error("Please correct the highlighted fields.");
      return;
    }
    const extra = permissions.filter((c) => !preset.includes(c));
    const removed = preset.filter((c) => !permissions.includes(c));

    setBusy(true);
    try {
      const result = await employeeApi.create({
        name: name.trim(),
        email: email.trim(),
        mobileNumber: mobile,
        departmentId: Number(departmentId),
        joiningDate,
        shiftId: Number(shiftId),
        designation: designation.trim() || null,
        weeklyOff,
        extraPermissions: extra,
        removedPermissions: removed,
        parentAccount: superAdmin ? parentAccount : null,
      });
      setCreated(result);
      toast.success("Employee created");
    } catch (err) {
      toast.error(errorMessage(err, "Could not create the employee"));
    } finally {
      setBusy(false);
    }
  };

  const reset = () => {
    setCreated(null);
    setName("");
    setEmail("");
    setMobile("");
    setDepartmentId(null);
    setDesignation("");
    setWeeklyOff(["SUNDAY"]);
    setPermissions([]);
    setErrors({});
    setJoiningDate(todayIso());
  };

  const header = (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-teal-600">
            <IconUserPlus size={22} />
          </span>
          <div>
            <h1 className="text-xl font-bold text-slate-900">Onboard New Employee</h1>
            <p className="text-sm text-slate-500">Create the employee account and assign its department in one step.</p>
          </div>
        </div>
        <div className="mt-2">
          <BreadCrumb type="Add Employee" text="Employee Management" />
        </div>
      </div>
      <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200">
        Employee code generated automatically
      </span>
    </div>
  );

  if (created) {
    const e = created.employee;
    return (
      <div className="flex flex-col gap-4 pb-8">
        {header}
        <div className={`${card} p-6`}>
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
              <IconCheck size={22} />
            </span>
            <div>
              <div className="text-lg font-semibold text-slate-900">{e.name} was added</div>
              <div className="text-sm text-slate-500">
                Employee code <span className="font-mono font-semibold text-slate-800">{e.employeeCode}</span> · {e.departmentName} · {e.shiftLabel}
              </div>
            </div>
          </div>
          <ul className="mt-4 flex flex-col gap-2 text-sm">
            <li className={created.emailRequested ? "text-emerald-700" : "text-rose-700"}>
              {created.emailRequested
                ? `The temporary password was emailed to ${e.email}.`
                : "The email with the temporary password could not be sent. Use “Reset password” on the employee list to try again."}
            </li>
            <li className={created.smsRequested ? "text-emerald-700" : "text-slate-500"}>
              {created.smsRequested ? `The temporary password was sent by SMS to ${e.mobileNumber}.` : created.smsNote ?? "No SMS was sent."}
            </li>
            {created.warnings
              .filter((w) => w !== created.smsNote)
              .map((w) => (
                <li key={w} className="text-amber-700">
                  {w}
                </li>
              ))}
          </ul>
          <p className="mt-4 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-500">
            The password is not shown here for safety. The employee must choose a new password the first time they sign in, and can only sign in during their shift.
          </p>
          <div className="mt-5 flex gap-3">
            <Button color="teal" onClick={() => navigate("/employees")}>
              Go to employee list
            </Button>
            <Button variant="default" onClick={reset}>
              Add another employee
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4 pb-8">
      {header}

      <div className={`${card} p-5`}>
        <div className="mb-4">
          <div className="text-base font-semibold text-slate-900">Employee details</div>
          <div className="text-sm text-slate-500">Enter the identity, department and work-schedule information.</div>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <TextInput label="Full name" required maxLength={100} placeholder="e.g. Rajesh Kumar" value={name}
            onChange={(e) => setName(e.currentTarget.value)} error={errors.name} />
          <TextInput label="Official email ID" required maxLength={150} placeholder="rajesh@company.in" value={email}
            onChange={(e) => setEmail(e.currentTarget.value)} error={errors.email} />
          <TextInput label="Mobile number" required placeholder="9876543210" maxLength={10} inputMode="numeric"
            leftSection={<span className="text-xs text-slate-500">+91</span>} leftSectionWidth={42} value={mobile}
            onChange={(e) => setMobile(e.currentTarget.value.replace(/\D/g, ""))} error={errors.mobileNumber} />

          <Select label="Department" required placeholder="Select department" value={departmentId}
            data={departments.map((d) => ({ value: String(d.id), label: d.name }))}
            onChange={chooseDepartment} error={errors.departmentId} disabled={loading} allowDeselect={false} />
          <TextInput label="Joining date" required type="date" value={joiningDate}
            onChange={(e) => setJoiningDate(e.currentTarget.value)} error={errors.joiningDate} />
          <Select label="Assigned shift" required value={shiftId}
            data={shifts.map((s) => ({ value: String(s.id), label: s.label }))}
            onChange={setShiftId} error={errors.shiftId} disabled={loading} allowDeselect={false} />

          <TextInput label="Designation" maxLength={100} placeholder="e.g. Support Executive" value={designation}
            onChange={(e) => setDesignation(e.currentTarget.value)} />
          <MultiSelect label="Weekly off" data={WEEK_DAYS} value={weeklyOff} onChange={setWeeklyOff}
            description="Login is blocked on these days" placeholder="None" clearable />
          {superAdmin && (
            <Select label="Admin account" required placeholder="Select Admin" value={parentAccount}
              data={admins.map((a) => ({ value: a.id, label: `${a.name} (${a.id})` }))}
              onChange={setParentAccount} error={errors.parentAccount} searchable allowDeselect={false} />
          )}
        </div>

        <div className="mt-5 grid grid-cols-1 gap-3 md:grid-cols-2">
          <div className="flex gap-3 rounded-lg bg-sky-50 p-3 text-sm text-sky-900">
            <IconShieldLock size={20} className="mt-0.5 shrink-0" />
            <div>
              <div className="font-semibold">Department controls access</div>
              The menus the employee can open start from the selected department. You can adjust them below for this employee only.
            </div>
          </div>
          <div className="flex gap-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
            <IconKey size={20} className="mt-0.5 shrink-0" />
            <div>
              <div className="font-semibold">Temporary password</div>
              A random password is generated and sent by email (and by SMS when it is switched on). It must be changed on the first login.
            </div>
          </div>
        </div>
      </div>

      <div className={`${card} p-5`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-base font-semibold text-slate-900">Menu access</div>
            <div className="text-sm text-slate-500">
              {department
                ? `Starting from the ${department.name} department. Anything you change is marked added or removed.`
                : "Select a department first; its menus are ticked for you."}
            </div>
          </div>
          <Button variant="default" size="xs" onClick={() => setShowPermissions((v) => !v)} disabled={!department}>
            {showPermissions ? "Hide menus" : "Adjust menus"}
          </Button>
        </div>
        {department && !showPermissions && (
          <div className="mt-3 text-sm text-slate-600">
            {permissions.length} menu {permissions.length === 1 ? "permission" : "permissions"} selected
            {permissions.length !== preset.length || permissions.some((p) => !preset.includes(p)) ? " (changed from the department)" : " (as the department)"}.
          </div>
        )}
        {department && showPermissions && (
          <div className="mt-4">
            <PermissionPicker value={permissions} onChange={setPermissions} presetCodes={preset} />
          </div>
        )}
      </div>

      <div className="flex justify-end gap-3">
        <Button variant="default" onClick={() => navigate("/employees")} disabled={busy}>
          Cancel
        </Button>
        <Button color="teal" onClick={submit} loading={busy} leftSection={<IconUserPlus size={16} />}>
          Create employee
        </Button>
      </div>
    </div>
  );
};

export default EmployeeFormPage;
