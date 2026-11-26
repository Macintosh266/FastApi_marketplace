import { t } from "./lang";
import { Minus, Plus, Trash } from "./Icons";

export default function Stepper({ qty, max, onChange }) {
  const last = qty <= 1;
  return (
    <div className="stepper">
      <button type="button" className={last ? "rm" : ""} aria-label={last ? t("Olib tashlash") : t("Kamaytirish")} onClick={() => onChange(qty - 1)}>
        {last ? <Trash /> : <Minus />}
      </button>
      <b aria-live="polite">{qty}</b>
      <button type="button" aria-label={t("Ko'paytirish")} disabled={qty >= max} onClick={() => onChange(qty + 1)}><Plus /></button>
    </div>
  );
}
