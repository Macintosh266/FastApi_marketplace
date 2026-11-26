import { t } from "./lang";

export const BASE = import.meta.env.VITE_API_URL || "http://localhost:8000";
const store = {
  get access() { return localStorage.getItem("access_token"); },
  get refresh() { return localStorage.getItem("refresh_token"); },
  set(a, r) { a && localStorage.setItem("access_token", a); r && localStorage.setItem("refresh_token", r); },
  clear() { localStorage.removeItem("access_token"); localStorage.removeItem("refresh_token"); },
};
export const tokens = store;

function errorText(data, status) {
  const details = data?.error?.details;
  if (Array.isArray(details) && details.length) {
    return details.map((d) => `${String(d.field).split(" -> ").pop()}: ${t(String(d.message).replace(/^Value error, /, ""))}`).join("; ");
  }
  const m = data?.error?.message ?? data?.detail ?? details;
  if (!m) return t("Xatolik ({status})", { status });
  if (typeof m === "string") return t(m);
  if (Array.isArray(m)) return m.map((x) => x.msg || x.message || JSON.stringify(x)).join("; ");
  return JSON.stringify(m);
}

async function refreshAccess() {
  if (!store.refresh) return false;
  const r = await fetch(`${BASE}/auth/refresh`, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ refresh_token: store.refresh }),
  });
  if (!r.ok) return false;
  store.set((await r.json()).access_token);
  return true;
}

export async function api(path, { method = "GET", body, form, query, retry = true } = {}) {
  const qs = query
    ? "?" + new URLSearchParams(Object.entries(query).filter(([, v]) => v !== "" && v != null)).toString()
    : "";
  const headers = {};
  if (store.access) headers.Authorization = `Bearer ${store.access}`;
  let payload;
  if (form) { headers["Content-Type"] = "application/x-www-form-urlencoded"; payload = new URLSearchParams(form); }
  else if (body instanceof FormData) { payload = body; }
  else if (body) { headers["Content-Type"] = "application/json"; payload = JSON.stringify(body); }

  const res = await fetch(`${BASE}${path}${qs}`, { method, headers, body: payload });
  if (res.status === 401 && retry && store.refresh && (await refreshAccess())) {
    return api(path, { method, body, form, query, retry: false });
  }
  if (res.status === 204) { if (import.meta.env.DEV) console.log(`[api] ${method} ${path}${qs} → 204`); return null; }
  const data = await res.json().catch(() => null);
  if (import.meta.env.DEV) console.log(`[api] ${method} ${path}${qs} → ${res.status}`, data);
  if (!res.ok) {
    if (res.status === 401) { store.clear(); window.dispatchEvent(new Event("auth:logout")); }
    throw new Error(errorText(data, res.status));
  }
  return data;
}
