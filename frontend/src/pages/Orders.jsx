import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";
import { useProductNames } from "../hooks";
import { mapLinks } from "../map/geo";
import { money, dt, STATUS, PAY_METHOD, PAY_STATUS, fmtCardNumber } from "../util";
import { t } from "../lang";

const locked = (o) => o.payment && o.payment.method !== "cash" && ["paid", "review"].includes(o.payment.status);

function Steps({ status, type }) {
  if (status === "canceled") return <span className="badge canceled">{t("Bekor qilindi")}</span>;
  const steps = type === "delivery" ? ["new", "confirmed", "delivering", "done"] : ["new", "confirmed", "done"];
  const at = steps.indexOf(status);
  return (
    <ol className="steps">
      {steps.map((s, i) => <li key={s} className={i < at || status === "done" ? "past" : i === at ? "now" : ""}>{STATUS[s]}</li>)}
    </ol>
  );
}

export default function Orders() {
  const [data, setData] = useState({ items: [], total: 0 });
  const [page, setPage] = useState(1);
  const [err, setErr] = useState("");
  const [loaded, setLoaded] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [cancelErr, setCancelErr] = useState({});
  const [payBusy, setPayBusy] = useState(null);
  const [tc, setTc] = useState(null);
  const [copied, setCopied] = useState(false);
  const load = useCallback(
    () => api("/orders/me", { query: { page, page_size: 10 } }).then(setData).catch((e) => setErr(e.message)).finally(() => setLoaded(true)),
    [page],
  );
  useEffect(() => { load(); }, [load]);
  const needTc = data.items.some((o) => o.payment?.method === "card" && o.payment.status !== "paid" && o.status !== "canceled");
  useEffect(() => { if (needTc && !tc) api("/payments/transfer-card").then(setTc).catch(() => {}); }, [needTc, tc]);
  const copy = (text) => { navigator.clipboard?.writeText(text).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); }).catch(() => {}); };
  async function transferDone(o) {
    setPayBusy(o.id); setCancelErr((m) => ({ ...m, [o.id]: "" }));
    try {
      const upd = await api(`/payments/orders/${o.id}/transfer-done`, { method: "POST" });
      setData((d) => ({ ...d, items: d.items.map((x) => (x.id === upd.id ? upd : x)) }));
    } catch (x) { setCancelErr((m) => ({ ...m, [o.id]: x.message })); } finally { setPayBusy(null); }
  }

  async function cancel(o) {
    if (!confirm(t("Buyurtma #{id} bekor qilinsinmi?", { id: o.id }))) return;
    setBusyId(o.id); setCancelErr((m) => ({ ...m, [o.id]: "" }));
    try {
      const upd = await api(`/orders/${o.id}/cancel`, { method: "POST" });
      setData((d) => ({ ...d, items: d.items.map((x) => (x.id === upd.id ? upd : x)) }));
    } catch (x) {
      setCancelErr((m) => ({ ...m, [o.id]: x.message }));
      load();
    } finally { setBusyId(null); }
  }
  async function pay(o) {
    setPayBusy(o.id); setCancelErr((m) => ({ ...m, [o.id]: "" }));
    try { const { url } = await api(`/payments/orders/${o.id}/payme-link`, { method: "POST" }); window.location.assign(url); }
    catch (x) { setCancelErr((m) => ({ ...m, [o.id]: x.message })); setPayBusy(null); }
  }
  const name = useProductNames(data.items.flatMap((o) => o.items.map((i) => i.product_id)));
  const pages = Math.max(1, Math.ceil(data.total / 10));

  return (
    <>
      <h1 className="page">{t("Buyurtmalarim")}</h1>
      {err && <p className="alert" role="alert">{err}</p>}
      {data.items.map((o) => (
        <article className="order" key={o.id}>
          <header>
            <div><b>{t("Buyurtma #{id}", { id: o.id })}</b><span className="muted small"> {dt(o.created_at)} · {o.delivery_type === "delivery" ? t("Yetkazib berish") : t("Olib ketish")}</span></div>
            <b>{money(o.total_price)}</b>
          </header>
          {o.delivery_type === "delivery" && (o.address || o.latitude != null) && (
            <p className="small muted">{t("Manzil:")} {o.address || t("xaritadagi nuqta")}{o.latitude != null && <> · <a href={mapLinks(o.latitude, o.longitude).osm} target="_blank" rel="noreferrer">{t("xaritada")}</a></>}</p>
          )}
          {(() => { const pm = o.payment?.method || "cash", ps = o.payment?.status || "pending"; return (<>
            <p className="payline">
              <span className="muted small">{t("To'lov:")}</span> <b>{PAY_METHOD[pm]}</b>
              <span className={`badge pay-${ps}`}>{PAY_STATUS[ps]}</span>
              {pm === "payme" && ps === "pending" && o.status !== "canceled" && (
                <button type="button" className="sm" disabled={payBusy === o.id} onClick={() => pay(o)}>{payBusy === o.id ? t("Ochilmoqda…") : t("💳 Payme orqali to'lash")}</button>
              )}
            </p>
            {pm === "card" && ps !== "paid" && o.status !== "canceled" && (
              <div className="transferbox">
                {tc?.enabled ? (<>
                  <p><b>{t("Quyidagi kartaga {sum} o'tkazing", { sum: money(o.total_price) })}</b></p>
                  <div className="tcnum">
                    <code>{fmtCardNumber(tc.number)}</code>
                    <button type="button" className="ghost sm" onClick={() => copy(tc.number)}>{copied ? t("✓ Nusxalandi") : t("📋 Nusxalash")}</button>
                  </div>
                  {tc.holder && <p className="small muted">{t("Karta egasi:")} {tc.holder}</p>}
                  <p className="small muted">{tc.note || t("To'lov izohiga buyurtma raqamini (#{id}) yozing.", { id: o.id })}</p>
                </>) : <p className="muted small">{tc ? t("Do'kon kartasi hozircha ko'rsatilmagan — do'kon bilan bog'laning.") : t("Karta ma'lumotlari yuklanmoqda…")}</p>}
                {ps === "pending"
                  ? <button type="button" disabled={payBusy === o.id} onClick={() => transferDone(o)}>{payBusy === o.id ? t("Yuborilmoqda…") : t("✅ To'lov qildim")}</button>
                  : <p className="small">{t("⏳ To'lovingiz do'kon tomonidan tekshirilmoqda…")}</p>}
              </div>
            )}
          </>); })()}
          <Steps status={o.status} type={o.delivery_type} />
          <ul className="lines">
            {o.items.map((i) => <li key={i.id}><span>{name(i.product_id)} <small className="muted">× {i.quantity}</small></span><span>{money(i.price * i.quantity)}</span></li>)}
          </ul>
          {o.status === "new" && !locked(o) && (
            <div className="order-actions">
              <button type="button" className="ghost cancelbtn" disabled={busyId === o.id} onClick={() => cancel(o)}>
                {busyId === o.id ? t("Bekor qilinmoqda…") : t("Buyurtmani bekor qilish")}
              </button>
              <span className="muted small">{t("Do'kon qabul qilgunga qadar bekor qilish mumkin")}</span>
            </div>
          )}
          {cancelErr[o.id] && <p className="alert" role="alert">{cancelErr[o.id]}</p>}
        </article>
      ))}
      {loaded && !data.items.length && !err && (
        <div className="empty"><b>{t("Hali buyurtma bermagansiz")}</b><span>{t("Birinchi buyurtmangizni katalogdan boshlang.")}</span><Link to="/" className="btn">{t("Katalogga o'tish")}</Link></div>
      )}
      {pages > 1 && (
        <div className="pager">
          <button className="ghost" disabled={page <= 1} onClick={() => setPage(page - 1)}>{t("Oldingi")}</button>
          <span>{page} / {pages}</span>
          <button className="ghost" disabled={page >= pages} onClick={() => setPage(page + 1)}>{t("Keyingi")}</button>
        </div>
      )}
    </>
  );
}
