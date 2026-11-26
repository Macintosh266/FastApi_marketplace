import { useEffect, useRef, useState } from "react";
import { api } from "../../api";
import { BrandMark } from "../../Brand";
import { useSite } from "../../site";
import { useSection } from "../../useSection";
import { checkImage, IMAGE_TYPES, MAX_IMAGE_MB, fmtCardNumber } from "../../util";
import { t } from "../../lang";

function TransferCardPanel() {
  const [saved, setSaved] = useState(null);
  const [f, setF] = useState({ number: "", holder: "", note: "" });
  const sec = useSection();
  const load = () => api("/payments/transfer-card").then((c) => { setSaved(c); setF({ number: fmtCardNumber(c.number || ""), holder: c.holder || "", note: c.note || "" }); }).catch(() => {});
  useEffect(() => { load(); }, []);

  const save = (e) => {
    e.preventDefault();
    sec.run(async () => {
      await api("/payments/transfer-card", { method: "PUT", body: { number: f.number.replace(/\D/g, ""), holder: f.holder || undefined, note: f.note || undefined } });
      await load();
    }, t("Karta saqlandi ✓"));
  };
  const remove = () => confirm(t("Do'kon kartasi o'chirilsinmi? \"Kartaga o'tkazma\" usuli o'chadi.")) && sec.run(async () => {
    await api("/payments/transfer-card", { method: "DELETE" });
    setF({ number: "", holder: "", note: "" }); await load();
  }, t("Karta o'chirildi"));

  return (
    <form className="panel" onSubmit={save}>
      <h2>{t("Do'kon kartasi")}</h2>
      <p className="muted small">{t("Xaridor \"Kartaga o'tkazma\" usulini tanlasa, buyurtma sahifasida shu karta raqami ko'rsatiladi. Karta kiritilmasa, bu usul o'chiq turadi.")}</p>
      <label>{t("Karta raqami")}
        <input required inputMode="numeric" placeholder="8600 0000 0000 0000" value={f.number} onChange={(e) => setF({ ...f, number: fmtCardNumber(e.target.value.slice(0, 19)) })} />
      </label>
      <label>{t("Karta egasi (ixtiyoriy)")}<input maxLength={60} placeholder={t("ALI VALIYEV")} value={f.holder} onChange={(e) => setF({ ...f, holder: e.target.value })} /></label>
      <label>{t("Xaridorga izoh (ixtiyoriy)")}<input maxLength={200} placeholder={t("Izohga buyurtma raqamini yozing")} value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} /></label>
      {saved?.enabled && <p className="small muted">{t("Hozir faol:")} <b>{fmtCardNumber(saved.number)}</b></p>}
      {sec.note}
      <div className="actions">
        <button disabled={sec.busy}>{sec.busy ? t("Saqlanmoqda…") : t("Saqlash")}</button>
        {saved?.enabled && <button type="button" className="ghost cancelbtn" disabled={sec.busy} onClick={remove}>{t("O'chirish")}</button>}
      </div>
    </form>
  );
}

export default function SiteSettings() {
  const { site, setSite } = useSite();
  const [name, setName] = useState(site.brand_name);
  const nameSec = useSection();
  const logoSec = useSection();
  const fileRef = useRef(null);
  useEffect(() => { setName(site.brand_name); }, [site.brand_name]);

  const saveName = (e) => {
    e.preventDefault();
    nameSec.run(async () => setSite(await api("/site", { method: "PUT", body: { brand_name: name } })), t("Nom saqlandi ✓"));
  };

  function pick(e) {
    const file = e.target.files[0]; e.target.value = "";
    if (!file) return;
    const problem = checkImage(file);
    if (problem) return logoSec.run(async () => { throw new Error(problem); });
    const fd = new FormData(); fd.append("file", file);
    logoSec.run(async () => setSite(await api("/site/logo", { method: "POST", body: fd })), t("Logotip yangilandi ✓"));
  }
  const removeLogo = () => logoSec.run(async () => setSite(await api("/site/logo", { method: "DELETE" })), t("Logotip olib tashlandi"));

  return (
    <>
      <h1 className="page">{t("Sayt")}</h1>
      <div className="pgrid">
        <form className="panel" onSubmit={saveName}>
          <h2>{t("Sayt nomi")}</h2>
          <label>{t("Nom")}
            <input required maxLength={60} value={name} onChange={(e) => setName(e.target.value)} />
          </label>
          <div className="brandprev" aria-label={t("Ko'rinishi")}>
            <BrandMark name={name} /><b>{name.trim() || "—"}</b>
          </div>
          {nameSec.note}
          <button disabled={nameSec.busy || !name.trim() || name.trim() === site.brand_name}>{t("Saqlash")}</button>
        </form>

        <section className="panel">
          <h2>{t("Logotip (emblema)")}</h2>
          <p className="muted small">{t("Kvadrat shakldagi rasm yaxshi ko'rinadi. JPG, PNG, WEBP yoki GIF, {mb} MB gacha. Logotip bo'lmasa, nomning birinchi harfi ko'rsatiladi.", { mb: MAX_IMAGE_MB })}</p>
          <div className="brandprev"><BrandMark /><b>{site.brand_name}</b></div>
          <div className="maplinks">
            <label className="link filebtn pillbtn up">{site.logo ? t("Almashtirish") : t("Logotip yuklash")}
              <input ref={fileRef} type="file" accept={IMAGE_TYPES.join(",")} onChange={pick} disabled={logoSec.busy} />
            </label>
            {site.logo && <button type="button" className="link pillbtn danger rm" disabled={logoSec.busy} onClick={removeLogo}>{t("Olib tashlash")}</button>}
          </div>
          {logoSec.note}
        </section>

        <TransferCardPanel />
      </div>
    </>
  );
}
