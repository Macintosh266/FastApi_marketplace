import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "./api";
import { useAuth } from "./auth";
import { dt } from "./util";
import { Stars } from "./Stars";
import { t } from "./lang";

const RATING_WORDS = ["", "Juda yomon", "Yomon", "O'rtacha", "Yaxshi", "A'lo"];
const initial = (name = "?") => (name.trim()[0] || "?").toUpperCase();

export function Reviews({ productId, onSummary }) {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [err, setErr] = useState("");
  const [editing, setEditing] = useState(false);
  const [f, setF] = useState({ rating: 0, title: "", text: "" });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  const load = useCallback(() => {
    api(`/products/${productId}/reviews`)
      .then((d) => { setData(d); onSummary?.(d.summary); setErr(""); })
      .catch((x) => setErr(x.message));
  }, [productId, onSummary]);
  useEffect(() => { setData(null); setEditing(false); load(); }, [load, user?.id]);

  function startEdit() {
    const m = data?.mine;
    setF({ rating: m?.rating || 0, title: m?.title || "", text: m?.text || "" });
    setMsg(""); setEditing(true);
  }
  async function save(e) {
    e.preventDefault();
    if (!f.rating) { setMsg(t("Iltimos, yulduz bilan baho bering")); return; }
    setBusy(true); setMsg("");
    try {
      await api(`/products/${productId}/reviews`, { method: "PUT", body: { rating: f.rating, title: f.title, text: f.text } });
      setEditing(false); load();
    } catch (x) { setMsg(x.message); } finally { setBusy(false); }
  }
  async function remove(r) {
    if (!window.confirm(t("Otzivni o'chirasizmi?"))) return;
    try { await api(`/products/${productId}/reviews/${r.id}`, { method: "DELETE" }); load(); }
    catch (x) { setErr(x.message); }
  }

  if (err && !data) return <section className="panel" id="reviews"><h2>{t("Otzivlar")}</h2><p className="alert" role="alert">{err}</p></section>;
  if (!data) return <section className="panel" id="reviews"><h2>{t("Otzivlar")}</h2><p className="muted">{t("Yuklanmoqda…")}</p></section>;
  const { summary, mine, items } = data;
  const others = items.filter((r) => r.id !== mine?.id);

  return (
    <section className="panel feedback-sec" id="reviews" aria-labelledby="rev-h">
      <div className="sec-head">
        <h2 id="rev-h">{t("Otzivlar")} <span className="countpill">{summary.count}</span></h2>
        {user && !editing && <button type="button" className="sm" onClick={startEdit}>{mine ? t("✎ Otzivni tahrirlash") : t("★ Otziv qoldirish")}</button>}
        {!user && <Link to="/login" className="btn ghost sm">{t("Otziv uchun kiring")}</Link>}
      </div>

      {summary.count > 0 ? (
        <div className="ratesum">
          <div className="avg"><b>{summary.average.toFixed(1)}</b><Stars value={summary.average} size={20} /><small>{t("{n} ta baho", { n: summary.count })}</small></div>
          <div className="bars5">
            {[5, 4, 3, 2, 1].map((n) => (
              <div key={n} className="row"><span>{n}★</span>
                <div className="track"><i style={{ width: `${(summary.distribution[n] / summary.count) * 100}%` }} /></div>
                <span className="n">{summary.distribution[n]}</span></div>
            ))}
          </div>
        </div>
      ) : <p className="muted">{t("Hali otziv yo'q. Birinchi bo'lib fikringizni yozing!")}</p>}

      {editing && (
        <form className="reviewform" onSubmit={save}>
          <div className="pickrow"><Stars value={f.rating} size={30} onChange={(n) => setF({ ...f, rating: n })} /><span className="muted">{t(RATING_WORDS[f.rating] || "Baho tanlang")}</span></div>
          <label>{t("Sarlavha (ixtiyoriy)")}<input maxLength={120} value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder={t("Masalan: Sifatli va qulay")} /></label>
          <label>{t("Fikringiz (ixtiyoriy)")}<textarea rows={4} maxLength={2000} value={f.text} onChange={(e) => setF({ ...f, text: e.target.value })} placeholder={t("Mahsulot sizga qanday yoqdi?")} /></label>
          {msg && <p className="alert" role="alert">{msg}</p>}
          <div className="row-actions">
            <button disabled={busy}>{busy ? t("Saqlanmoqda…") : t("Saqlash")}</button>
            <button type="button" className="ghost" onClick={() => setEditing(false)}>{t("Bekor qilish")}</button>
          </div>
        </form>
      )}

      {err && <p className="alert" role="alert">{err}</p>}
      <ul className="fblist">
        {mine && <ReviewItem r={mine} mine onDelete={remove} />}
        {others.map((r) => <ReviewItem key={r.id} r={r} onDelete={remove} />)}
      </ul>
    </section>
  );
}

function ReviewItem({ r, mine, onDelete }) {
  return (
    <li className={`fbitem${mine ? " mine" : ""}`}>
      <span className="avatar sm" aria-hidden="true">{initial(r.user.full_name)}</span>
      <div className="fbbody">
        <div className="fbtop"><b>{r.user.full_name}</b>{mine && <span className="rolechip">{t("Sizning otzivingiz")}</span>}<time className="muted small">{dt(r.created_at)}</time></div>
        <Stars value={r.rating} size={16} />
        {r.title && <p className="fbtitle">{r.title}</p>}
        {r.text && <p className="fbtext">{r.text}</p>}
      </div>
      {r.can_delete && <button type="button" className="ghost sm danger-ghost" onClick={() => onDelete(r)} aria-label={t("Otzivni o'chirish")} title={t("O'chirish")}>🗑</button>}
    </li>
  );
}

export function Comments({ productId }) {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [text, setText] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    api(`/products/${productId}/comments`).then((d) => { setData(d); setErr(""); }).catch((x) => setErr(x.message));
  }, [productId]);
  useEffect(() => { setData(null); load(); }, [load, user?.id]);

  async function send(e) {
    e.preventDefault(); setBusy(true); setErr("");
    try { await api(`/products/${productId}/comments`, { method: "POST", body: { text } }); setText(""); load(); }
    catch (x) { setErr(x.message); } finally { setBusy(false); }
  }
  async function remove(c) {
    if (!window.confirm(t("Kommentni o'chirasizmi?"))) return;
    try { await api(`/products/${productId}/comments/${c.id}`, { method: "DELETE" }); load(); }
    catch (x) { setErr(x.message); }
  }

  return (
    <section className="panel feedback-sec" id="comments" aria-labelledby="com-h">
      <div className="sec-head"><h2 id="com-h">{t("Kommentlar")} <span className="countpill">{data?.total ?? 0}</span></h2></div>
      {user ? (
        <form className="commentform" onSubmit={send}>
          <span className="avatar sm" aria-hidden="true">{initial(user.full_name)}</span>
          <div className="cf-main">
            <textarea required minLength={2} maxLength={1500} rows={3} value={text} onChange={(e) => setText(e.target.value)} placeholder={t("Savol yoki fikringizni yozing…")} aria-label={t("Komment matni")} />
            <div className="cf-foot"><span className="muted small">{text.length} / 1500</span><button disabled={busy || text.trim().length < 2}>{busy ? t("Yuborilmoqda…") : t("Yuborish")}</button></div>
          </div>
        </form>
      ) : <p className="muted">{t("Komment yozish uchun")} <Link to="/login" className="btn ghost sm">{t("Kirish")}</Link></p>}
      {err && <p className="alert" role="alert">{err}</p>}
      {!data ? <p className="muted">{t("Yuklanmoqda…")}</p> : data.items.length === 0 ? <p className="muted">{t("Hali komment yo'q.")}</p> : (
        <ul className="fblist">
          {data.items.map((c) => (
            <li key={c.id} className="fbitem">
              <span className="avatar sm" aria-hidden="true">{initial(c.user.full_name)}</span>
              <div className="fbbody">
                <div className="fbtop"><b>{c.user.full_name}</b><time className="muted small">{dt(c.created_at)}</time></div>
                <p className="fbtext">{c.text}</p>
              </div>
              {c.can_delete && <button type="button" className="ghost sm danger-ghost" onClick={() => remove(c)} aria-label={t("Kommentni o'chirish")} title={t("O'chirish")}>🗑</button>}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
