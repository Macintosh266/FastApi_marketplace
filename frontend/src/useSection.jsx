import { useState } from "react";

export function useSection() {
  const [msg, setMsg] = useState({ type: "", text: "" });
  const [busy, setBusy] = useState(false);
  async function run(fn, okText) {
    setMsg({ type: "", text: "" }); setBusy(true);
    try { await fn(); setMsg({ type: "ok", text: okText }); return true; }
    catch (x) { setMsg({ type: "err", text: x.message }); return false; }
    finally { setBusy(false); }
  }
  const note = msg.text && (msg.type === "ok"
    ? <p className="ok" role="status">{msg.text}</p>
    : <p className="alert" role="alert">{msg.text}</p>);
  return { run, busy, note };
}
