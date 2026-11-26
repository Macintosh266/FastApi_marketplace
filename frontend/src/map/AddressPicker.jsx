import { useRef, useState } from "react";
import LazyMap from "./LazyMap";
import { formatCoords, mapLinks, reverseGeocode, round6, searchAddress } from "./geo";
import { t } from "../lang";

export default function AddressPicker({ value, onChange, required = true, height = 280 }) {
  const [q, setQ] = useState("");
  const [results, setResults] = useState([]);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [center, setCenter] = useState(null);
  const seq = useRef(0);
  const hasPoint = value.latitude != null && value.longitude != null;
  const point = hasPoint ? { lat: Number(value.latitude), lng: Number(value.longitude) } : null;

  async function pick(lat, lng, { fly = false, label = "" } = {}) {
    const n = ++seq.current;
    const next = { ...value, latitude: round6(lat), longitude: round6(lng) };
    if (label) next.address = label;
    onChange(next);
    if (fly) setCenter({ lat, lng, id: n });
    setNote(""); setResults([]);
    if (label) return;
    setBusy(true);
    try {
      const addr = await reverseGeocode(lat, lng);
      if (n === seq.current && addr) onChange({ ...next, address: addr });
    } catch {
      if (n === seq.current) setNote(t("Manzil matnini avtomatik aniqlab bo'lmadi — nuqta saqlandi, matnni o'zingiz yozing."));
    } finally { if (n === seq.current) setBusy(false); }
  }

  async function search(e) {
    e?.preventDefault?.();
    if (q.trim().length < 3) return;
    setBusy(true); setNote(""); setResults([]);
    try {
      const r = await searchAddress(q.trim());
      setResults(r);
      if (!r.length) setNote(t("Hech narsa topilmadi. Boshqacha yozib ko'ring yoki xaritadan tanlang."));
    } catch (x) { setNote(x.message); } finally { setBusy(false); }
  }

  function locate() {
    if (!navigator.geolocation) return setNote(t("Brauzer joylashuvni aniqlay olmaydi — xaritadan tanlang."));
    setBusy(true); setNote("");
    navigator.geolocation.getCurrentPosition(
      (p) => { setBusy(false); pick(p.coords.latitude, p.coords.longitude, { fly: true }); },
      () => { setBusy(false); setNote(t("Joylashuvni aniqlab bo'lmadi: brauzerda ruxsat bering yoki xaritadan tanlang.")); },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  }

  return (
    <div className="addrpicker">
      <div className="addrtools">
        <div className="addrsearch" role="search">
          <input type="search" placeholder={t("Manzilni qidirish (masalan: Chilonzor 9)")} aria-label={t("Manzilni qidirish")} value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); search(e); } }} />
          <button type="button" className="ghost sm" disabled={busy} onClick={search}>{t("Qidirish")}</button>
        </div>
        <button type="button" className="ghost sm" onClick={locate} disabled={busy}>{t("📍 Mening joylashuvim")}</button>
      </div>
      {results.length > 0 && (
        <ul className="geores" aria-label={t("Qidiruv natijalari")}>
          {results.map((r, i) => <li key={i}><button type="button" className="link" onClick={() => pick(r.lat, r.lng, { fly: true, label: r.label })}>{r.label}</button></li>)}
        </ul>
      )}
      <LazyMap value={point} onPick={(lat, lng) => pick(lat, lng)} center={center} height={height} />
      <p className="muted small">
        {hasPoint ? <>{t("Nuqta:")} {formatCoords(point.lat, point.lng)} · <a href={mapLinks(point.lat, point.lng).osm} target="_blank" rel="noreferrer">{t("katta xaritada")}</a> · <button type="button" className="link" onClick={() => { seq.current++; onChange({ ...value, latitude: null, longitude: null }); }}>{t("nuqtani olib tashlash")}</button></>
          : t("Xaritada bosing yoki markerni sudrang — manzil avtomatik to'ldiriladi.")}
        {busy && ` · ${t("aniqlanmoqda…")}`}
      </p>
      {note && <p className="alert" role="alert">{note}</p>}
      <label>{t("Manzil matni")}
        <input required={required} minLength={3} maxLength={500} value={value.address || ""} onChange={(e) => onChange({ ...value, address: e.target.value })} />
      </label>
    </div>
  );
}
