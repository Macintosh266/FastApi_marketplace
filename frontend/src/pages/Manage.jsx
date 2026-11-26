import { Fragment, useEffect, useRef, useState } from "react";
import { api } from "../api";
import { useAuth } from "../auth";
import Thumb from "../Thumb";
import { money, checkImage, IMAGE_TYPES, MAX_IMAGE_MB, MAX_PRODUCT_IMAGES, productImages, finalPrice, discountOf } from "../util";
import { t } from "../lang";

const empty = { name: "", price: "", discount: "", stock: 0, category_id: "", brand_id: "", description: "", market_id: "" };
const PAGE = 20;

export default function Manage() {
  const { user } = useAuth();
  const [data, setData] = useState({ items: [], total: 0 });
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [tick, setTick] = useState(0);
  const [loading, setLoading] = useState(true);
  const [listFail, setListFail] = useState(false);
  const sentinel = useRef(null);
  const [cats, setCats] = useState([]);
  const [markets, setMarkets] = useState([]);
  const [brands, setBrands] = useState([]);
  const [f, setF] = useState(empty);
  const [err, setErr] = useState("");
  const [edit, setEdit] = useState(null);
  const [files, setFiles] = useState([]);
  const [preview, setPreview] = useState(null);
  const fileRef = useRef(null);

  useEffect(() => {
    let alive = true;
    setLoading(true); setListFail(false);
    const t = setTimeout(() => {
      api("/products/staff/my", { query: { search: search.trim(), page, page_size: PAGE } })
        .then((res) => alive && setData((d) => (page === 1 ? res : { ...res, items: [...d.items, ...res.items.filter((x) => !d.items.some((y) => y.id === x.id))] })))
        .catch((e) => { if (alive) { setErr(e.message); setListFail(true); } })
        .finally(() => alive && setLoading(false));
    }, search ? 300 : 0);
    return () => { alive = false; clearTimeout(t); };
  }, [search, page, tick]);

  const load = async () => {
    try {
      const res = await Promise.all(Array.from({ length: page }, (_, i) =>
        api("/products/staff/my", { query: { search: search.trim(), page: i + 1, page_size: PAGE } })));
      const seen = new Set();
      setData({ total: res[0].total, items: res.flatMap((r) => r.items).filter((x) => !seen.has(x.id) && seen.add(x.id)) });
    } catch (e) { setErr(e.message); }
  };

  const hasMore = data.items.length < data.total;
  useEffect(() => {
    const el = sentinel.current;
    if (!el || !hasMore || loading || listFail) return;
    const io = new IntersectionObserver((e) => {
      if (e[0].isIntersecting) { io.disconnect(); setPage((p) => p + 1); }
    }, { rootMargin: "600px" });
    io.observe(el);
    return () => io.disconnect();
  }, [hasMore, loading, listFail, data.items.length]);

  useEffect(() => {
    api("/categories").then(setCats);
    api("/brands").then(setBrands).catch(() => {});
    if (user.role === "super_admin") api("/markets").then(setMarkets);
  }, []); // eslint-disable-line

  useEffect(() => {
    if (!files.length) { setPreview(null); return; }
    const url = URL.createObjectURL(files[0]);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [files]);

  function validImages(list, room) {
    const picked = Array.from(list);
    const bad = picked.map(checkImage).find(Boolean);
    if (bad) { setErr(bad); return null; }
    if (picked.length > room) { setErr(t("Yana ko'pi bilan {room} ta rasm qo'shish mumkin (jami {max} ta)", { room, max: MAX_PRODUCT_IMAGES })); return picked.slice(0, room); }
    setErr(""); return picked;
  }
  function pick(e) {
    const picked = validImages(e.target.files, MAX_PRODUCT_IMAGES);
    e.target.value = "";
    if (picked) setFiles(picked);
  }
  const upload = (id, f) => {
    const fd = new FormData(); fd.append("file", f);
    return api(`/products/${id}/images`, { method: "POST", body: fd });
  };
  async function addImages(p, e) {
    const room = MAX_PRODUCT_IMAGES - productImages(p).length;
    const picked = validImages(e.target.files, room);
    e.target.value = "";
    if (!picked?.length) return;
    try { for (const f of picked) await upload(p.id, f); } catch (x) { setErr(x.message); }
    load();
  }
  const removeImage = (p, img) =>
    api(img.id == null ? `/products/${p.id}/image` : `/products/${p.id}/images/${img.id}`, { method: "DELETE" })
      .then(load).catch((x) => setErr(x.message));

  async function create(e) {
    e.preventDefault(); setErr("");
    let created;
    try {
      created = await api("/products", { method: "POST", body: {
        name: f.name, price: f.price, discount: f.discount || "0", stock: +f.stock, category_id: +f.category_id,
        description: f.description || undefined,
        brand_id: f.brand_id ? +f.brand_id : undefined,
        market_id: user.role === "super_admin" ? +f.market_id : undefined,
      } });
    } catch (x) { return setErr(x.message); }
    try { for (const file of files) await upload(created.id, file); }
    catch (x) { setErr(t("Mahsulot qo'shildi, lekin rasm yuklanmadi: {err}. Jadvaldan qayta yuklab ko'ring.", { err: x.message })); }
    setF(empty); setFiles([]); if (fileRef.current) fileRef.current.value = "";
    setPage(1); setTick((t) => t + 1);
  }

  const patch = (p, body) => api(`/products/${p.id}`, { method: "PUT", body }).then(load).catch((x) => setErr(x.message));
  const del = (p) => confirm(t("\"{name}\" o'chirilsinmi?", { name: p.name })) && api(`/products/${p.id}`, { method: "DELETE" }).then(load).catch((x) => setErr(x.message));

  const startEdit = (p) => { setErr(""); setEdit({ id: p.id, name: p.name, price: String(p.price), discount: String(discountOf(p)), brand_id: p.brand_id ?? "", description: p.description ?? "" }); };
  async function saveEdit() {
    const d = Number(edit.discount || 0);
    if (!(d >= 0 && d <= 100)) return setErr(t("Chegirma 0 dan 100 gacha bo'lishi kerak"));
    setErr("");
    try {
      await api(`/products/${edit.id}`, { method: "PUT", body: { name: edit.name, price: edit.price, discount: String(d), brand_id: edit.brand_id ? +edit.brand_id : null, description: edit.description.trim() || null } });
      setEdit(null); load();
    } catch (x) { setErr(x.message); }
  }

  return (
    <>
      <h1 className="page">{t("Mahsulotlar")}</h1>
      {err && <p className="alert" role="alert">{err}</p>}
      <form className="inline" onSubmit={create}>
        <input required placeholder={t("Nomi")} minLength={2} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
        <input required type="number" step="0.01" min="0.01" placeholder={t("Narx")} value={f.price} onChange={(e) => setF({ ...f, price: e.target.value })} />
        <input type="number" step="0.01" min="0" max="100" placeholder={t("Chegirma %")} aria-label={t("Chegirma foizda")} value={f.discount} onChange={(e) => setF({ ...f, discount: e.target.value })} />
        <input required type="number" min="0" placeholder={t("Zaxira")} value={f.stock} onChange={(e) => setF({ ...f, stock: e.target.value })} />
        <select required value={f.category_id} onChange={(e) => setF({ ...f, category_id: e.target.value })}>
          <option value="">{t("Kategoriya…")}</option>
          {cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <select aria-label={t("Brend")} value={f.brand_id} onChange={(e) => setF({ ...f, brand_id: e.target.value })}>
          <option value="">{t("Brendsiz")}</option>
          {brands.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
        </select>
        <input className="desc-in" placeholder={t("Tavsif (ixtiyoriy)")} maxLength={5000} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} />
        {user.role === "super_admin" && (
          <select required value={f.market_id} onChange={(e) => setF({ ...f, market_id: e.target.value })}>
            <option value="">{t("Do'kon…")}</option>
            {markets.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
          </select>
        )}
        <label className="filefield" title={t("JPG, PNG, WEBP yoki GIF, {mb} MB gacha", { mb: MAX_IMAGE_MB })}>
          {preview ? <img src={preview} alt={t("Tanlangan rasm")} /> : <span aria-hidden="true">📷</span>}
          <span>{files.length ? t("{n} ta rasm tanlandi", { n: files.length }) : t("Rasmlar tanlash")}</span>
          <input ref={fileRef} type="file" multiple accept={IMAGE_TYPES.join(",")} onChange={pick} />
        </label>
        {files.length > 0 && <button type="button" className="ghost sm" onClick={() => { setFiles([]); fileRef.current.value = ""; }}>{t("Rasmlarni olib tashlash")}</button>}
        <button>{t("Qo'shish")}</button>
      </form>

      <div className="toolrow">
        <input type="search" placeholder={t("Mahsulotni nomi bilan qidirish…")} aria-label={t("Mahsulot qidirish")} value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
        <span className="muted small">{t("{n} ta mahsulot", { n: data.total })}</span>
      </div>

      <div className="scroll"><table>
        <thead><tr><th>{t("Rasm")}</th><th>{t("Nomi")}</th><th>{t("Narx")}</th><th>{t("Chegirma")}</th><th>{t("Zaxira")}</th><th>{t("Faol")}</th><th></th></tr></thead>
        <tbody>
          {data.items.map((p) => {
            const editing = edit?.id === p.id;
            return (
              <Fragment key={p.id}>
              <tr className={editing ? "edit" : ""}>
                <td><div className="imgcell">
                  {(() => { const imgs = productImages(p); return (
                    <div className="imgrow">
                      {imgs.length === 0 && <Thumb product={p} mini />}
                      {imgs.map((img) => (
                        <div className="imgitem" key={img.file}>
                          <Thumb product={{ ...p, image_file_id: img.file }} mini />
                          <button type="button" className="imgx" aria-label={t("Rasmni olib tashlash")} title={t("Olib tashlash")} onClick={() => removeImage(p, img)}>×</button>
                        </div>
                      ))}
                      {imgs.length < MAX_PRODUCT_IMAGES && (
                        <label className="link filebtn pillbtn up" title={t("{n} / {max} rasm", { n: imgs.length, max: MAX_PRODUCT_IMAGES })}>{imgs.length ? t("+ Rasm") : t("Rasm yuklash")}
                          <input type="file" multiple accept={IMAGE_TYPES.join(",")} onChange={(e) => addImages(p, e)} />
                        </label>
                      )}
                    </div>); })()}
                </div></td>
                {editing ? (<>
                  <td><input className="nm" aria-label={t("Nomi")} value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></td>
                  <td><input type="number" step="0.01" min="0.01" aria-label={t("Narx")} value={edit.price} onChange={(e) => setEdit({ ...edit, price: e.target.value })} /></td>
                  <td><input type="number" step="0.01" min="0" max="100" aria-label={t("Chegirma %")} value={edit.discount} onChange={(e) => setEdit({ ...edit, discount: e.target.value })} /></td>
                </>) : (<>
                  <td>{p.name}</td>
                  <td>{money(p.price)}{discountOf(p) > 0 && <span className="final">{money(finalPrice(p))}</span>}</td>
                  <td>{discountOf(p) > 0 ? <span className="pill">−{discountOf(p)}%</span> : <span className="muted">—</span>}</td>
                </>)}
                <td><input type="number" className="qty" min="0" defaultValue={p.stock} aria-label={t("Zaxira")} onBlur={(e) => +e.target.value !== p.stock && patch(p, { stock: +e.target.value })} /></td>
                <td><input type="checkbox" aria-label={t("Faol")} checked={p.is_active} onChange={(e) => patch(p, { is_active: e.target.checked })} /></td>
                <td><div className="actions">
                  {editing ? (<>
                    <button className="sm" onClick={saveEdit}>{t("Saqlash")}</button>
                    <button className="ghost sm" onClick={() => setEdit(null)}>{t("Bekor")}</button>
                  </>) : (<>
                    <button className="link edit" onClick={() => startEdit(p)}>{t("Tahrirlash")}</button>
                    <button className="link danger" onClick={() => del(p)}>{t("O'chirish")}</button>
                  </>)}
                </div></td>
              </tr>
              {editing && (
                <tr className="edit editrow"><td colSpan={7}>
                  <div className="inline">
                    <select aria-label={t("Brend")} value={edit.brand_id} onChange={(e) => setEdit({ ...edit, brand_id: e.target.value })}>
                      <option value="">{t("Brendsiz")}</option>{brands.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
                    </select>
                    <input className="desc-in" aria-label={t("Tavsif")} placeholder={t("Tavsif")} maxLength={5000} value={edit.description} onChange={(e) => setEdit({ ...edit, description: e.target.value })} />
                  </div>
                </td></tr>
              )}
              </Fragment>
            );
          })}
        </tbody>
      </table></div>
      {!loading && !data.items.length && !listFail && <div className="empty"><b>{search ? t("Bu nom bilan mahsulot topilmadi") : t("Hali mahsulot yo'q")}</b></div>}
      {listFail && <div className="pager"><button type="button" className="ghost" onClick={() => setTick((t) => t + 1)}>{t("Qayta urinish")}</button></div>}
      {hasMore && !listFail && <div ref={sentinel} className="more" aria-live="polite">{loading ? t("Yuklanmoqda…") : ""}</div>}
    </>
  );
}
