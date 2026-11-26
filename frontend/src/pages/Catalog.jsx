import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { api } from "../api";
import { useCart } from "../cart";
import Stepper from "../Stepper";
import Picture from "../Picture";
import Thumb from "../Thumb";
import { Stars } from "../Stars";
import { money, hue, catIcon, finalPrice, discountOf, stickerUrl } from "../util";
import { t } from "../lang";

const SORTS = [["created_at:desc", "Yangilari"], ["price:asc", "Arzonlari"], ["price:desc", "Qimmatlari"], ["name:asc", "Nomi bo'yicha"], ["rating:desc", "Reytingi yuqori"]];
const PAGE = 20;

export default function Catalog() {
  const { items, add, setQty, remove } = useCart();
  const nav = useNavigate();
  const [sp] = useSearchParams();
  const search = sp.get("q") || "";
  const [data, setData] = useState({ items: [], total: 0 });
  const [loading, setLoading] = useState(true);
  const [cats, setCats] = useState([]);
  const [markets, setMarkets] = useState([]);
  const [q, setQ] = useState({ category_id: "", market_id: "", on_sale: "", sort_by: "created_at", sort_order: "desc", page: 1 });
  const [err, setErr] = useState("");
  const [note, setNote] = useState("");

  useEffect(() => {
    api("/categories").then(setCats).catch(() => {});
    api("/markets").then(setMarkets).catch(() => {});
  }, []);
  useEffect(() => { setQ((c) => (c.page === 1 ? c : { ...c, page: 1 })); }, [search]);
  useEffect(() => {
    let alive = true;
    setLoading(true); setErr("");
    const t = setTimeout(() => {
      api("/products", { query: { ...q, search, page_size: PAGE } })
        .then((res) => {
          if (!alive) return;
          setData((d) => (q.page === 1 ? res : { ...res, items: [...d.items, ...res.items.filter((x) => !d.items.some((y) => y.id === x.id))] }));
        })
        .catch((e) => alive && setErr(e.message))
        .finally(() => alive && setLoading(false));
    }, search ? 250 : 0);
    return () => { alive = false; clearTimeout(t); };
  }, [q, search]);

  const sentinel = useRef(null);
  const hasMore = data.items.length < data.total;
  useEffect(() => {
    const el = sentinel.current;
    if (!el || !hasMore || loading || err) return;
    const io = new IntersectionObserver((e) => {
      if (e[0].isIntersecting) { io.disconnect(); setQ((c) => ({ ...c, page: c.page + 1 })); }
    }, { rootMargin: "600px" });
    io.observe(el);
    return () => io.disconnect();
  }, [hasMore, loading, err, data.items.length]);

  const upd = (patch) => setQ({ ...q, ...patch, page: 1 });
  const marketName = (id) => markets.find((m) => m.id === id)?.name;
  const inCart = (id) => items.find((i) => i.product.id === id);
  const change = (p, n) => (n < 1 ? remove(p.id) : setQty(p.id, n));

  return (
    <>
      <div className="cats" role="tablist" aria-label={t("Kategoriyalar")}>
        <button role="tab" aria-selected={!q.category_id} className={!q.category_id ? "on" : ""} onClick={() => upd({ category_id: "" })}><span className="stk ph" aria-hidden="true">🛒</span>{t("Hammasi")}</button>
        {cats.map((c) => (
          <button key={c.id} role="tab" aria-selected={String(c.id) === String(q.category_id)} className={String(c.id) === String(q.category_id) ? "on" : ""} onClick={() => upd({ category_id: c.id })}>
            <Picture src={stickerUrl(c)} className="stk" fallback={catIcon(c.name)} />{c.name}
          </button>
        ))}
      </div>

      <div className="toolbar">
        <h1>{search ? t("«{q}» bo'yicha natijalar", { q: search }) : t("Barcha mahsulotlar")} <small>{loading && q.page === 1 ? "" : t("{n} ta", { n: data.total })}</small></h1>
        <div>
          <button type="button" className={`chip${q.on_sale ? " on" : ""}`} aria-pressed={!!q.on_sale} onClick={() => upd({ on_sale: q.on_sale ? "" : "true" })}>{t("% Chegirmalar")}</button>
          <select aria-label={t("Do'kon")} value={q.market_id} onChange={(e) => upd({ market_id: e.target.value })}>
            <option value="">{t("Barcha do'konlar")}</option>
            {markets.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
          </select>
          <select aria-label={t("Saralash")} value={`${q.sort_by}:${q.sort_order}`} onChange={(e) => { const [sort_by, sort_order] = e.target.value.split(":"); upd({ sort_by, sort_order }); }}>
            {SORTS.map(([v, l]) => <option key={v} value={v}>{t(l)}</option>)}
          </select>
        </div>
      </div>

      {err && <p className="alert" role="alert">{err} <button type="button" className="ghost sm" onClick={() => setQ((c) => ({ ...c }))}>{t("Qayta urinish")}</button></p>}
      {note && <p className="alert" role="alert">{note} <Link to="/cart" className="btn sm">{t("Savatga o'tish")}</Link></p>}

      <div className="grid">
        {loading && !data.items.length && Array.from({ length: 10 }, (_, i) => <div key={i} className="product skeleton" />)}
        {data.items.map((p) => {
          const c = inCart(p.id);
          return (
            <article className="product" key={p.id} style={{ "--h": hue(p.name) }}>
              <Link to={`/product/${p.id}`} className="plink" aria-label={t("{name} haqida batafsil", { name: p.name })}>
                <Thumb product={p}>
                  {discountOf(p) > 0 && <em className="tag sale">−{discountOf(p)}%</em>}
                  {p.stock > 0 && p.stock < 5 && <em className="tag few">{t("Oz qoldi")}</em>}
                </Thumb>
              </Link>
              <div className="pbody">
                <div className="priceblock">
                  <b className={`price${discountOf(p) > 0 ? " sale" : ""}`}>{money(finalPrice(p))}</b>
                  {discountOf(p) > 0 && <s className="old">{money(p.price)}</s>}
                </div>
                <h3><Link to={`/product/${p.id}`} className="plink">{p.name}</Link></h3>
                <Link to={`/product/${p.id}#reviews`} className="cardrating" aria-label={p.rating_count ? t("Reyting {avg} / 5, {n} ta otziv", { avg: p.rating_avg, n: p.rating_count }) : t("Hali baholanmagan")}>
                  <Stars value={p.rating_avg} size={14} />
                  <span>{p.rating_count ? <><b>{p.rating_avg.toFixed(1)}</b> ({p.rating_count})</> : t("Baholanmagan")}</span>
                </Link>
                <p className="muted small">{marketName(p.market_id)}</p>
                {p.stock < 1 ? <button disabled>{t("Tugagan")}</button>
                  : c ? <Stepper qty={c.quantity} max={p.stock} onChange={(n) => change(p, n)} />
                  : <button onClick={() => setNote(add(p) || "")}>{t("Savatga")}</button>}
              </div>
            </article>
          );
        })}
      </div>

      {!loading && !data.items.length && !err && (
        <div className="empty"><b>{t("Hech narsa topilmadi")}</b><span>{t("Qidiruv so'zini qisqartiring yoki filtrlarni tozalang.")}</span>
          <button className="ghost" onClick={() => { setQ({ ...q, category_id: "", market_id: "", on_sale: "", page: 1 }); nav("/"); }}>{t("Filtrlarni tozalash")}</button></div>
      )}
      {hasMore && !err && <div ref={sentinel} className="more" aria-live="polite">{loading ? t("Yuklanmoqda…") : ""}</div>}
    </>
  );
}
