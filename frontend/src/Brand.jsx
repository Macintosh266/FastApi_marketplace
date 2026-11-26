import { useEffect, useState } from "react";
import { useSite } from "./site";
import { fileUrl } from "./util";

export function BrandMark({ name }) {
  const { site } = useSite();
  const url = fileUrl("site", site.logo);
  const [bad, setBad] = useState(false);
  useEffect(() => setBad(false), [url]);
  if (url && !bad) return <span className="logo has-img" aria-hidden="true"><img src={url} alt="" onError={() => setBad(true)} /></span>;
  const letter = Array.from((name ?? site.brand_name).trim())[0] || "•";
  return <span className="logo" aria-hidden="true">{letter.toUpperCase()}</span>;
}
