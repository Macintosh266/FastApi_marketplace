import { useEffect, useState } from "react";

export default function Picture({ src, alt = "", fallback = "", className = "pic" }) {
  const [bad, setBad] = useState(false);
  useEffect(() => setBad(false), [src]);
  return src && !bad
    ? <img className={className} src={src} alt={alt} loading="lazy" onError={() => setBad(true)} />
    : <span className={`${className} ph`} aria-hidden="true">{fallback}</span>;
}
