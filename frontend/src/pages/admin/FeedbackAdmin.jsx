import { useEffect, useState } from "react";
import { api } from "../../api";
import { dt } from "../../util";
import { t } from "../../lang";

const PAGE = 20;
const FILTERS = [["", "Hammasi"], ["false", "Ko'rilmagan"], ["true", "Ko'rilgan"]];

export default function FeedbackAdmin() {
  const [data, setData] = useState({ items: [], total: 0 });
  const [filter, setFilter] = useState("false");
  const [page, setPage] = useState(1);
  const [err, setErr] = useState("");
  const [loading, setLoading] = useState(true);
  const load = () => api("/feedback", { query: { is_reviewed: filter, page, page_size: PAGE } })
    .then(setData).catch((x) => setErr(x.message)).finally(() => setLoading(false));
  useEffect(() => { load(); }, [filter, page]); // eslint-disable-line
  const review = (f) => api(`/feedback/${f.id}/reviewed`, { method: "PUT" }).then(load).catch((x) => setErr(x.message));
  const pages = Math.max(1, Math.ceil(data.total / PAGE));
  return (
    <>
      <h1 className="page">{t("Fikr-mulohazalar")}</h1>
      <div className="tabs" role="tablist">
        {FILTERS.map(([v, l]) => <button key={v} role="tab" aria-selected={filter === v} className={filter === v ? "active" : ""} onClick={() => { setFilter(v); setPage(1); }}>{t(l)}</button>)}
      </div>
      {err && <p className="alert" role="alert">{err}</p>}
      {data.items.map((f) => (
        <article className="order" key={f.id}>
          <header><div><b>{t("Foydalanuvchi #{id}", { id: f.user_id })}</b> <span className="muted small">{dt(f.created_at)}</span></div>
            {f.is_reviewed ? <span className="badge done">{t("Ko'rilgan")}</span> : <button className="sm" onClick={() => review(f)}>{t("Ko'rildi deb belgilash")}</button>}</header>
          <p className="fbtext">{f.text}</p>
        </article>
      ))}
      {!loading && !data.items.length && <div className="empty"><b>{filter === "false" ? t("Ko'rilmagan fikr yo'q") : t("Fikr topilmadi")}</b></div>}
      {pages > 1 && (<div className="pager">
        <button className="ghost" disabled={page <= 1} onClick={() => setPage(page - 1)}>{t("Oldingi")}</button><span>{page} / {pages}</span>
        <button className="ghost" disabled={page >= pages} onClick={() => setPage(page + 1)}>{t("Keyingi")}</button></div>)}
    </>
  );
}
