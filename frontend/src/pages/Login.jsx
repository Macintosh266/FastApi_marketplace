import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../auth";
import { t, getLang } from "../lang";

export default function Login() {
  const { login, register } = useAuth();
  const nav = useNavigate();
  const [mode, setMode] = useState("login");
  const [f, setF] = useState({ full_name: "", email: "", phone_number: "+998", password: "" });
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  async function submit(e) {
    e.preventDefault(); setErr(""); setBusy(true);
    try {
      mode === "login" ? await login(f.email, f.password) : await register({ ...f, language: getLang() });
      nav("/");
    } catch (x) { setErr(x.message); } finally { setBusy(false); }
  }
  const isLogin = mode === "login";
  return (
    <div className="auth">
      <aside className="auth-side">
        <h1>{t("Do'kondan to'g'ri uyingizgacha")}</h1>
        <p>{t("Bir nechta do'kon mahsulotlari bitta joyda. Tanlang, buyurtma bering, holatini kuzating.")}</p>
      </aside>
      <form className="auth-form" onSubmit={submit}>
        <h2>{isLogin ? t("Hisobingizga kiring") : t("Hisob yarating")}</h2>
        {!isLogin && (<>
          <label>{t("Ism familiya")}<input required minLength={2} autoComplete="name" value={f.full_name} onChange={set("full_name")} /></label>
          <label>{t("Telefon")}<input required pattern="^\+?998[0-9]{9}$" title="+998901234567" autoComplete="tel" value={f.phone_number} onChange={set("phone_number")} /></label>
        </>)}
        <label>Email<input required type="email" autoComplete="email" value={f.email} onChange={set("email")} /></label>
        <label>{t("Parol")}<input required type="password" minLength={6} maxLength={72} autoComplete={isLogin ? "current-password" : "new-password"} value={f.password} onChange={set("password")} /></label>
        {err && <p className="alert" role="alert">{err}</p>}
        <button disabled={busy}>{busy ? t("Kuting…") : isLogin ? t("Kirish") : t("Ro'yxatdan o'tish")}</button>
        <button type="button" className="link" onClick={() => { setMode(isLogin ? "register" : "login"); setErr(""); }}>
          {isLogin ? t("Hisobingiz yo'qmi? Ro'yxatdan o'ting") : t("Hisobingiz bormi? Kiring")}
        </button>
      </form>
    </div>
  );
}
