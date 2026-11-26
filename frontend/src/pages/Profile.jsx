import { useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";
import { useAuth } from "../auth";
import AddressBook from "./AddressBook";
import { ROLE, LANG, dt } from "../util";
import { useSection } from "../useSection";
import { t } from "../lang";

export default function Profile() {
  const { user, setUser } = useAuth();

  const info = useSection();
  const [f, setF] = useState({ full_name: user.full_name, phone_number: user.phone_number || "", language: user.language });
  const saveInfo = (e) => { e.preventDefault(); info.run(async () => setUser(await api("/users/me", { method: "PUT", body: f })), t("Saqlandi ✓")); };

  return (
    <>
      <div className="profile-head">
        <span className="avatar" aria-hidden="true">{user.full_name[0]}</span>
        <div>
          <h1>{user.full_name}</h1>
          <p className="muted">{user.email} · <span className="rolechip">{ROLE[user.role]}</span> · {t("{date} dan beri", { date: dt(user.created_at) })}</p>
          <p className="linkbtns"><Link to="/orders" className="btn sm">{t("📦 Buyurtmalarim")}</Link><Link to="/settings" className="btn ghost sm">{t("⚙️ Sozlamalar")}</Link></p>
        </div>
      </div>

      <div className="pgrid">
        <form className="panel" onSubmit={saveInfo}>
          <h2>{t("Shaxsiy ma'lumotlar")}</h2>
          <label>{t("Ism familiya")}<input required minLength={2} value={f.full_name} onChange={(e) => setF({ ...f, full_name: e.target.value })} /></label>
          <label>{t("Telefon")}<input required pattern="^\+?998[0-9]{9}$" title="+998901234567" value={f.phone_number} onChange={(e) => setF({ ...f, phone_number: e.target.value })} /></label>
          <label>{t("Til")}
            <select value={f.language} onChange={(e) => setF({ ...f, language: e.target.value })}>
              {Object.entries(LANG).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </label>
          {info.note}
          <button disabled={info.busy}>{t("Saqlash")}</button>
        </form>

        <AddressBook />

      </div>
    </>
  );
}
