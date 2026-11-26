import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../api";
import { useAuth } from "../auth";
import { useTheme, THEMES } from "../theme";
import { useSection } from "../useSection";
import CardsBook from "./CardsBook";
import { t } from "../lang";

export default function Settings() {
  const { user, setUser, logout } = useAuth();
  const nav = useNavigate();
  const [theme, setTheme] = useTheme();

  const mail = useSection();
  const [m, setM] = useState({ new_email: "", password: "" });
  const saveMail = (e) => {
    e.preventDefault();
    mail.run(async () => { setUser(await api("/users/me/email", { method: "PUT", body: m })); setM({ new_email: "", password: "" }); }, t("Email yangilandi ✓"));
  };

  const pw = useSection();
  const [p, setP] = useState({ old_password: "", new_password: "", repeat: "" });
  const savePw = (e) => {
    e.preventDefault();
    if (p.new_password !== p.repeat) return pw.run(async () => { throw new Error(t("Yangi parollar bir xil emas")); });
    pw.run(async () => {
      await api("/auth/change-password", { method: "POST", body: { old_password: p.old_password, new_password: p.new_password } });
      setP({ old_password: "", new_password: "", repeat: "" });
    }, t("Parol o'zgartirildi ✓"));
  };

  const out = () => { logout(); nav("/login", { replace: true }); };

  return (
    <>
      <h1 className="page">{t("Sozlamalar")}</h1>
      <div className="pgrid">
        <section className="panel">
          <h2>{t("Ko'rinish")}</h2>
          <label>{t("Mavzu")}
            <select value={theme} onChange={(e) => setTheme(e.target.value)}>
              {Object.entries(THEMES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </label>
          <p className="muted small">{t("«Avtomatik» qurilmangiz sozlamasiga ergashadi.")}</p>
        </section>

        <section className="panel">
          <h2>{t("Seans")}</h2>
          <p className="muted small">{user.full_name} · {user.email}</p>
          <button className="ghost" onClick={out}>{t("Chiqish")}</button>
        </section>

        <CardsBook />

        <form className="panel" onSubmit={saveMail}>
          <h2>{t("Email o'zgartirish")}</h2>
          <p className="muted small">{t("Hozirgi:")} {user.email}</p>
          <label>{t("Yangi email")}<input required type="email" autoComplete="email" value={m.new_email} onChange={(e) => setM({ ...m, new_email: e.target.value })} /></label>
          <label>{t("Parol (tasdiqlash uchun)")}<input required type="password" autoComplete="current-password" value={m.password} onChange={(e) => setM({ ...m, password: e.target.value })} /></label>
          {mail.note}
          <button disabled={mail.busy}>{t("Emailni o'zgartirish")}</button>
        </form>

        <form className="panel" onSubmit={savePw}>
          <h2>{t("Parolni o'zgartirish")}</h2>
          <label>{t("Eski parol")}<input required type="password" autoComplete="current-password" value={p.old_password} onChange={(e) => setP({ ...p, old_password: e.target.value })} /></label>
          <label>{t("Yangi parol")}<input required type="password" minLength={6} maxLength={72} autoComplete="new-password" value={p.new_password} onChange={(e) => setP({ ...p, new_password: e.target.value })} /></label>
          <label>{t("Yangi parolni takrorlang")}<input required type="password" minLength={6} maxLength={72} autoComplete="new-password" value={p.repeat} onChange={(e) => setP({ ...p, repeat: e.target.value })} /></label>
          {pw.note}
          <button disabled={pw.busy}>{t("Parolni o'zgartirish")}</button>
        </form>
      </div>
    </>
  );
}
