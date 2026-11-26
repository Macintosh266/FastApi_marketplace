import { createContext, useContext, useEffect, useState, useCallback } from "react";
import { api, tokens } from "./api";

const Ctx = createContext(null);
export const useAuth = () => useContext(Ctx);
export const isAdmin = (u) => u && (u.role === "admin" || u.role === "super_admin");
export const isStaff = (u) => u && u.role !== "user";
export const isSuper = (u) => u && u.role === "super_admin";

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);

  const logout = useCallback(() => { tokens.clear(); setUser(null); }, []);

  useEffect(() => {
    window.addEventListener("auth:logout", logout);
    return () => window.removeEventListener("auth:logout", logout);
  }, [logout]);

  useEffect(() => {
    (tokens.access ? api("/auth/me").then(setUser).catch(() => {}) : Promise.resolve()).finally(() => setReady(true));
  }, []);

  async function login(email, password) {
    const d = await api("/auth/login", { method: "POST", form: { username: email, password } });
    tokens.set(d.access_token, d.refresh_token);
    setUser(d.user);
  }
  async function register(data) {
    await api("/auth/register", { method: "POST", body: data });
    await login(data.email, data.password);
  }
  return <Ctx.Provider value={{ user, setUser, ready, login, register, logout }}>{children}</Ctx.Provider>;
}
