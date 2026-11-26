import { t } from "./lang";
export function Stars({ value = 0, size = 18, onChange, label = t("Baho") }) {
  const full = Math.round(value);
  return (
    <span className={`stars${onChange ? " pick" : ""}`} role={onChange ? "radiogroup" : "img"} aria-label={onChange ? label : `${label}: ${value} / 5`}>
      {[1, 2, 3, 4, 5].map((n) => {
        const on = n <= full;
        const star = (
          <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12 2.5l2.9 6.1 6.6.9-4.8 4.6 1.2 6.6L12 17.5l-5.9 3.2 1.2-6.6L2.5 9.5l6.6-.9z" fill={on ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
          </svg>
        );
        return onChange
          ? <button key={n} type="button" className={`star${on ? " on" : ""}`} role="radio" aria-checked={n === value} aria-label={t("{n} yulduz", { n })} onClick={() => onChange(n)}>{star}</button>
          : <i key={n} className={`star${on ? " on" : ""}`}>{star}</i>;
      })}
    </span>
  );
}
