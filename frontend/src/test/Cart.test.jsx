import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { flat, renderApp } from "./utils";

const product = { id: 1, name: "Fanta 1.5L", price: "15000", final_price: "15000", discount: "0", stock: 20, market_id: 1 };

// Tarmoq so'rovlari soxtalashtiriladi: server mahsulotni o'zgarishsiz qaytaradi
vi.mock("../api", async (orig) => ({
  ...(await orig()),
  api: vi.fn(async (path) => {
    if (path === "/products/1") return product;
    if (path === "/payments/methods") return [{ code: "cash", enabled: true }];
    return [];
  }),
}));
vi.mock("../auth", () => ({ useAuth: () => ({ user: null }) }));
vi.mock("../map/AddressPicker", () => ({ default: () => null }));

const { CartProvider } = await import("../cart");
const { default: Cart } = await import("../pages/Cart");

function mount(opts) {
  return renderApp(<CartProvider><Cart /></CartProvider>, opts);
}

describe("Savat sahifasi", () => {
  beforeEach(() => {
    localStorage.setItem("cart", JSON.stringify([{ product, quantity: 1 }]));
  });

  it("mahsulot, narx va sarlavhani ko'rsatadi", async () => {
    mount();
    expect(await screen.findByText("Fanta 1.5L")).toBeInTheDocument();
    expect(screen.getByText("1 ta mahsulot")).toBeInTheDocument();
    expect(flat(screen.getByText(/15 000 so'm \/ dona/).textContent)).toContain("15 000 so'm / dona");
  });

  it("+ bosilsa soni va qator summasi oshadi", async () => {
    mount();
    await screen.findByText("Fanta 1.5L");
    await userEvent.click(screen.getByRole("button", { name: "Ko'paytirish" }));
    expect(screen.getByText("2 ta mahsulot")).toBeInTheDocument();
    expect(flat(document.querySelector(".crow .line").textContent)).toBe("30 000 so'm");
  });

  it("soni 1 bo'lganda axlat tugmasi mahsulotni savatdan olib tashlaydi", async () => {
    mount();
    await screen.findByText("Fanta 1.5L");
    await userEvent.click(screen.getByRole("button", { name: "Savatdan olib tashlash" }));
    expect(await screen.findByText("Savatingiz bo'sh")).toBeInTheDocument();
  });

  it("✕ tugmasi mahsulotni olib tashlaydi", async () => {
    mount();
    await screen.findByText("Fanta 1.5L");
    await userEvent.click(screen.getByRole("button", { name: "Fanta 1.5Lni olib tashlash" }));
    expect(await screen.findByText("Savatingiz bo'sh")).toBeInTheDocument();
  });

  it("'Savatni tozalash' hamma narsani o'chiradi va localStorage ham bo'shaydi", async () => {
    mount();
    await screen.findByText("Fanta 1.5L");
    await userEvent.click(screen.getByRole("button", { name: /Savatni tozalash/ }));
    expect(await screen.findByText("Savatingiz bo'sh")).toBeInTheDocument();
    await waitFor(() => expect(JSON.parse(localStorage.getItem("cart"))).toEqual([]));
  });

  it("mehmonga 'Buyurtma berish uchun kiring' havolasi chiqadi", async () => {
    mount();
    expect(await screen.findByRole("link", { name: "Buyurtma berish uchun kiring" })).toHaveAttribute("href", "/login");
  });

  it("til almashganda barcha tugmalar tarjima qilinadi (ru → en)", async () => {
    const { setLang } = mount();
    await screen.findByText("Fanta 1.5L");
    setLang("ru");
    expect(screen.getByRole("button", { name: /Очистить корзину/ })).toBeInTheDocument();
    expect(screen.getByText("1 товар")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Убрать «Fanta 1.5L»" })).toBeInTheDocument();
    expect(flat(within(document.querySelector(".sum")).getByText(/сум/).textContent)).toBe("15 000 сум");
    setLang("en");
    expect(screen.getByRole("button", { name: /Clear cart/ })).toBeInTheDocument();
    expect(screen.getByText("1 item")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Sign in to place an order" })).toBeInTheDocument();
  });

  it("bo'sh savat holati ham tilga mos", async () => {
    localStorage.setItem("cart", "[]");
    const { setLang } = mount({ lang: "ru" });
    await act(async () => {}); // /payments/methods javobini kutamiz
    expect(screen.getByText("Ваша корзина пуста")).toBeInTheDocument();
    setLang("en");
    expect(screen.getByText("Your cart is empty")).toBeInTheDocument();
  });
});
