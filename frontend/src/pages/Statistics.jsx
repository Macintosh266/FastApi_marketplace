import { useEffect, useMemo, useState } from "react";
import { api } from "../api";
import { useAuth } from "../auth";
import { useProductNames } from "../hooks";
import { money, dt } from "../util";
import { t } from "../lang";

const TABS = [["all", "Hammasi"], ["by-date", "Sana bo'yicha"], ["by-product", "Mahsulot bo'yicha"], ["by-market", "Do'kon bo'yicha"]];
const today = () => new Date().toISOString().slice(0, 10);
const dayKey = (s) => s.slice(0, 10);

export default function Statistics() {
  const { user } = useAuth();
  const isSuper = user.role === "super_admin";
  const [tab, setTab] = useState("all");
  const [p, setP] = useState({ start_date: today(), end_date: today(), product_name: "", market_id: isSuper ? "" : user.market_id });
  const [rows, setRows] = useState([]);
  const [total, setTotal] = useState(null);
  const [err, setErr] = useState("");
  const [loading, setLoading] = useState(false);
  const [markets, setMarkets] = useState([]);
  useEffect(() => { api("/markets").then(setMarkets).catch(() => {}); }, []);

  async function load(e) {
    e?.preventDefault(); setErr(""); setRows([]); setTotal(null); setLoading(true);
    try {
      const query = tab === "by-date" ? { start_date: p.start_date, end_date: p.end_date }
        : tab === "by-product" ? { product_name: p.product_name }
        : tab === "by-market" ? { market_id: p.market_id } : {};
      const d = await api(`/statistics/${tab}`, { query: { ...query, limit: 500 } });
      setRows(Array.isArray(d) ? d : d.items);
      if (!Array.isArray(d)) setTotal(d.total);
    } catch (x) { setErr(x.message); } finally { setLoading(false); }
  }
  useEffect(() => { if (tab === "all") load(); else { setRows([]); setErr(""); setTotal(null); } }, [tab]); // eslint-disable-line

  const name = useProductNames(rows.map((r) => r.product_id));
  const marketName = (id) => markets.find((m) => m.id === id)?.name || `#${id}`;
  const revenue = rows.reduce((s, r) => s + Number(r.total_price), 0);
  const qty = rows.reduce((s, r) => s + r.quantity, 0);
  const orders = new Set(rows.map((r) => r.order_id)).size;

  const days = useMemo(() => {
    const m = new Map();
    rows.forEach((r) => m.set(dayKey(r.sold_at), (m.get(dayKey(r.sold_at)) || 0) + Number(r.total_price)));
    return [...m].sort(([a], [b]) => (a < b ? -1 : 1)).slice(-14);
  }, [rows]);
  const peak = Math.max(...days.map(([, v]) => v), 1);

  return (
    <>
      <h1 className="page">{t("Statistika")}</h1>
      {!isSuper && <p className="muted">{t("Siz faqat o'z do'koningiz sotuvlarini ko'rasiz.")}</p>}
      <div className="tabs" role="tablist">
        {TABS.map(([k, v]) => <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? "active" : ""} onClick={() => setTab(k)}>{t(v)}</button>)}
      </div>
      {tab !== "all" && (
        <form className="inline" onSubmit={load}>
          {tab === "by-date" && (<>
            <input type="date" required aria-label={t("Boshlanish sanasi")} value={p.start_date} onChange={(e) => setP({ ...p, start_date: e.target.value })} />
            <input type="date" required aria-label={t("Tugash sanasi")} value={p.end_date} onChange={(e) => setP({ ...p, end_date: e.target.value })} />
          </>)}
          {tab === "by-product" && <input required placeholder={t("Mahsulot nomi")} value={p.product_name} onChange={(e) => setP({ ...p, product_name: e.target.value })} />}
          {tab === "by-market" && (isSuper
            ? <select required value={p.market_id} onChange={(e) => setP({ ...p, market_id: e.target.value })}>
                <option value="">{t("Do'kon tanlang…")}</option>
                {markets.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
              </select>
            : <span className="muted">{t("Do'kon:")} {marketName(user.market_id)}</span>)}
          <button>{t("Ko'rsatish")}</button>
        </form>
      )}
      {err && <p className="alert" role="alert">{err}</p>}
      {loading && <p className="muted">{t("Yuklanmoqda…")}</p>}

      {rows.length > 0 && (<>
        <div className="tiles">
          <div className="tile main"><span>{t("Tushum")}</span><b>{money(revenue)}</b></div>
          <div className="tile"><span>{t("Sotilgan mahsulot")}</span><b>{t("{n} dona", { n: qty })}</b></div>
          <div className="tile"><span>{t("Buyurtmalar")}</span><b>{orders}</b></div>
        </div>
        {total != null && total > rows.length && <p className="muted small">{t("Jami {total} ta yozuvdan {shown} tasi ko'rsatilmoqda.", { total, shown: rows.length })}</p>}

        {days.length > 1 && (
          <figure className="bars" aria-label={t("Kunlar bo'yicha tushum")}>
            <figcaption>{t("Kunlar bo'yicha tushum")}</figcaption>
            <div>
              {days.map(([d, v]) => (
                <div key={d} className="bar" title={`${d}: ${money(v)}`}>
                  <i style={{ height: `${Math.max(4, (v / peak) * 100)}%` }} />
                  <small>{d.slice(8)}.{d.slice(5, 7)}</small>
                </div>
              ))}
            </div>
          </figure>
        )}

        <div className="scroll">
          <table>
            <thead><tr><th>{t("Vaqt")}</th><th>{t("Buyurtma")}</th><th>{t("Do'kon")}</th><th>{t("Mahsulot")}</th><th className="num">{t("Soni")}</th><th className="num">{t("Narx")}</th><th className="num">{t("Jami")}</th><th>{t("Turi")}</th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td>{dt(r.sold_at)}</td><td>#{r.order_id}</td><td>{marketName(r.market_id)}</td><td>{name(r.product_id)}</td>
                  <td className="num">{r.quantity}</td><td className="num">{money(r.price)}</td><td className="num"><b>{money(r.total_price)}</b></td>
                  <td>{r.delivery_type === "delivery" ? t("Yetkazish") : t("Olib ketish")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </>)}
      {!rows.length && !err && !loading && <div className="empty"><b>{t("Ma'lumot yo'q")}</b><span>{tab === "all" ? t("Hali sotuv bo'lmagan.") : t("Filtrni kiriting va «Ko'rsatish» ni bosing.")}</span></div>}
    </>
  );
}
