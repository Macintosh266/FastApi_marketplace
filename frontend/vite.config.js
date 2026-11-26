import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

function terminalLog() {
  return {
    name: "terminal-log",
    apply: "serve",
    configureServer(server) {
      server.middlewares.use("/__log", (req, res) => {
        if (req.method !== "POST") { res.statusCode = 405; return res.end(); }
        let body = "";
        req.on("data", (c) => (body += c));
        req.on("end", () => {
          try {
            const { level, args } = JSON.parse(body);
            const out = level === "error" ? console.error : level === "warn" ? console.warn : console.log;
            out(`\x1b[36m[brauzer:${level}]\x1b[0m`, ...args);
          } catch { }
          res.statusCode = 204; res.end();
        });
      });
    },
  };
}

export default defineConfig({ plugins: [react(), terminalLog()], server: { port: 3000 } });
