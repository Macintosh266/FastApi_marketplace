import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import ru from "../locales/ru";
import en from "../locales/en";

const SRC = join(__dirname, "..");
const files = (d) => readdirSync(d).flatMap((n) => {
  const p = join(d, n);
  if (statSync(p).isDirectory()) return /locales|test/.test(n) ? [] : files(p);
  return /\.jsx?$/.test(n) ? [p] : [];
});
const placeholders = (s) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

describe("tarjima fayllari (ru / en)", () => {
  it("ru va en bir xil kalitlarga ega", () => {
    expect(Object.keys(en).sort()).toEqual(Object.keys(ru).sort());
  });

  it("kodda ishlatilgan har bir t(\"...\") matnining tarjimasi bor", () => {
    const re = /\b(?:t|tr)(?:\.n)?\(\s*"((?:[^"\\]|\\.)*)"/g;
    const used = new Set();
    for (const f of files(SRC)) {
      for (const m of readFileSync(f, "utf8").matchAll(re)) used.add(JSON.parse(`"${m[1]}"`));
    }
    expect(used.size).toBeGreaterThan(100); // skaner ishlayotganini tekshiradi
    const missing = [...used].filter((k) => !(k in ru) || !(k in en));
    expect(missing).toEqual([]);
  });

  it("{o'rinbosar}lar barcha tillarda bir xil", () => {
    const bad = [];
    for (const [k, r] of Object.entries(ru)) {
      const vals = [["ru", r], ["en", en[k]]];
      for (const [lang, v] of vals) {
        const text = typeof v === "string" ? v : Object.values(v).join(" ");
        const need = placeholders(k);
        if (typeof v === "string" && JSON.stringify(placeholders(text)) !== JSON.stringify(need)) bad.push(`${lang}: ${k}`);
      }
    }
    expect(bad).toEqual([]);
  });

  it("ko'plik shakllari to'liq (ru: one/few/many, en: one/other)", () => {
    for (const k of ["{n} ta mahsulot", "{n} ta otziv", "{n} ta baho"]) {
      expect(Object.keys(ru[k])).toEqual(expect.arrayContaining(["one", "few", "many", "other"]));
      expect(Object.keys(en[k])).toEqual(expect.arrayContaining(["one", "other"]));
    }
  });

  it("hech bir tarjima bo'sh emas", () => {
    for (const d of [ru, en]) {
      for (const [k, v] of Object.entries(d)) {
        const vals = typeof v === "string" ? [v] : Object.values(v);
        vals.forEach((x) => expect(x.trim(), k).not.toBe(""));
      }
    }
  });
});
