// Employee types shown in the staff forms.
// `value` is saved as the staff member's employee type (plain text on the server).
// `role` is the system role they get, which decides what they can open in the app.
export const EMPLOYEE_TYPES: { value: string; label: string; role: string }[] = [
  { value: 'ADMIN', label: 'Admin', role: 'ADMIN' },
  { value: 'MANAGER', label: 'Manager', role: 'MANAGER' },
  { value: 'WAITER', label: 'Waiter', role: 'WAITER' },
  { value: 'CHEF', label: 'Chef', role: 'CHEF' },
  { value: 'CASHIER', label: 'Cashier', role: 'CASHIER' },
  { value: 'ACCOUNTANT', label: 'Accountant', role: 'ACCOUNTANT' },
  { value: 'STORE_KEEPER', label: 'Store Keeper', role: 'STORE_KEEPER' },
  { value: 'HUMAN_RESOURCE', label: 'Human Resource', role: 'HUMAN_RESOURCE' },
  { value: 'COO', label: 'COO', role: 'COO' },
  { value: 'AUDITOR', label: 'Auditor', role: 'AUDITOR' },
  { value: 'SUPERVISOR', label: 'Supervisor', role: 'SUPERVISOR' },
  { value: 'Steward', label: 'Steward', role: 'WAITER' },
  { value: 'Bartender', label: 'Bartender', role: 'BARTENDER' },
  { value: 'Security', label: 'Security', role: 'STAFF' },
  { value: 'Kitchen Assistant', label: 'Kitchen Assistant', role: 'KITCHEN_STAFF' },
  { value: 'Driver', label: 'Driver', role: 'STAFF' },
  { value: 'Cleaner', label: 'Cleaner', role: 'STAFF' },
  { value: 'Waitress', label: 'Waitress', role: 'WAITER' },
  { value: 'Host', label: 'Host', role: 'HOST' },
  { value: 'Hostess', label: 'Hostess', role: 'HOSTESS' },
  { value: 'Asst Chef', label: 'Asst Chef', role: 'CHEF' },
  { value: 'Group Accountant', label: 'Group Accountant', role: 'ACCOUNTANT' },
  { value: 'Group HR', label: 'Group HR', role: 'HUMAN_RESOURCE' },
  { value: 'Group Auditor', label: 'Group Auditor', role: 'AUDITOR' },
  { value: 'CEO', label: 'CEO', role: 'ADMIN' },
];

/** The system role for a chosen employee type (falls back to STAFF). */
export const roleForEmployeeType = (type?: string): string =>
  EMPLOYEE_TYPES.find((t) => t.value === type)?.role || (type ? type : 'STAFF');
