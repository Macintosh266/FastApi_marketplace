import { useEffect, useState } from "react";
import { tmap } from "./lang";

const KEY = "theme";
export const THEMES = tmap({ auto: "Avtomatik", light: "Yorug'", dark: "Qorong'i" });

export function applyTheme(t) {
  if (t === "light" || t === "dark") document.documentElement.dataset.theme = t;
  else delete document.documentElement.dataset.theme;
}
export const savedTheme = () => { try { return localStorage.getItem(KEY) || "dark"; } catch { return "dark"; } };

export function useTheme() {
  const [theme, setTheme] = useState(savedTheme);
  useEffect(() => {
    applyTheme(theme);
    try { localStorage.setItem(KEY, theme); } catch { }
  }, [theme]);
  return [theme, setTheme];
}
