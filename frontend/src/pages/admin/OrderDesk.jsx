import { useEffect, useState } from "react";
import { api } from "../../api";
import { useAuth, isSuper } from "../../auth";
import LazyMap from "../../map/LazyMap";
import { mapLinks } from "../../map/geo";
import { useProductNames } from "../../hooks";
import { money, dt, STATUS, PAY_METHOD, PAY_STATUS } from "../../util";
import { t, tmap } from "../../lang";

const NEXT = { new: ["confirmed", "canceled"], confirmed: ["delivering", "canceled"], delivering: ["done", "canceled"], done: [], canceled: [] };
const LABEL = tmap({ confirmed: "Tasdiqlash", delivering: "Yetkazishga berish", done: "Yakunlash", canceled: "Bekor qilish" });
const PAGE = 20;

function OrderRow({ order, open, busy, onToggle, onMove, onPay }) {
  const name = useProductNames(open ? order.items.map((i) => i.product_id) : []);
  const qty = order.items.reduce((n, i) => n + i.quantity, 0);
  const pm = order.payment?.method || "cash", ps = order.payment?.status || "pending";
  const unpaid = pm !== "cash" && ps !== "paid";
  const needRefund = pm !== "cash" && ps === "paid" && order.status === "canceled";
  const cardCheck = pm === "card" && ps !== "paid" && order.status !== "canceled";
  return (
    <article className="order">
      <div className="orow-head">
        <div className="orow-main">
          <div><b>{t("Buyurtma #{id}", { id: order.id })}</b> <span className={`badge ${order.status}`}>{STATUS[order.status]}</span> <span className={`badge pay-${ps}`}>{PAY_METHOD[pm]} · {PAY_STATUS[ps]}</span></div>
          <div className="muted small">
            {dt(order.created_at)} · {order.delivery_type === "delivery" ? t("Yetkazib berish") : t("Olib ketish")} · {order.phone} · {t("{n} dona", { n: qty })}
          </div>
        </div>
        <div className="orow-side">
          <b>{money(order.total_price)}</b>
          <button type="button" className="ghost sm" aria-expanded={open} onClick={onToggle}>{open ? t("Yopish") : t("Batafsil")}</button>
        </div>
      </div>

      {open && (
        <div className="orow-body">
          {order.address && <p className="small muted">{t("Manzil:")} {order.address}</p>}
          {order.latitude != null && order.longitude != null && (<>
            <LazyMap value={{ lat: order.latitude, lng: order.longitude }} readOnly height={220} />
            <div className="maplinks">
              <a className="pillbtn route" href={mapLinks(order.latitude, order.longitude).route} target="_blank" rel="noreferrer">{t("Yo'nalishni ochish")}</a>
              <a className="pillbtn big" href={mapLinks(order.latitude, order.longitude).osm} target="_blank" rel="noreferrer">{t("Katta xaritada")}</a>
            </div>
          </>)}
          <ul className="lines">
            {order.items.map((i) => <li key={i.id}><span>{name(i.product_id)} <small className="muted">× {i.quantity}</small></span><span>{money(i.price * i.quantity)}</span></li>)}
          </ul>
          {unpaid && order.status !== "canceled" && pm === "payme" && <p className="small muted">{t("Payme orqali to'lov hali kelmagan — to'lovdan keyin davom ettirish mumkin.")}</p>}
          {cardCheck && (
            <div className="transferbox">
              <p className="small">{ps === "review" ? t("Mijoz kartaga o'tkazma qilganini bildirdi — pul kartaga tushganini tekshiring.") : t("Mijoz hali kartaga o'tkazma qilmagan.")}</p>
              <div className="statusbtns">
                <button type="button" disabled={busy} onClick={() => onPay(order, "confirm")}>{t("✓ Pul tushdi (tasdiqlash)")}</button>
                {ps === "review" && <button type="button" className="ghost" disabled={busy} onClick={() => onPay(order, "reject")}>{t("✗ Pul tushmadi")}</button>}
              </div>
            </div>
          )}
          {needRefund && <p className="alert" role="alert">{pm === "payme" ? t("Buyurtma bekor qilingan, lekin mijoz Payme orqali to'lagan. Pulni Payme kabinetidan qaytaring.") : t("Buyurtma bekor qilingan, lekin to'lov tasdiqlangan. O'tkazilgan pulni mijozga qaytaring.")}</p>}
          <div className="statusbtns">
            {NEXT[order.status].length === 0
              ? <span className="muted small">{t("Bu buyurtma yakunlangan — holatini o'zgartirib bo'lmaydi.")}</span>
              : NEXT[order.status].map((s) => (
                <button key={s} className={s === "canceled" ? "ghost cancelbtn" : ""} disabled={busy || (unpaid && s !== "canceled")} onClick={() => onMove(order, s)}>{LABEL[s]}</button>
              ))}
          </div>
        </div>
      )}
    </article>
  );
}

export default function OrderDesk() {
  const { user } = useAuth();
  const sup = isSuper(user);
  const [filter, setFilter] = useState({ status: "", order_id: "" });
  const [idInput, setIdInput] = useState("");
  const [page, setPage] = useState(1);
  const [tick, setTick] = useState(0);
  const [data, setData] = useState({ items: [], total: 0 });
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");
  const [openId, setOpenId] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    setLoading(true); setErr("");
    api("/orders", { query: { ...filter, page, page_size: PAGE } })
      .then((res) => alive && setData((d) => (page === 1 ? res : { ...res, items: [...d.items, ...res.items.filter((x) => !d.items.some((y) => y.id === x.id))] })))
      .catch((e) => alive && setErr(e.message))
      .finally(() => alive && setLoading(false));
    return () => { alive = false; };
  }, [filter, page, tick]);

  const setStatus = (status) => { setFilter((f) => ({ ...f, status })); setPage(1); setOpenId(null); };
  const search = (e) => { e.preventDefault(); setFilter((f) => ({ ...f, order_id: idInput.trim() })); setPage(1); setOpenId(null); };
  const clearSearch = () => { setIdInput(""); setFilter((f) => ({ ...f, order_id: "" })); setPage(1); };
  const refresh = () => { setPage(1); setTick((t) => t + 1); };

  async function move(order, status) {
    if (status === "canceled" && !confirm(t("Buyurtma #{id} bekor qilinsinmi? Mahsulotlar zaxiraga qaytariladi.", { id: order.id }))) return;
    setErr(""); setBusy(true);
    try {
      const upd = await api(`/orders/${order.id}/status`, { method: "PUT", body: { status } });
      setData((d) => {
        const stay = !filter.status || upd.status === filter.status;
        return { ...d, total: stay ? d.total : d.total - 1, items: stay ? d.items.map((x) => (x.id === upd.id ? upd : x)) : d.items.filter((x) => x.id !== upd.id) };
      });
    } catch (x) { setErr(x.message); } finally { setBusy(false); }
  }

  async function payAct(order, action) {
    setErr(""); setBusy(true);
    try {
      const upd = await api(`/payments/orders/${order.id}/${action}`, { method: "POST" });
      setData((d) => ({ ...d, items: d.items.map((x) => (x.id === upd.id ? upd : x)) }));
    } catch (x) { setErr(x.message); } finally { setBusy(false); }
  }

  const hasMore = data.items.length < data.total;
  return (
    <>
      <div className="toolrow">
        <h1 className="page" style={{ margin: 0 }}>{t("Buyurtmalar")} <small className="muted">{loading && page === 1 ? "" : t("{n} ta", { n: data.total })}</small></h1>
        <button type="button" className="ghost sm" onClick={refresh} disabled={loading}>{t("↻ Yangilash")}</button>
      </div>
      <p className="muted small">{sup ? t("Barcha do'konlarning buyurtmalari ko'rsatilmoqda.") : t("Faqat o'z do'koningiz buyurtmalari ko'rsatilmoqda.")}</p>

      <div className="ofilters">
        <button type="button" className={`chip${!filter.status ? " on" : ""}`} onClick={() => setStatus("")}>{t("Hammasi")}</button>
        {Object.entries(STATUS).map(([k, v]) => (
          <button key={k} type="button" className={`chip${filter.status === k ? " on" : ""}`} onClick={() => setStatus(k)}>{v}</button>
        ))}
        <form className="osearch" onSubmit={search}>
          <input type="number" min="1" placeholder={t("Buyurtma raqami")} aria-label={t("Buyurtma raqami")} value={idInput} onChange={(e) => setIdInput(e.target.value)} />
          <button className="sm">{t("Qidirish")}</button>
          {filter.order_id && <button type="button" className="ghost sm" onClick={clearSearch}>✕</button>}
        </form>
      </div>

      {err && <p className="alert" role="alert">{err}</p>}

      {data.items.map((o) => (
        <OrderRow key={o.id} order={o} open={openId === o.id} busy={busy} onToggle={() => setOpenId(openId === o.id ? null : o.id)} onMove={move} onPay={payAct} />
      ))}

      {!loading && !data.items.length && !err && (
        <div className="empty"><b>{t("Buyurtma topilmadi")}</b><span>{filter.status || filter.order_id ? t("Filtrni o'zgartirib ko'ring.") : t("Hali buyurtma kelmagan.")}</span></div>
      )}
      {loading && !data.items.length && <p className="muted">{t("Yuklanmoqda…")}</p>}
      {hasMore && (
        <div className="pager"><button type="button" className="ghost" disabled={loading} onClick={() => setPage((p) => p + 1)}>{loading ? t("Yuklanmoqda…") : t("Yana yuklash ({n})", { n: data.total - data.items.length })}</button></div>
      )}
    </>
  );
}
