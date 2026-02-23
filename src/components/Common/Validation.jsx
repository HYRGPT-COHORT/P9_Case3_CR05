export const ROLE_OPTIONS = [
  { label: "Project Owner", value: "OWNER" },
  { label: "Assignee", value: "ASSIGNEE" },
];
 
export function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || "").trim());
}
 
export function validateLogin(form) {
  const f = form || {};
  const e = {};
 
  if (!String(f.email || "").trim()) e.email = "Email is required";
  else if (!isValidEmail(f.email)) e.email = "Enter a valid email";
 
  if (!f.password) e.password = "Password is required";
 
  if (!f.role) e.role = "Role is required";
 
  return e;
}
 
export function validateSignup(form) {
  const f = form || {};
  const e = {};
 
  if (!String(f.name || "").trim()) e.name = "Name is required";
 
  if (!String(f.email || "").trim()) e.email = "Email is required";
  else if (!isValidEmail(f.email)) e.email = "Enter a valid email";
 
  if (!f.password) e.password = "Password is required";
  else if (String(f.password).length < 6) e.password = "Password must be 6+ characters";
 
  if (!String(f.profile || "").trim()) e.profile = "Profile image URL is required";
 
  // Backend only accepts OWNER / ASSIGNEE
  if (!f.role) e.role = "Role is required";
 
  return e;
}