import { describe, expect, it } from "vitest";
import { screen } from "@testing-library/react";
import { getLang, tn, tr, useT } from "../i18n";
import { renderApp } from "./utils";

describe("i18n: tr / tn", () => {
  it("o'zbekcha — asl matn, tarjimasiz kalit o'zgarishsiz qaytadi", () => {
    renderApp(null, { lang: "uz" });
    expect(tr("Savat")).toBe("Savat");
    expect(tr("Bunday kalit yo'q")).toBe("Bunday kalit yo'q");
  });

  it("ruscha va inglizcha tarjima + o'rinbosarlar", () => {
    const { setLang } = renderApp(null, { lang: "ru" });
    expect(tr("Savat")).toBe("Корзина");
    expect(tr("{name}ni olib tashlash", { name: "Fanta" })).toBe("Убрать «Fanta»");
    setLang("en");
    expect(tr("Savat")).toBe("Cart");
    expect(tr("{name}ni olib tashlash", { name: "Fanta" })).toBe("Remove Fanta");
  });

  it("tarjimasi yo'q kalit ruscha rejimda ham asl matnni qaytaradi", () => {
    renderApp(null, { lang: "ru" });
    expect(tr("Bunday kalit yo'q")).toBe("Bunday kalit yo'q");
  });

  it("string bo'lmagan qiymatga tegmaydi", () => {
    renderApp(null, { lang: "ru" });
    expect(tr(undefined)).toBeUndefined();
    expect(tr("")).toBe("");
  });

  it("ko'plik: ruscha 1 / 2 / 5 / 21", () => {
    renderApp(null, { lang: "ru" });
    expect([1, 2, 5, 21].map((n) => tn("{n} ta mahsulot", n))).toEqual(["1 товар", "2 товара", "5 товаров", "21 товар"]);
  });

  it("ko'plik: inglizcha va o'zbekcha", () => {
    const { setLang } = renderApp(null, { lang: "en" });
    expect([1, 3].map((n) => tn("{n} ta mahsulot", n))).toEqual(["1 item", "3 items"]);
    setLang("uz");
    expect(tn("{n} ta mahsulot", 3)).toBe("3 ta mahsulot");
  });

  it("backend xabarlari tarjima qilinadi (oddiy va o'zgaruvchan qismli)", () => {
    renderApp(null, { lang: "ru" });
    expect(tr("Email yoki parol xato")).toBe("Неверный email или пароль");
    expect(tr("'Non' dan faqat 3 dona qoldi")).toBe("Осталось только 3 шт. товара «Non»");
    expect(tr("Ko'pi bilan 5 ta karta saqlash mumkin")).toBe("Можно сохранить не более 5 карт");
  });

  it("backend xabaridagi holat nomi ham tarjima qilinadi", () => {
    const { setLang } = renderApp(null, { lang: "en" });
    expect(tr("'new' holatidan 'done' holatiga o'tib bo'lmaydi")).toBe("Can't change the status from 'New' to 'Completed'");
    setLang("ru");
    expect(tr("'new' holatidan 'done' holatiga o'tib bo'lmaydi")).toBe("Нельзя перейти из статуса «Новый» в статус «Выполнен»");
  });

  it("til tanlovi localStorage'da saqlanadi va <html lang> yangilanadi", () => {
    const { setLang } = renderApp(null, { lang: "uz" });
    setLang("ru");
    expect(getLang()).toBe("ru");
    expect(localStorage.getItem("lang")).toBe("ru");
    expect(document.documentElement.lang).toBe("ru");
  });

  it("noma'lum tilni qabul qilmaydi", () => {
    const { setLang } = renderApp(null, { lang: "en" });
    setLang("de");
    expect(getLang()).toBe("en");
  });

  it("til almashganda komponent qayta chiziladi", () => {
    function Hello() { const t = useT(); return <p>{t("Savat")}</p>; }
    const { setLang } = renderApp(<Hello />, { lang: "uz" });
    expect(screen.getByText("Savat")).toBeInTheDocument();
    setLang("ru");
    expect(screen.getByText("Корзина")).toBeInTheDocument();
  });
});
