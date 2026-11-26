import { describe, expect, it, vi } from "vitest";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import Stepper from "../Stepper";
import { renderApp } from "./utils";

describe("Stepper (− 1 +)", () => {
  it("+ va − tugmalari onChange'ni to'g'ri qiymat bilan chaqiradi", async () => {
    const onChange = vi.fn();
    renderApp(<Stepper qty={3} max={10} onChange={onChange} />);
    await userEvent.click(screen.getByRole("button", { name: "Ko'paytirish" }));
    await userEvent.click(screen.getByRole("button", { name: "Kamaytirish" }));
    expect(onChange.mock.calls).toEqual([[4], [2]]);
  });

  it("zaxira (max) tugaganda + o'chiq turadi", () => {
    renderApp(<Stepper qty={5} max={5} onChange={() => {}} />);
    expect(screen.getByRole("button", { name: "Ko'paytirish" })).toBeDisabled();
  });

  it("qty 1 va pastga tushsa onChange(0) chaqiriladi", async () => {
    const onChange = vi.fn();
    renderApp(<Stepper qty={1} max={5} onChange={onChange} />);
    await userEvent.click(screen.getByRole("button", { name: "Kamaytirish" }));
    expect(onChange).toHaveBeenCalledWith(0);
  });

  it("trashAtOne: qty 1 bo'lsa − o'rniga 'olib tashlash' (axlat qutisi) chiqadi", () => {
    renderApp(<Stepper trashAtOne qty={1} max={5} onChange={() => {}} />);
    expect(screen.getByRole("button", { name: "Savatdan olib tashlash" })).toHaveClass("rm");
    expect(screen.queryByRole("button", { name: "Kamaytirish" })).toBeNull();
  });

  it("trashAtOne: qty 2 va undan ko'p bo'lsa oddiy − tugmasi", () => {
    renderApp(<Stepper trashAtOne qty={2} max={5} onChange={() => {}} />);
    expect(screen.getByRole("button", { name: "Kamaytirish" })).not.toHaveClass("rm");
  });

  it("tugma matnlari tilga mos", () => {
    const { setLang } = renderApp(<Stepper qty={2} max={5} onChange={() => {}} />);
    setLang("ru");
    expect(screen.getByRole("button", { name: "Увеличить" })).toBeInTheDocument();
    setLang("en");
    expect(screen.getByRole("button", { name: "Decrease" })).toBeInTheDocument();
  });
});
