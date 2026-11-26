if (import.meta.env.DEV) {
  const SECRET = /token|password|secret/i;
  const fmt = (v) => {
    if (v instanceof Error) return v.stack || String(v);
    if (typeof v === "string") return v;
    try {
      const s = JSON.stringify(v, (k, x) => (SECRET.test(k) ? "***" : x), 2);
      return s && s.length > 3000 ? s.slice(0, 3000) + " …(qisqartirildi)" : s ?? String(v);
    } catch { return String(v); }
  };
  const send = (level, args) => {
    fetch("/__log", { method: "POST", body: JSON.stringify({ level, args: args.map(fmt) }), keepalive: true }).catch(() => {});
  };
  for (const level of ["log", "info", "warn", "error", "debug"]) {
    const orig = console[level].bind(console);
    console[level] = (...args) => {
      orig(...args);
      if (typeof args[0] === "string" && args[0].includes("Download the React DevTools")) return;
      send(level, args);
    };
  }
  window.addEventListener("error", (e) => send("error", [`Ushlanmagan xato: ${e.message} (${e.filename}:${e.lineno})`]));
  window.addEventListener("unhandledrejection", (e) => send("error", [`Ushlanmagan promise xatosi: ${fmt(e.reason)}`]));
}
