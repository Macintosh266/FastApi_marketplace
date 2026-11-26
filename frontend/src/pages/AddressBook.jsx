import { useEffect, useState } from "react";
import { api } from "../api";
import AddressPicker from "../map/AddressPicker";
import LazyMap from "../map/LazyMap";
import { formatCoords, mapLinks } from "../map/geo";
import { t } from "../lang";

const blank = { address: "", latitude: null, longitude: null };
const hasPoint = (a) => a.latitude != null && a.longitude != null;

export default function AddressBook() {
  const [list, setList] = useState([]);
  const [viewId, setViewId] = useState(null);
  const [edit, setEdit] = useState(null);
  const [adding, setAdding] = useState(null);
  const [msg, setMsg] = useState({ type: "", text: "" });
  const [busy, setBusy] = useState(false);
  const load = () => api("/users/me/addresses").then(setList).catch(() => {});
  useEffect(() => { load(); }, []);

  async function run(fn, okText) {
    setMsg({ type: "", text: "" }); setBusy(true);
    try { await fn(); await load(); setMsg({ type: "ok", text: okText }); } catch (x) { setMsg({ type: "err", text: x.message }); } finally { setBusy(false); }
  }
  const save = () => run(async () => {
    await api(`/users/me/addresses/${edit.id}`, { method: "PUT", body: { address: edit.address, latitude: edit.latitude, longitude: edit.longitude } });
    setEdit(null);
  }, t("Manzil yangilandi ✓"));
  const add = () => run(async () => {
    await api("/users/me/addresses", { method: "POST", body: { address: adding.address, latitude: adding.latitude, longitude: adding.longitude } });
    setAdding(null);
  }, t("Manzil qo'shildi ✓"));
  const setDefault = (a) => run(() => api(`/users/me/addresses/${a.id}/default`, { method: "PUT" }), t("Asosiy manzil o'zgartirildi ✓"));
  const del = (a) => confirm(t("\"{name}\" o'chirilsinmi?", { name: a.address })) && run(() => api(`/users/me/addresses/${a.id}`, { method: "DELETE" }), t("Manzil o'chirildi"));

  return (
    <section className="panel addrbook">
      <h2>{t("Manzillarim")}</h2>
      {list.length === 0 && !adding && <p className="muted">{t("Hali manzil qo'shilmagan. Saqlangan manzillar buyurtma berishda tez tanlanadi.")}</p>}
      {list.length > 1 && <p className="muted small">{t("★ Asosiy manzil buyurtma berishda (yetkazib berish) xaritada avtomatik chiqadi.")}</p>}
      <ul className="addrlist">
        {list.map((a) => (
          <li key={a.id} className="addrrow">
            {edit?.id === a.id ? (
              <form onSubmit={(e) => { e.preventDefault(); save(); }}>
                <AddressPicker value={edit} onChange={(v) => setEdit({ ...edit, ...v })} />
                <div className="actions"><button disabled={busy}>{t("Saqlash")}</button><button type="button" className="ghost" onClick={() => setEdit(null)}>{t("Bekor qilish")}</button></div>
              </form>
            ) : (<>
              <div className="addrline">
                <span>{a.address}{a.is_default && <span className="defbadge">{t("★ Asosiy")}</span>}{hasPoint(a) && <span className="muted small"> · 📍 {formatCoords(a.latitude, a.longitude)}</span>}</span>
                <div className="actions">
                  {!a.is_default && <button className="link" disabled={busy} onClick={() => setDefault(a)}>{t("★ Asosiy qilish")}</button>}
                  {hasPoint(a) && <button className="link" onClick={() => setViewId(viewId === a.id ? null : a.id)}>{viewId === a.id ? t("Yopish") : t("Xaritada")}</button>}
                  <button className="link" onClick={() => { setMsg({ type: "", text: "" }); setViewId(null); setEdit({ id: a.id, address: a.address, latitude: a.latitude, longitude: a.longitude }); }}>{t("O'zgartirish")}</button>
                  <button className="link danger" onClick={() => del(a)}>{t("O'chirish")}</button>
                </div>
              </div>
              {viewId === a.id && hasPoint(a) && (<>
                <LazyMap value={{ lat: Number(a.latitude), lng: Number(a.longitude) }} readOnly height={200} />
                <div className="maplinks"><a className="pillbtn big" href={mapLinks(a.latitude, a.longitude).osm} target="_blank" rel="noreferrer">{t("Katta xaritada ochish")}</a></div>
              </>)}
            </>)}
          </li>
        ))}
      </ul>
      {adding ? (
        <form onSubmit={(e) => { e.preventDefault(); add(); }}>
          <AddressPicker value={adding} onChange={(v) => setAdding({ ...adding, ...v })} />
          <div className="actions"><button disabled={busy}>{t("Saqlash")}</button><button type="button" className="ghost" onClick={() => setAdding(null)}>{t("Bekor qilish")}</button></div>
        </form>
      ) : <button className="ghost" onClick={() => { setMsg({ type: "", text: "" }); setAdding({ ...blank }); }}>{t("+ Yangi manzil")}</button>}
      {msg.text && (msg.type === "ok" ? <p className="ok" role="status">{msg.text}</p> : <p className="alert" role="alert">{msg.text}</p>)}
    </section>
  );
}
