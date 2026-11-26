import { useEffect, useRef, useState } from "react";
import { IMAGE_TYPES, MAX_IMAGE_MB, checkImage } from "./util";
import { t } from "./lang";

export default function FilePick({ file, setFile, onError, label = t("Rasm tanlash") }) {
  const ref = useRef(null);
  const [preview, setPreview] = useState(null);
  useEffect(() => {
    if (!file) { setPreview(null); if (ref.current) ref.current.value = ""; return; }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);
  function pick(e) {
    const f = e.target.files[0];
    if (!f) return;
    const problem = checkImage(f);
    if (problem) { onError?.(problem); e.target.value = ""; return; }
    onError?.(""); setFile(f);
  }
  return (
    <>
      <label className="filefield" title={t("JPG, PNG, WEBP yoki GIF, {mb} MB gacha", { mb: MAX_IMAGE_MB })}>
        {preview ? <img src={preview} alt={t("Tanlangan rasm")} /> : <span aria-hidden="true">📷</span>}
        <span>{file ? file.name : label}</span>
        <input ref={ref} type="file" accept={IMAGE_TYPES.join(",")} onChange={pick} />
      </label>
      {file && <button type="button" className="ghost sm" onClick={() => setFile(null)}>{t("Olib tashlash")}</button>}
    </>
  );
}
