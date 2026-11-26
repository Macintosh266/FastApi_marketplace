import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api } from "../api";
import { useAuth } from "../auth";
import { useCart } from "../cart";
import AddressPicker from "../map/AddressPicker";
import Stepper from "../Stepper";
import { Trash } from "../Icons";
import Thumb from "../Thumb";
import { money, hue, finalPrice, discountOf, PAY_METHOD } from "../util";
import { t, tmap } from "../lang";

const PAY_HINT = tmap({ cash: "Buyurtmani olganingizda to'laysiz", payme: "Karta orqali onlayn, Payme xavfsiz sahifasida", card: "Do'kon kartasiga o'tkazasiz, keyin \"To'lov qildim\" tugmasini bosasiz" });
const PAY_ICON = { cash: "💵", payme: "💳", card: "🏦" };

const hasPoint = (a) => a.latitude != null && a.longitude != null;

export default function Cart() {
  const { items, setQty, remove, clear, refresh, total, count } = useCart();
  const { user } = useAuth();
  const nav = useNavigate();
  const [f, setF] = useState({ delivery_type: "pickup", address: "", latitude: null, longitude: null, phone: "", payment_method: "cash" });
  const [methods, setMethods] = useState([{ code: "cash", enabled: true }, { code: "payme", enabled: false }]);
  const [showMap, setShowMap] = useState(false);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [addrs, setAddrs] = useState([]);
  const [addrId, setAddrId] = useState("");
  const autoFilled = useRef(false);

  useEffect(() => { refresh(); }, [refresh]);
  useEffect(() => { api("/payments/methods").then(setMethods).catch(() => {}); }, []);
  useEffect(() => { if (user) api("/users/me/addresses").then(setAddrs).catch(() => {}); }, [user]);

  useEffect(() => {
    if (autoFilled.current || f.delivery_type !== "delivery" || !addrs.length) return;
    autoFilled.current = true;
    if (f.address || f.latitude != null) return;
    const d = addrs.find((a) => a.is_default) || [...addrs].reverse().find(hasPoint) || addrs[0];
    setF((x) => ({ ...x, address: d.address, latitude: d.latitude, longitude: d.longitude }));
    setAddrId(String(d.id)); setShowMap(hasPoint(d));
  }, [f.delivery_type, addrs]); // eslint-disable-line

  if (!items.length) return (
    <div className="empty"><b>{t("Savatingiz bo'sh")}</b><span>{t("Katalogdan kerakli mahsulotlarni tanlang.")}</span><Link to="/" className="btn">{t("Katalogga o'tish")}</Link></div>
  );

  async function order(e) {
    e.preventDefault(); setErr(""); setBusy(true);
    try {
      const created = await api("/orders", { method: "POST", body: {
        items: items.map((i) => ({ product_id: i.product.id, quantity: i.quantity })),
        delivery_type: f.delivery_type,
        address: f.delivery_type === "delivery" ? f.address : undefined,
        latitude: f.delivery_type === "delivery" && f.latitude != null ? f.latitude : undefined,
        longitude: f.delivery_type === "delivery" && f.longitude != null ? f.longitude : undefined,
        phone: f.phone || undefined,
        payment_method: f.payment_method,
      } });
      clear();
      if (f.payment_method === "payme") {
        try { const { url } = await api(`/payments/orders/${created.id}/payme-link`, { method: "POST" }); window.location.assign(url); return; }
        catch { }
      }
      nav("/orders");
    } catch (x) { setErr(x.message); } finally { setBusy(false); }
  }
  return (
    <>
      <h1 className="page">{t("Savat")} <small className="muted">{t("{n} ta mahsulot", { n: count })}</small></h1>
      <div className="cartgrid">
        <section className="panel cartlist">
          {items.map(({ product: p, quantity }) => (
            <div className="crow" key={p.id} style={{ "--h": hue(p.name) }}>
              <Thumb product={p} mini />
              <div className="cinfo"><b>{p.name}</b><span className="muted small">{t("{price} / dona", { price: money(finalPrice(p)) })}{discountOf(p) > 0 && <> <s>{money(p.price)}</s> <b className="off">−{discountOf(p)}%</b></>}</span></div>
              <Stepper qty={quantity} max={p.stock} onChange={(n) => (n < 1 ? remove(p.id) : setQty(p.id, n))} />
              <b className="line">{money(finalPrice(p) * quantity)}</b>
              <button type="button" className="iconbtn danger" aria-label={t("{name}ni olib tashlash", { name: p.name })} title={t("Olib tashlash")} onClick={() => remove(p.id)}><Trash /></button>
            </div>
          ))}
          <button type="button" className="clearbtn" onClick={clear}><Trash /> {t("Savatni tozalash")}</button>
        </section>

        <aside className="panel checkout">
          <div className="sum"><span>{t("Jami")}</span><b>{money(total)}</b></div>
          {!user ? <Link to="/login" className="btn wide">{t("Buyurtma berish uchun kiring")}</Link> : (
            <form onSubmit={order}>
              <label>{t("Qabul qilish usuli")}
                <select value={f.delivery_type} onChange={(e) => setF({ ...f, delivery_type: e.target.value })}>
                  <option value="pickup">{t("Olib ketaman")}</option>
                  <option value="delivery">{t("Yetkazib berish")}</option>
                </select>
              </label>
              {f.delivery_type === "delivery" && (<>
                {addrs.length > 0 && (
                  <label>{t("Saqlangan manzillar")}
                    <select value={addrId} onChange={(e) => {
                      setAddrId(e.target.value);
                      const a = addrs.find((x) => String(x.id) === e.target.value);
                      if (a) { setF({ ...f, address: a.address, latitude: a.latitude, longitude: a.longitude }); setShowMap(hasPoint(a)); }
                      else { setF({ ...f, address: "", latitude: null, longitude: null }); setShowMap(false); }
                    }}>
                      <option value="">{t("Boshqa manzil…")}</option>
                      {addrs.map((a) => <option key={a.id} value={a.id}>{a.is_default ? "★ " : ""}{a.address}{hasPoint(a) ? " 📍" : ""}</option>)}
                    </select>
                  </label>
                )}
                {showMap
                  ? <AddressPicker value={{ address: f.address, latitude: f.latitude, longitude: f.longitude }} onChange={(v) => { setF({ ...f, ...v }); setAddrId(""); }} height={240} />
                  : (<>
                      <label>{t("Manzil")}<input required value={f.address} onChange={(e) => { setF({ ...f, address: e.target.value }); setAddrId(""); }} /></label>
                      <button type="button" className="ghost sm" onClick={() => setShowMap(true)}>{t("🗺 Xaritadan tanlash")}</button>
                    </>)}
              </>)}
              <label>{t("Telefon")} <small className="muted">{t("(bo'sh qolsa profildagi ishlatiladi)")}</small>
                <input pattern="^\+?998[0-9]{9}$" placeholder={user.phone_number || "+998901234567"} value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} />
              </label>
              <fieldset className="paychoice">
                <legend>{t("To'lov usuli")}</legend>
                {methods.map((m) => (
                  <label key={m.code} className={`payopt${f.payment_method === m.code ? " on" : ""}${m.enabled ? "" : " off"}`}>
                    <input type="radio" name="pay" value={m.code} disabled={!m.enabled} checked={f.payment_method === m.code} onChange={() => setF({ ...f, payment_method: m.code })} />
                    <span className="payico" aria-hidden="true">{PAY_ICON[m.code] || "💳"}</span>
                    <span className="paytxt"><b>{PAY_METHOD[m.code] || m.code}</b><small className="muted">{m.enabled ? PAY_HINT[m.code] : t("Hozircha mavjud emas")}</small></span>
                  </label>
                ))}
              </fieldset>
              {err && <p className="alert" role="alert">{err}</p>}
              <button className="wide" disabled={busy}>{busy ? t("Yuborilmoqda…") : f.payment_method === "payme" ? t("Payme orqali to'lash") : t("Buyurtma berish")}</button>
            </form>
          )}
        </aside>
      </div>
    </>
  );
}
