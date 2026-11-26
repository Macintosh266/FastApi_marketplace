import { useEffect, useState } from "react";
import { api } from "./api";
import { t } from "./lang";

const cache = new Map();
export function useProductNames(ids) {
  const [, tick] = useState(0);
  const key = [...new Set(ids)].sort().join(",");
  useEffect(() => {
    const need = key ? key.split(",").map(Number).filter((id) => !cache.has(id)) : [];
    if (!need.length) return;
    let live = true;
    Promise.all(need.map((id) => api(`/products/${id}`).then((p) => cache.set(id, p.name)).catch(() => cache.set(id, null))))
      .then(() => live && tick((n) => n + 1));
    return () => { live = false; };
  }, [key]);
  return (id) => cache.get(id) || t("Mahsulot #{id}", { id });
}
