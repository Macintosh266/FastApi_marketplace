import { useEffect, useState } from "react";
import { api } from "../../api";
import { useAuth, isSuper } from "../../auth";
import { ROLE, dt } from "../../util";
import { t } from "../../lang";

const PAGE = 20;

export default function Users() {
  const { user: me } = useAuth();
  const sup = isSuper(me);
  const [data, setData] = useState({ items: [], total: 0 });
  const [markets, setMarkets] = useState([]);
  const [q, setQ] = useState({ search: "", role: "" });
  const [page, setPage] = useState(1);
  const [edit, setEdit] = useState(null);
  const [err, setErr] = useState("");
  const [loading, setLoading] = useState(true);

  const load = () => api("/users", { query: { search: q.search.trim(), role: q.role, page, page_size: PAGE } })
    .then((d) => { setData(d); setErr(""); }).catch((x) => setErr(x.message)).finally(() => setLoading(false));
  useEffect(() => { const t = setTimeout(load, q.search ? 300 : 0); return () => clearTimeout(t); }, [q, page]); // eslint-disable-line
  useEffect(() => { api("/markets/all").then(setMarkets).catch(() => {}); }, []);

  const marketName = (id) => (id ? markets.find((m) => m.id === id)?.name || `#${id}` : "—");
  const ban = (u) => api(`/users/${u.id}/ban`, { method: "PUT", body: { is_banned: !u.is_banned } }).then(load).catch((x) => setErr(x.message));
  async function saveRole() {
    setErr("");
    try {
      await api(`/users/${edit.id}/role`, { method: "PUT", body: { role: edit.role, market_id: ["staff", "admin"].includes(edit.role) ? +edit.market_id || null : null } });
      setEdit(null); load();
    } catch (x) { setErr(x.message); }
  }
  const pages = Math.max(1, Math.ceil(data.total / PAGE));

  return (
    <>
      <h1 className="page">{t("Foydalanuvchilar")}</h1>
      {!sup && <p className="muted">{t("Siz faqat o'z do'koningizga bog'langan foydalanuvchilarni ko'rasiz.")}</p>}
      {err && <p className="alert" role="alert">{err}</p>}
      <div className="toolrow">
        <input type="search" placeholder={t("Ism, email yoki telefon bo'yicha qidirish…")} aria-label={t("Qidirish")} value={q.search} onChange={(e) => { setQ({ ...q, search: e.target.value }); setPage(1); }} />
        <select aria-label={t("Rol bo'yicha")} value={q.role} onChange={(e) => { setQ({ ...q, role: e.target.value }); setPage(1); }}>
          <option value="">{t("Barcha rollar")}</option>
          {Object.entries(ROLE).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <span className="muted small">{t("{n} ta", { n: data.total })}</span>
      </div>
      <div className="scroll"><table>
        <thead><tr><th>{t("Foydalanuvchi")}</th><th>{t("Aloqa")}</th><th>{t("Rol")}</th><th>{t("Do'kon")}</th><th>{t("Holat")}</th><th></th></tr></thead>
        <tbody>
          {data.items.map((u) => {
            const self = u.id === me.id;
            const editing = edit?.id === u.id;
            return (
              <tr key={u.id} className={editing ? "edit" : ""}>
                <td><b>{u.full_name}</b>{self && <span className="muted"> {t("(siz)")}</span>}<div className="muted small">#{u.id} · {dt(u.created_at)}</div></td>
                <td>{u.email}<div className="muted small">{u.phone_number}</div></td>
                {editing ? (<>
                  <td><select aria-label={t("Rol")} value={edit.role} onChange={(e) => setEdit({ ...edit, role: e.target.value })}>
                    {Object.entries(ROLE).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></td>
                  <td>{["staff", "admin"].includes(edit.role)
                    ? <select aria-label={t("Do'kon")} value={edit.market_id} onChange={(e) => setEdit({ ...edit, market_id: e.target.value })}><option value="">{t("Do'kon…")}</option>{markets.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</select>
                    : <span className="muted">—</span>}</td>
                </>) : (<>
                  <td><span className="rolechip">{ROLE[u.role]}</span></td>
                  <td>{marketName(u.market_id)}</td>
                </>)}
                <td>{u.is_banned ? <span className="badge canceled">{t("Bloklangan")}</span> : <span className="badge done">{t("Faol")}</span>}</td>
                <td><div className="actions">
                  {editing ? (<><button className="sm" onClick={saveRole}>{t("Saqlash")}</button><button className="ghost sm" onClick={() => setEdit(null)}>{t("Bekor")}</button></>)
                    : self ? <span className="muted small">—</span> : (<>
                      {sup && <button className="link" onClick={() => { setErr(""); setEdit({ id: u.id, role: u.role, market_id: u.market_id ?? "" }); }}>{t("Rolni o'zgartirish")}</button>}
                      <button className="link" onClick={() => ban(u)}>{u.is_banned ? t("Blokdan chiqarish") : t("Bloklash")}</button>
                    </>)}
                </div></td>
              </tr>
            );
          })}
        </tbody>
      </table></div>
      {!loading && !data.items.length && <div className="empty"><b>{t("Foydalanuvchi topilmadi")}</b></div>}
      {pages > 1 && (<div className="pager">
        <button className="ghost" disabled={page <= 1} onClick={() => setPage(page - 1)}>{t("Oldingi")}</button><span>{page} / {pages}</span>
        <button className="ghost" disabled={page >= pages} onClick={() => setPage(page + 1)}>{t("Keyingi")}</button></div>)}
    </>
  );
}
