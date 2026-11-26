import { useState } from "react";
import { api } from "../api";
import { t } from "../lang";

export default function Feedback() {
  const [text, setText] = useState("");
  const [state, setState] = useState({ type: "", msg: "" });
  const [busy, setBusy] = useState(false);
  async function send(e) {
    e.preventDefault(); setBusy(true); setState({ type: "", msg: "" });
    try { await api("/feedback", { method: "POST", body: { text } }); setText(""); setState({ type: "ok", msg: t("Rahmat! Fikringiz yuborildi ✓") }); }
    catch (x) { setState({ type: "err", msg: x.message }); } finally { setBusy(false); }
  }
  return (
    <>
      <h1 className="page">{t("Fikr bildirish")}</h1>
      <form className="panel narrow wide-narrow" onSubmit={send}>
        <p className="muted">{t("Taklif, shikoyat yoki savolingizni yozing — administratorlar ko'rib chiqadi.")}</p>
        <label>{t("Xabaringiz")}
          <textarea required minLength={3} maxLength={3000} rows={6} value={text} onChange={(e) => setText(e.target.value)} />
        </label>
        <div className="muted small">{text.length} / 3000</div>
        {state.msg && (state.type === "ok" ? <p className="ok" role="status">{state.msg}</p> : <p className="alert" role="alert">{state.msg}</p>)}
        <button disabled={busy}>{busy ? t("Yuborilmoqda…") : t("Yuborish")}</button>
      </form>
    </>
  );
}
