import { describe, expect, it } from "vitest";
import { catIcon, finalPrice, money, PAY_METHOD, PAY_STATUS, ROLE, STATUS } from "../util";
import { THEMES } from "../theme";
import ru from "../locales/ru";
import en from "../locales/en";
import { flat, renderApp } from "./utils";

describe("util: pul va narx", () => {
  it("money() tilga qarab valyuta nomini o'zgartiradi", () => {
    const { setLang } = renderApp(null, { lang: "uz" });
    expect(flat(money(15000))).toBe("15 000 so'm");
    setLang("ru");
    expect(flat(money(15000))).toBe("15 000 сум");
    setLang("en");
    expect(money(15000)).toBe("15,000 UZS");
  });

  it("finalPrice(): chegirmali narx bo'lsa shuni, bo'lmasa oddiy narxni oladi", () => {
    expect(finalPrice({ price: "15000" })).toBe(15000);
    expect(finalPrice({ price: "15000", final_price: "12000" })).toBe(12000);
  });
});

describe("util: statuslar tarjimasi", () => {
  it("STATUS tilga qarab o'zgaradi", () => {
    const { setLang } = renderApp(null, { lang: "uz" });
    expect(STATUS.new).toBe("Yangi");
    setLang("ru");
    expect(STATUS.new).toBe("Новый");
    expect(STATUS.delivering).toBe("Доставляется");
    setLang("en");
    expect(STATUS.canceled).toBe("Canceled");
  });

  it("Object.entries(STATUS) joriy tildagi qiymatlarni qaytaradi", () => {
    renderApp(null, { lang: "en" });
    expect(Object.fromEntries(Object.entries(STATUS)).done).toBe("Completed");
  });

  it("STATUS / PAY_METHOD / PAY_STATUS / ROLE / THEMES ning har bir qiymati ru va en da tarjima qilingan", () => {
    renderApp(null, { lang: "uz" });
    const missing = [];
    for (const [name, map] of Object.entries({ STATUS, PAY_METHOD, PAY_STATUS, ROLE, THEMES })) {
      for (const [k, uz] of Object.entries(map)) {
        if (!(uz in ru) || !(uz in en)) missing.push(`${name}.${k} = ${uz}`);
      }
    }
    expect(missing).toEqual([]);
  });
});

describe("util: kategoriya belgilari", () => {
  it("o'zbekcha, ruscha va inglizcha nomlar bir xil belgini beradi", () => {
    expect(catIcon("Mevalar")).toBe("🍎");
    expect(catIcon("Фрукты")).toBe("🍎");
    expect(catIcon("Fruits")).toBe("🍎");
    expect(catIcon("Noma'lum")).toBe("🛒");
  });
});
