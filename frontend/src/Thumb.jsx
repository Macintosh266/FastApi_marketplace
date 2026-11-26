import { useEffect, useState } from "react";
import { hue, imageUrl } from "./util";

export default function Thumb({ product, mini = false, children }) {
  const src = imageUrl(product);
  const [bad, setBad] = useState(false);
  useEffect(() => setBad(false), [src]);
  return (
    <div className={`thumb${mini ? " mini" : ""}`} style={{ "--h": hue(product.name) }}>
      {src && !bad
        ? <img src={src} alt={product.name} loading="lazy" onError={() => setBad(true)} />
        : <span>{product.name[0]}</span>}
      {children}
    </div>
  );
}
