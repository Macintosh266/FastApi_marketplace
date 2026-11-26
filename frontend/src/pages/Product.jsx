import { useEffect, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { api } from "../api";
import { useCart } from "../cart";
import Stepper from "../Stepper";
import Thumb from "../Thumb";
import Picture from "../Picture";
import { Stars } from "../Stars";
import { Reviews, Comments } from "../ProductFeedback";
import { money, finalPrice, discountOf, stickerUrl, brandImageUrl, fileUrl, productImages } from "../util";
import { t } from "../lang";

export default function Product() {
  const { id } = useParams();
  const { hash } = useLocation();
  const { items, add, setQty, remove } = useCart();
  const [p, setP] = useState(null);
  const [meta, setMeta] = useState({ brands: [], cats: [], markets: [] });
  const [err, setErr] = useState("");
  const [note, setNote] = useState("");
  const [rating, setRating] = useState(null);
  const [active, setActive] = useState(0);

  useEffect(() => {
    setP(null); setErr(""); setRating(null); setActive(0);
    api(`/products/${id}`).then(setP).catch((x) => setErr(x.message));
  }, [id]);
  useEffect(() => {
    Promise.all([api("/brands").catch(() => []), api("/categories").catch(() => []), api("/markets").catch(() => [])])
      .then(([brands, cats, markets]) => setMeta({ brands, cats, markets }));
  }, []);

  useEffect(() => {
    if (p && hash) setTimeout(() => document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: "smooth", block: "start" }), 150);
  }, [p, hash]);

  if (err) return <div className="empty"><b>{t("Mahsulot topilmadi")}</b><span>{err}</span><Link to="/" className="btn">{t("Katalogga qaytish")}</Link></div>;
  if (!p) return <p className="muted">{t("Yuklanmoqda…")}</p>;
  const c = items.find((i) => i.product.id === p.id);
  const brand = meta.brands.find((b) => b.id === p.brand_id);
  const cat = meta.cats.find((x) => x.id === p.category_id);
  const market = meta.markets.find((m) => m.id === p.market_id)?.name;

  const stock = p.stock < 1 ? ["out", t("Tugagan")] : p.stock < 5 ? ["low", t("Oz qoldi: {n} dona", { n: p.stock })] : ["in", t("Omborda: {n} dona", { n: p.stock })];
  const gallery = productImages(p).map((i) => i.file);
  const n = gallery.length;
  const cur = Math.min(active, Math.max(n - 1, 0));
  const shown = gallery[cur];
  const go = (d) => setActive((cur + d + n) % n);
  const jump = (id) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });

  return (
    <>
      <p className="backrow"><Link to="/" className="btn ghost sm back"><span aria-hidden="true">←</span> {t("Katalog")}</Link></p>
      <div className="pdetail">
        <div className={`gallery${n > 1 ? " multi" : ""}`}>
          {n > 1 && (
            <div className="gthumbs" role="group" aria-label={t("Mahsulot rasmlari")}>
              {gallery.map((f, i) => (
                <button key={f} type="button" className={`gthumb${i === cur ? " on" : ""}`} aria-label={t("{n}-rasm", { n: i + 1 })} aria-pressed={i === cur} onClick={() => setActive(i)}>
                  <img src={fileUrl("products", f)} alt="" loading="lazy" />
                </button>
              ))}
            </div>
          )}
          {shown ? (
            <div className="stage" tabIndex={n > 1 ? 0 : undefined} aria-roledescription={n > 1 ? "carousel" : undefined}
              onKeyDown={(e) => { if (n > 1 && e.key === "ArrowLeft") go(-1); if (n > 1 && e.key === "ArrowRight") go(1); }}
              onTouchStart={(e) => { e.currentTarget.dataset.x = e.touches[0].clientX; }}
              onTouchEnd={(e) => { const dx = e.changedTouches[0].clientX - Number(e.currentTarget.dataset.x || 0); if (n > 1 && Math.abs(dx) > 40) go(dx < 0 ? 1 : -1); }}>
              <Picture src={fileUrl("products", shown)} alt={p.name} className="stageimg" fallback={p.name[0]} />
              {discountOf(p) > 0 && <em className="tag sale">−{discountOf(p)}%</em>}
              {n > 1 && <>
                <button type="button" className="gnav prev" aria-label={t("Oldingi rasm")} onClick={() => go(-1)}><svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /></svg></button>
                <button type="button" className="gnav next" aria-label={t("Keyingi rasm")} onClick={() => go(1)}><svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /></svg></button>
                <span className="gcount" aria-live="polite">{cur + 1} / {n}</span>
              </>}
            </div>
          ) : (
            <Thumb product={p}>{discountOf(p) > 0 && <em className="tag sale">−{discountOf(p)}%</em>}</Thumb>
          )}
        </div>
        <div className="pinfo">
          <div className="meta">
            {cat && <span className="rolechip">{stickerUrl(cat) && <Picture src={stickerUrl(cat)} className="chipimg" />}{cat.name}</span>}
            {brand && <span className="rolechip">{brandImageUrl(brand) && <Picture src={brandImageUrl(brand)} className="chipimg" />}{brand.name}</span>}{market && <span className="rolechip">🏪 {market}</span>}
          </div>
          <h1>{p.name}</h1>
          <button type="button" className="ratingline" onClick={() => jump("reviews")} aria-label={t("Otzivlarga o'tish")}>
            <Stars value={rating?.average || 0} size={18} />
            <span>{rating?.count ? t("{avg} · {n} ta otziv", { avg: rating.average.toFixed(1), n: rating.count }) : t("Hali baholanmagan")}</span>
          </button>
          <div className="pricebox">
            <div className="priceblock big">
              <b className={`price${discountOf(p) > 0 ? " sale" : ""}`}>{money(finalPrice(p))}</b>
              {discountOf(p) > 0 && <s className="old">{money(p.price)}</s>}
            </div>
            {discountOf(p) > 0 && <span className="saving">{t("Tejaysiz:")} {money(Number(p.price) - finalPrice(p))}</span>}
          </div>
          <p className={`stockline ${stock[0]}`}><i aria-hidden="true" />{stock[1]}</p>
          {p.description && <p className="desc">{p.description}</p>}
          {note && <p className="alert" role="alert">{note}</p>}
          <div className="buy">
            {p.stock < 1 ? <button disabled>{t("Tugagan")}</button>
              : c ? <><Stepper qty={c.quantity} max={p.stock} onChange={(n) => (n < 1 ? remove(p.id) : setQty(p.id, n))} /><Link to="/cart" className="btn">{t("Savatga o'tish")}</Link></>
              : <button onClick={() => setNote(add(p) || "")}>{t("Savatga qo'shish")}</button>}
            <button type="button" className="ghost" onClick={() => jump("comments")}>{t("💬 Kommentlar")}</button>
          </div>
        </div>
      </div>
      <Reviews productId={p.id} onSummary={setRating} />
      <Comments productId={p.id} />
    </>
  );
}
