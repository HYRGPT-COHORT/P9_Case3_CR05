import axios from "axios";
 
const BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:9999";
 
function toMessage(data) {
  if (!data) return "Network error";
  if (typeof data === "string") return data;
  if (typeof data?.message === "string") return data.message;
 
  // Spring @Valid often returns a field->message map; join messages
  if (typeof data === "object") {
    const vals = Object.values(data).filter(Boolean).map(String);
    if (vals.length) return vals.join(", ");
  }
  return "Request failed";
}
 
function throwApiError(error) {
  const status = error?.response?.status ?? 0;
  const data = error?.response?.data;
 
  const e = new Error(toMessage(data));
  e.status = status;
  e.data = data;
  throw e;
}
 
export async function signUp({ email, name, password, role, profile }) {
  try {
    const res = await axios.post(
      `${BASE_URL}/api/users`,
      // backend SignUpDTO includes email/name/password/role
      // sending profile is harmless even if backend ignores it
      { email, name, password, role, profile },
      { headers: { "Content-Type": "application/json" } }
    );
    return res.data;
  } catch (err) {
    throwApiError(err);
  }
}
 
export async function login({ email, password, role }) {
  try {
    const res = await axios.post(
      `${BASE_URL}/api/users/login`,
      { email, password, role },
      { headers: { "Content-Type": "application/json" } }
    );
    return res.data;
  } catch (err) {
    throwApiError(err);
  }
}
 
export function getAllUsers() {
  // IMPORTANT: return axios response so callers can do `res.data`
  return axios.get(`${BASE_URL}/api/users`, {
    headers: { "Content-Type": "application/json" },
  });
}