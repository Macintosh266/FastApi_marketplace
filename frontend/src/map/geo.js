import { t } from "../lang";
export const TASHKENT = [41.3111, 69.2797];
const NOMINATIM = "https://nominatim.openstreetmap.org";

export const round6 = (x) => Math.round(Number(x) * 1e6) / 1e6;
export const formatCoords = (lat, lng) => `${Number(lat).toFixed(5)}, ${Number(lng).toFixed(5)}`;
export const mapLinks = (lat, lng) => ({
  osm: `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=17/${lat}/${lng}`,
  route: `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`,
});

export async function reverseGeocode(lat, lng) {
  const r = await fetch(`${NOMINATIM}/reverse?format=jsonv2&zoom=18&accept-language=uz,ru&lat=${lat}&lon=${lng}`);
  if (!r.ok) throw new Error(t("Geokoder javob bermadi"));
  const d = await r.json();
  return d.display_name || "";
}

export async function searchAddress(q) {
  const r = await fetch(`${NOMINATIM}/search?format=jsonv2&limit=5&countrycodes=uz&accept-language=uz,ru&q=${encodeURIComponent(q)}`);
  if (!r.ok) throw new Error(t("Qidiruv xizmati javob bermadi"));
  return (await r.json()).map((x) => ({ label: x.display_name, lat: Number(x.lat), lng: Number(x.lon) }));
}
