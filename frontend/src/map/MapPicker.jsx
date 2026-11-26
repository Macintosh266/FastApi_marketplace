import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { TASHKENT } from "./geo";
import { t } from "../lang";

const pin = L.divIcon({ className: "pin", html: "<i></i>", iconSize: [30, 42], iconAnchor: [15, 40] });

export default function MapPicker({ value, onPick, readOnly = false, height = 280, center = null }) {
  const el = useRef(null);
  const mapRef = useRef(null);
  const markerRef = useRef(null);
  const pickRef = useRef(onPick);
  pickRef.current = onPick;

  useEffect(() => {
    const map = L.map(el.current, { center: value ? [value.lat, value.lng] : TASHKENT, zoom: value ? 16 : 12, scrollWheelZoom: false });
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: "&copy; OpenStreetMap" }).addTo(map);
    if (!readOnly) map.on("click", (e) => pickRef.current?.(e.latlng.lat, e.latlng.lng));
    mapRef.current = map;
    const t = setTimeout(() => map.invalidateSize(), 0);
    return () => { clearTimeout(t); map.remove(); mapRef.current = null; markerRef.current = null; };
  }, []); // eslint-disable-line

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (!value) { markerRef.current?.remove(); markerRef.current = null; return; }
    const ll = [value.lat, value.lng];
    if (!markerRef.current) {
      const m = L.marker(ll, { icon: pin, draggable: !readOnly, keyboard: !readOnly, title: t("Manzil") }).addTo(map);
      if (!readOnly) m.on("dragend", () => { const p = m.getLatLng(); pickRef.current?.(p.lat, p.lng); });
      markerRef.current = m;
    } else markerRef.current.setLatLng(ll);
    if (!map.getBounds().contains(ll)) map.setView(ll, Math.max(map.getZoom(), 16), { animate: false });
  }, [value?.lat, value?.lng, readOnly]); // eslint-disable-line

  useEffect(() => {
    if (center && mapRef.current) mapRef.current.setView([center.lat, center.lng], 17, { animate: false });
  }, [center?.id]); // eslint-disable-line

  return <div ref={el} className="map" style={{ height }} role="application" aria-label={t("Xarita")} />;
}
