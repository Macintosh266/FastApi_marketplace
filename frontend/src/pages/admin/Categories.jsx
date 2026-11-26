import { useEffect, useState } from "react";
import { api } from "../../api";
import FilePick from "../../FilePick";
import Picture from "../../Picture";
import { IMAGE_TYPES, checkImage, stickerUrl } from "../../util";
import { t } from "../../lang";

function toTree(list) {
  const out = []; const seen = new Set();
  const walk = (parent, depth) => list.filter((c) => (c.parent_id ?? null) === parent).forEach((c) => {
    if (seen.has(c.id)) return; seen.add(c.id); out.push({ ...c, depth }); walk(c.id, depth + 1);
  });
  walk(null, 0);
  list.forEach((c) => { if (!seen.has(c.id)) out.push({ ...c, depth: 0 }); });
  return out;
}

export default function Categories() {
  const [list, setList] = useState([]);
  const [f, setF] = useState({ name: "", parent_id: "" });
  const [edit, setEdit] = useState(null);
  const [file, setFile] = useState(null);
  const [err, setErr] = useState("");
  const load = () => api("/categories").then(setList).catch((x) => setErr(x.message));
  useEffect(() => { load(); }, []);

  const create = async (e) => {
    e.preventDefault(); setErr("");
    let created;
    try { created = await api("/categories", { method: "POST", body: { name: f.name, parent_id: f.parent_id ? +f.parent_id : null } }); }
    catch (x) { return setErr(x.message); }
    if (file) {
      try { await upload(created.id, file); }
      catch (x) { setErr(t("Kategoriya qo'shildi, lekin stiker yuklanmadi: {err}. Jadvaldan qayta yuklab ko'ring.", { err: x.message })); }
    }
    setF({ name: "", parent_id: "" }); setFile(null); load();
  };
  const upload = (id, f) => { const fd = new FormData(); fd.append("file", f); return api(`/categories/${id}/sticker`, { method: "POST", body: fd }); };
  async function changeSticker(c, e) {
    const picked = e.target.files[0]; e.target.value = "";
    if (!picked) return;
    const problem = checkImage(picked);
    if (problem) return setErr(problem);
    setErr("");
    try { await upload(c.id, picked); load(); } catch (x) { setErr(x.message); }
  }
  const removeSticker = (c) => api(`/categories/${c.id}/sticker`, { method: "DELETE" }).then(load).catch((x) => setErr(x.message));
  const save = async () => {
    setErr("");
    try { await api(`/categories/${edit.id}`, { method: "PUT", body: { name: edit.name, parent_id: edit.parent_id ? +edit.parent_id : null } }); setEdit(null); load(); }
    catch (x) { setErr(x.message); }
  };
  const del = (c) => confirm(t("\"{name}\" kategoriyasi o'chirilsinmi?", { name: c.name })) && api(`/categories/${c.id}`, { method: "DELETE" }).then(() => { setErr(""); load(); }).catch((x) => setErr(x.message));
  const tree = toTree(list);

  return (
    <>
      <h1 className="page">{t("Kategoriyalar")}</h1>
      {err && <p className="alert" role="alert">{err}</p>}
      <form className="inline" onSubmit={create}>
        <input required placeholder={t("Kategoriya nomi")} maxLength={255} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
        <select aria-label={t("Ota kategoriya")} value={f.parent_id} onChange={(e) => setF({ ...f, parent_id: e.target.value })}>
          <option value="">{t("Asosiy (ota-kategoriyasiz)")}</option>
          {tree.map((c) => <option key={c.id} value={c.id}>{"— ".repeat(c.depth)}{c.name}</option>)}
        </select>
        <FilePick file={file} setFile={setFile} onError={setErr} label={t("Stiker tanlash")} />
        <button>{t("Qo'shish")}</button>
      </form>
      <div className="scroll"><table>
        <thead><tr><th>{t("Stiker")}</th><th>{t("Nomi")}</th><th>{t("Ota kategoriya")}</th><th></th></tr></thead>
        <tbody>
          {tree.map((c) => edit?.id === c.id ? (
            <tr key={c.id} className="edit">
              <td><div className="imgcell">
                <Picture src={stickerUrl(c)} alt={c.name} fallback={c.name[0]} />
                <label className="link filebtn">{c.sticker ? t("Almashtirish") : t("Yuklash")}
                  <input type="file" accept={IMAGE_TYPES.join(",")} onChange={(e) => changeSticker(c, e)} />
                </label>
                {c.sticker && <button className="link" onClick={() => removeSticker(c)}>{t("Olib tashlash")}</button>}
              </div></td>
              <td><input aria-label={t("Nomi")} value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></td>
              <td><select aria-label={t("Ota kategoriya")} value={edit.parent_id} onChange={(e) => setEdit({ ...edit, parent_id: e.target.value })}>
                <option value="">{t("Asosiy")}</option>
                {tree.filter((x) => x.id !== c.id).map((x) => <option key={x.id} value={x.id}>{"— ".repeat(x.depth)}{x.name}</option>)}
              </select></td>
              <td><div className="actions"><button className="sm" onClick={save}>{t("Saqlash")}</button><button className="ghost sm" onClick={() => setEdit(null)}>{t("Bekor")}</button></div></td>
            </tr>
          ) : (
            <tr key={c.id}>
              <td><div className="imgcell">
                <Picture src={stickerUrl(c)} alt={c.name} fallback={c.name[0]} />
                <label className="link filebtn">{c.sticker ? t("Almashtirish") : t("Yuklash")}
                  <input type="file" accept={IMAGE_TYPES.join(",")} onChange={(e) => changeSticker(c, e)} />
                </label>
                {c.sticker && <button className="link" onClick={() => removeSticker(c)}>{t("Olib tashlash")}</button>}
              </div></td>
              <td style={{ paddingLeft: `${0.85 + c.depth * 1.4}rem` }}>{c.depth > 0 && <span className="muted">└ </span>}{c.name}</td>
              <td className="muted">{list.find((x) => x.id === c.parent_id)?.name || "—"}</td>
              <td><div className="actions"><button className="link edit" onClick={() => { setErr(""); setEdit({ id: c.id, name: c.name, parent_id: c.parent_id ?? "" }); }}>{t("Tahrirlash")}</button><button className="link danger" onClick={() => del(c)}>{t("O'chirish")}</button></div></td>
            </tr>
          ))}
        </tbody>
      </table></div>
      {!list.length && <div className="empty"><b>{t("Hali kategoriya yo'q")}</b></div>}
      <p className="muted small">{t("Mahsulotlari yoki ichki kategoriyalari bor kategoriyani o'chirib bo'lmaydi — avval ularni boshqasiga ko'chiring.")}</p>
    </>
  );
}
