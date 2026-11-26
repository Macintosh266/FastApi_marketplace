import { act, render } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { I18nProvider, useLang } from "../i18n";

// Komponentni til provayderi va router bilan chizadi; tilni testdan turib o'zgartirish mumkin.
export function renderApp(ui, { lang = "uz", route = "/" } = {}) {
  let ctx;
  function Grab() { ctx = useLang(); return null; }
  const utils = render(
    <MemoryRouter initialEntries={[route]} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <I18nProvider><Grab />{ui}</I18nProvider>
    </MemoryRouter>
  );
  const setLang = (l) => act(() => ctx.setLang(l));
  setLang(lang);
  return { ...utils, setLang };
}

// "15 000" dagi ajratuvchi bo'shliqlar brauzerga qarab har xil (NBSP / tor NBSP) — tenglashtiramiz
export const flat = (s) => s.replace(/[\u00a0\u202f]/g, " ");
