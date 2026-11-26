import { lazy, Suspense } from "react";
import { t } from "../lang";

const Inner = lazy(() => import("./MapPicker"));

export default function LazyMap(props) {
  return (
    <Suspense fallback={<div className="map loading" style={{ height: props.height || 280 }}>{t("Xarita yuklanmoqda…")}</div>}>
      <Inner {...props} />
    </Suspense>
  );
}
