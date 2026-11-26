import T from "./locales";

export const LANGS = ["uz", "ru", "en"];
const IDX = { ru: 0, en: 1 };

let current = (() => {
  try { const v = localStorage.getItem("lang"); return LANGS.includes(v) ? v : "uz"; } catch { return "uz"; }
})();
document.documentElement.lang = current;

export const getLang = () => current;

export function setLang(l) {
  if (!LANGS.includes(l)) return;
  current = l;
  document.documentElement.lang = l;
  try { localStorage.setItem("lang", l); } catch { }
}

const fill = (s, p) => (p ? s.replace(/\{(\w+)\}/g, (m, k) => (k in p ? p[k] : m)) : s);

let patterns;
function matchPattern(key) {
  patterns ??= Object.keys(T)
    .filter((k) => /\{\w+\}/.test(k))
    .map((k) => {
      const names = [];
      const src = k.replace(/[.*+?^$()|[\]\\]/g, "\\$&").replace(/\{(\w+)\}/g, (_, n) => { names.push(n); return "(.+?)"; });
      return { k, names, re: new RegExp(`^${src}$`), weight: k.replace(/\{\w+\}/g, "").length };
    })
    .sort((a, b) => b.weight - a.weight);
  for (const { k, names, re } of patterns) {
    const m = key.match(re);
    if (m) return fill(T[k][IDX[current]], Object.fromEntries(names.map((n, i) => [n, m[i + 1]])));
  }
  return null;
}

export function t(key, params) {
  if (current === "uz") return fill(key, params);
  const hit = T[key]?.[IDX[current]];
  if (hit) return fill(hit, params);
  if (!params) {
    const r = matchPattern(key);
    if (r) return r;
  }
  return fill(key, params);
}

export const tmap = (obj) =>
  Object.defineProperties({}, Object.fromEntries(Object.entries(obj).map(([k, v]) => [k, { get: () => t(v), enumerable: true }])));
