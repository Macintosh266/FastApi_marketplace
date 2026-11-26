import { useEffect, useState } from "react";
import { api } from "../api";
import { useSection } from "../useSection";
import { t, tmap } from "../lang";

const BRANDS = tmap({ uzcard: "Uzcard", humo: "Humo", visa: "Visa", mastercard: "Mastercard", card: "Karta" });
const MAX_CARDS = 5;

const brandOf = (d) => (d.startsWith("8600") ? "uzcard" : d.startsWith("9860") ? "humo" : d.startsWith("4") ? "visa" : /^(5[1-5]|2[2-7])/.test(d) ? "mastercard" : "card");
const fmtNumber = (v) => v.replace(/\D/g, "").slice(0, 16).replace(/(.{4})/g, "$1 ").trim();
const fmtExpiry = (v) => { const d = v.replace(/\D/g, "").slice(0, 4); return d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d; };
const luhn = (n) => [...n].reverse().reduce((s, ch, i) => { let d = +ch; if (i % 2) { d *= 2; if (d > 9) d -= 9; } return s + d; }, 0) % 10 === 0;
const blank = { number: "", holder: "", expiry: "" };

export default function CardsBook() {
  const [list, setList] = useState([]);
  const [adding, setAdding] = useState(false);
  const [f, setF] = useState(blank);
  const sec = useSection();
  const load = () => api("/users/me/cards").then(setList).catch(() => {});
  useEffect(() => { load(); }, []);

  const digits = f.number.replace(/\D/g, "");
  const brand = brandOf(digits);
  const numberErr = digits.length === 16 && !luhn(digits) ? t("Karta raqami noto'g'ri") : "";

  async function add(e) {
    e.preventDefault();
    if (digits.length !== 16) return sec.run(async () => { throw new Error(t("Karta raqami 16 ta raqamdan iborat bo'lishi kerak")); });
    if (numberErr) return sec.run(async () => { throw new Error(numberErr); });
    const ok = await sec.run(async () => {
      await api("/users/me/cards", { method: "POST", body: { number: digits, holder: f.holder || undefined, expiry: f.expiry || undefined } });
      await load();
    }, t("Karta qo'shildi ✓"));
    if (ok) { setF(blank); setAdding(false); }
  }
  const setDefault = (c) => sec.run(async () => { await api(`/users/me/cards/${c.id}/default`, { method: "PUT" }); await load(); }, t("Asosiy karta o'zgartirildi ✓"));
  const del = (c) => confirm(t("{card} o'chirilsinmi?", { card: `${BRANDS[c.brand]} •••• ${c.last4}` })) && sec.run(async () => { await api(`/users/me/cards/${c.id}`, { method: "DELETE" }); await load(); }, t("Karta o'chirildi"));

  return (
    <section className="panel cardsbook">
      <h2>{t("To'lov kartalarim")}</h2>
      <p className="muted small">{t("🔒 Xavfsizlik uchun to'liq karta raqami va CVV saqlanmaydi — faqat oxirgi 4 ta raqam ko'rsatiladi.")}</p>
      {list.length === 0 && !adding && <p className="muted">{t("Hali karta qo'shilmagan.")}</p>}
      <ul className="cardlist">
        {list.map((c) => (
          <li key={c.id} className="cardrow">
            <span className={`cardbrand ${c.brand}`}>{BRANDS[c.brand] || t("Karta")}</span>
            <div className="cardinfo">
              <b>•••• {c.last4}{c.is_default && <span className="defbadge">{t("★ Asosiy")}</span>}</b>
              {(c.holder || c.expiry) && <small className="muted">{[c.holder, c.expiry && t("muddati {date}", { date: c.expiry })].filter(Boolean).join(" · ")}</small>}
            </div>
            <div className="actions">
              {!c.is_default && <button type="button" className="link" disabled={sec.busy} onClick={() => setDefault(c)}>{t("★ Asosiy qilish")}</button>}
              <button type="button" className="link danger" disabled={sec.busy} onClick={() => del(c)}>{t("O'chirish")}</button>
            </div>
          </li>
        ))}
      </ul>

      {adding ? (
        <form className="cardform" onSubmit={add} autoComplete="on">
          <label>{t("Karta raqami")}
            <span className="cardnum">
              <input required inputMode="numeric" autoComplete="cc-number" placeholder="8600 0000 0000 0000" value={f.number} onChange={(e) => setF({ ...f, number: fmtNumber(e.target.value) })} aria-invalid={!!numberErr} />
              {digits.length >= 4 && <span className={`cardbrand ${brand}`}>{BRANDS[brand]}</span>}
            </span>
          </label>
          {numberErr && <p className="alert" role="alert">{numberErr}</p>}
          <div className="cardrow2">
            <label>{t("Amal qilish muddati (ixtiyoriy)")}<input inputMode="numeric" autoComplete="cc-exp" placeholder={t("OO/YY")} maxLength={5} value={f.expiry} onChange={(e) => setF({ ...f, expiry: fmtExpiry(e.target.value) })} /></label>
            <label>{t("Karta egasi (ixtiyoriy)")}<input autoComplete="cc-name" maxLength={60} placeholder={t("ALI VALIYEV")} value={f.holder} onChange={(e) => setF({ ...f, holder: e.target.value })} /></label>
          </div>
          <div className="actions"><button disabled={sec.busy}>{sec.busy ? t("Saqlanmoqda…") : t("Saqlash")}</button><button type="button" className="ghost" onClick={() => { setAdding(false); setF(blank); }}>{t("Bekor qilish")}</button></div>
        </form>
      ) : list.length < MAX_CARDS
        ? <button type="button" className="ghost" onClick={() => setAdding(true)}>{t("+ Karta qo'shish")}</button>
        : <p className="muted small">{t("Eng ko'pi bilan {n} ta karta saqlash mumkin.", { n: MAX_CARDS })}</p>}
      {sec.note}
    </section>
  );
}
