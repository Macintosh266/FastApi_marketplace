import { createContext, Fragment, useCallback, useContext, useEffect, useState } from "react";
import { api } from "./api";
import { useAuth } from "./auth";
import { LANGS, getLang, setLang, t } from "./lang";

const Ctx = createContext({ lang: "uz", change: () => {} });
export const useLang = () => useContext(Ctx);

export function LangProvider({ children }) {
  const { user, setUser } = useAuth();
  const [lang, setCurrent] = useState(getLang);

  useEffect(() => {
    const l = user?.language;
    if (l && l !== getLang()) { setLang(l); setCurrent(l); }
  }, [user?.language]);

  const change = useCallback(async (l) => {
    setLang(l);
    setCurrent(l);
    if (user) {
      try { setUser(await api("/users/me", { method: "PUT", body: { language: l } })); } catch { }
    }
  }, [user, setUser]);

  return <Ctx.Provider value={{ lang, change }}><Fragment key={lang}>{children}</Fragment></Ctx.Provider>;
}

export function LangSwitch() {
  const { lang, change } = useLang();
  return (
    <select className="langsel" aria-label={t("Til")} value={lang} onChange={(e) => change(e.target.value)}>
      {LANGS.map((l) => <option key={l} value={l}>{l.toUpperCase()}</option>)}
    </select>
  );
}
