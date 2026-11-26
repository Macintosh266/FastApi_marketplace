import { useEffect, useState } from "react";
import { api } from "../../api";
import FilePick from "../../FilePick";
import Picture from "../../Picture";
import { IMAGE_TYPES, checkImage, brandImageUrl } from "../../util";
import { t } from "../../lang";

export default function Brands() {
  const [list, setList] = useState([]);
  const [name, setName] = useState("");
  const [err, setErr] = useState("");
  const [file, setFile] = useState(null);
  const load = () => api("/brands").then(setList).catch((x) => setErr(x.message));
  useEffect(() => { load(); }, []);
  const create = async (e) => {
    e.preventDefault(); setErr("");
    let created;
    try { created = await api("/brands", { method: "POST", body: { name } }); } catch (x) { return setErr(x.message); }
    if (file) {
      try { await upload(created.id, file); }
      catch (x) { setErr(t("Brend qo'shildi, lekin rasm yuklanmadi: {err}. Jadvaldan qayta yuklab ko'ring.", { err: x.message })); }
    }
    setName(""); setFile(null); load();
  };
  const upload = (id, f) => { const fd = new FormData(); fd.append("file", f); return api(`/brands/${id}/image`, { method: "POST", body: fd }); };
  async function changeImage(b, e) {
    const picked = e.target.files[0]; e.target.value = "";
    if (!picked) return;
    const problem = checkImage(picked);
    if (problem) return setErr(problem);
    setErr("");
    try { await upload(b.id, picked); load(); } catch (x) { setErr(x.message); }
  }
  const removeImage = (b) => api(`/brands/${b.id}/image`, { method: "DELETE" }).then(load).catch((x) => setErr(x.message));
  const del = (b) => confirm(t("\"{name}\" brendi o'chirilsinmi? Mahsulotlar o'chmaydi, faqat brendsiz qoladi.", { name: b.name }))
    && api(`/brands/${b.id}`, { method: "DELETE" }).then(() => { setErr(""); load(); }).catch((x) => setErr(x.message));
  return (
    <>
      <h1 className="page">{t("Brendlar")}</h1>
      {err && <p className="alert" role="alert">{err}</p>}
      <form className="inline" onSubmit={create}>
        <input required placeholder={t("Brend nomi")} maxLength={255} value={name} onChange={(e) => setName(e.target.value)} />
        <FilePick file={file} setFile={setFile} onError={setErr} label={t("Brend rasmi")} />
        <button>{t("Qo'shish")}</button>
      </form>
      <div className="scroll"><table>
        <thead><tr><th>{t("Rasm")}</th><th>{t("Nomi")}</th><th></th></tr></thead>
        <tbody>{list.map((b) => <tr key={b.id}>
          <td><div className="imgcell">
            <Picture src={brandImageUrl(b)} alt={b.name} fallback={b.name[0]} />
            <label className="link filebtn">{b.image ? t("Almashtirish") : t("Yuklash")}
              <input type="file" accept={IMAGE_TYPES.join(",")} onChange={(e) => changeImage(b, e)} />
            </label>
            {b.image && <button className="link" onClick={() => removeImage(b)}>{t("Olib tashlash")}</button>}
          </div></td>
          <td>{b.name}</td><td><button className="link danger" onClick={() => del(b)}>{t("O'chirish")}</button></td></tr>)}</tbody>
      </table></div>
      {!list.length && <div className="empty"><b>{t("Hali brend yo'q")}</b></div>}
    </>
  );
}
