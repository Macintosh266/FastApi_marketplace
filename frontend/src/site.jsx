import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { api } from "./api";
import { fileUrl } from "./util";

const DEFAULT = { brand_name: "MarketPlace", logo: null };
const KEY = "site";
const read = () => {
  try {
    const v = JSON.parse(localStorage.getItem(KEY));
    return v && typeof v.brand_name === "string" ? { ...DEFAULT, ...v } : DEFAULT;
  } catch { return DEFAULT; }
};

const Ctx = createContext({ site: DEFAULT, setSite: () => {} });
export const useSite = () => useContext(Ctx);

export function SiteProvider({ children }) {
  const [site, setState] = useState(read);
  const setSite = useCallback((s) => {
    setState(s);
    try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { }
  }, []);

  useEffect(() => { api("/site").then(setSite).catch(() => {}); }, [setSite]);

  useEffect(() => {
    document.title = site.brand_name;
    const url = fileUrl("site", site.logo);
    let link = document.querySelector('link[rel="icon"]');
    if (url) {
      if (!link) { link = document.createElement("link"); link.rel = "icon"; document.head.appendChild(link); }
      link.removeAttribute("type"); link.href = url;
    } else if (link) link.remove();
  }, [site]);

  const value = useMemo(() => ({ site, setSite }), [site, setSite]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
