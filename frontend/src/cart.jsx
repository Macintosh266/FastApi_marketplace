import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { api } from "./api";
import { finalPrice } from "./util";
import { t } from "./lang";

const Ctx = createContext(null);
export const useCart = () => useContext(Ctx);

export function CartProvider({ children }) {
  const [items, setItems] = useState(() => {
    try { return JSON.parse(localStorage.getItem("cart")) || []; } catch { return []; }
  });
  const ref = useRef(items);
  useEffect(() => { ref.current = items; localStorage.setItem("cart", JSON.stringify(items)); }, [items]);

  const refresh = useCallback(async () => {
    const cur = ref.current;
    if (!cur.length) return;
    const fresh = await Promise.all(cur.map((i) => api(`/products/${i.product.id}`).catch(() => null)));
    setItems(cur.map((i, k) => (fresh[k] ? { product: fresh[k], quantity: Math.min(i.quantity, fresh[k].stock) } : null))
      .filter((i) => i && i.quantity > 0));
  }, []);

  function add(product) {
    if (items.length && items[0].product.market_id !== product.market_id) {
      return t("Savatda boshqa do'kon mahsuloti bor. Avval savatni tozalang.");
    }
    setItems((cur) => {
      const found = cur.find((i) => i.product.id === product.id);
      if (found) return cur.map((i) => i === found ? { ...i, quantity: Math.min(i.quantity + 1, product.stock) } : i);
      return [...cur, { product, quantity: 1 }];
    });
    return null;
  }
  const setQty = (id, q) => setItems((c) => c.map((i) => i.product.id === id ? { ...i, quantity: Math.max(1, Math.min(q, i.product.stock)) } : i));
  const remove = (id) => setItems((c) => c.filter((i) => i.product.id !== id));
  const clear = () => setItems([]);
  const total = items.reduce((s, i) => s + finalPrice(i.product) * i.quantity, 0);
  const count = items.reduce((s, i) => s + i.quantity, 0);
  return <Ctx.Provider value={{ items, add, setQty, remove, clear, refresh, total, count }}>{children}</Ctx.Provider>;
}
