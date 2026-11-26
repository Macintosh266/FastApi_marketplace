import { useEffect, useState } from "react";
import { api } from "../../api";
import { useAuth, isSuper } from "../../auth";
import { t } from "../../lang";

const blank = { name: "", address: "", is_active: true, billz_shop_id: "", billz_secret_key: "" };

export default function Markets() {
  const { user } = useAuth();
  const sup = isSuper(user);
  const [list, setList] = useState([]);
  const [f, setF] = useState(blank);
  const [edit, setEdit] = useState(null);
  const [err, setErr] = useState("");
  const [ok, setOk] = useState("");
  const load = () => api("/markets/all").then(setList).catch((x) => setErr(x.message));
  useEffect(() => { load(); }, []);

  const clean = (o) => Object.fromEntries(Object.entries(o).filter(([k, v]) => !(k.startsWith("billz") && !v)));

  async function create(e) {
    e.preventDefault(); setErr(""); setOk("");
    try { await api("/markets", { method: "POST", body: clean(f) }); setF(blank); setOk(t("Do'kon qo'shildi ✓")); load(); } catch (x) { setErr(x.message); }
  }
  async function save() {
    setErr(""); setOk("");
    try {
      const { id, ...body } = edit;
      await api(`/markets/${id}`, { method: "PUT", body: clean(sup ? body : { name: body.name, address: body.address, is_active: body.is_active }) });
      setEdit(null); setOk(t("Saqlandi ✓")); load();
    } catch (x) { setErr(x.message); }
  }
  const fields = (v, set) => (<>
    <label>{t("Nomi")}<input required maxLength={255} value={v.name} onChange={(e) => set({ ...v, name: e.target.value })} /></label>
    <label>{t("Manzil")}<input required maxLength={500} value={v.address} onChange={(e) => set({ ...v, address: e.target.value })} /></label>
    <label className="check"><input type="checkbox" checked={v.is_active} onChange={(e) => set({ ...v, is_active: e.target.checked })} /> {t("Faol (xaridorlarga ko'rinadi)")}</label>
    {sup && (<>
      <label>{t("Billz do'kon ID")} <small className="muted">{t("(bo'sh qolsa o'zgarmaydi)")}</small><input maxLength={64} value={v.billz_shop_id} onChange={(e) => set({ ...v, billz_shop_id: e.target.value })} /></label>
      <label>{t("Billz maxfiy kalit")} <small className="muted">{t("(faqat yoziladi, qaytib ko'rsatilmaydi)")}</small><input type="password" autoComplete="new-password" maxLength={512} value={v.billz_secret_key} onChange={(e) => set({ ...v, billz_secret_key: e.target.value })} /></label>
    </>)}
  </>);

  return (
    <>
      <h1 className="page">{sup ? t("Do'konlar") : t("Mening do'konim")}</h1>
      {err && <p className="alert" role="alert">{err}</p>}
      {ok && <p className="ok" role="status">{ok}</p>}
      <div className="pgrid">
        <section>
          <div className="scroll"><table>
            <thead><tr><th>ID</th><th>{t("Nomi")}</th><th>{t("Manzil")}</th><th>{t("Holat")}</th><th></th></tr></thead>
            <tbody>{list.map((m) => (
              <tr key={m.id}>
                <td>{m.id}</td><td>{m.name}</td><td>{m.address}</td>
                <td><span className={`badge ${m.is_active ? "done" : "canceled"}`}>{m.is_active ? t("Faol") : t("Nofaol")}</span></td>
                <td><button className="link edit" onClick={() => { setErr(""); setOk(""); setEdit({ id: m.id, name: m.name, address: m.address, is_active: m.is_active, billz_shop_id: "", billz_secret_key: "" }); }}>{t("Tahrirlash")}</button></td>
              </tr>))}</tbody>
          </table></div>
          {!list.length && <div className="empty"><b>{t("Do'kon topilmadi")}</b></div>}
        </section>
        {edit ? (
          <form className="panel" onSubmit={(e) => { e.preventDefault(); save(); }}>
            <h2>{t("Do'konni tahrirlash #{id}", { id: edit.id })}</h2>
            {fields(edit, setEdit)}
            <div className="actions"><button>{t("Saqlash")}</button><button type="button" className="ghost" onClick={() => setEdit(null)}>{t("Bekor qilish")}</button></div>
          </form>
        ) : sup ? (
          <form className="panel" onSubmit={create}>
            <h2>{t("Yangi do'kon")}</h2>
            {fields(f, setF)}
            <button>{t("Qo'shish")}</button>
          </form>
        ) : <p className="muted">{t("Do'kon ma'lumotlarini o'zgartirish uchun jadvaldan \"Tahrirlash\" ni bosing.")}</p>}
      </div>
    </>
  );
}
