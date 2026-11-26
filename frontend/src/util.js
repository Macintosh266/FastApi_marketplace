import { BASE } from "./api";
import { getLang, t, tmap } from "./lang";

const LOCALES = { uz: "ru-RU", ru: "ru-RU", en: "en-US" };
export const money = (n) => `${Number(n).toLocaleString(LOCALES[getLang()])} ${t("so'm")}`;
const utc = (s) => (s.endsWith("Z") || s.includes("+") ? s : s + "Z");
export const dt = (s) => (s ? new Date(utc(s)).toLocaleString(LOCALES[getLang()], { dateStyle: "short", timeStyle: "short" }) : "");
export const STATUS = tmap({ new: "Yangi", confirmed: "Tasdiqlandi", delivering: "Yetkazilmoqda", done: "Yakunlandi", canceled: "Bekor qilindi" });
export const PAY_METHOD = tmap({ cash: "Naqd pul", payme: "Payme", card: "Kartaga o'tkazma" });
export const fmtCardNumber = (n = "") => n.replace(/\D/g, "").replace(/(.{4})/g, "$1 ").trim();
export const PAY_STATUS = tmap({ pending: "To'lanmagan", review: "Tekshirilmoqda", paid: "To'langan", refunded: "Qaytarilgan" });
export const ROLE = tmap({ user: "Xaridor", staff: "Xodim", admin: "Admin", super_admin: "Super admin" });
export const hue = (str = "") => [...str].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 7);
const ICONS = [["meva", "🍎"], ["sabzavot", "🥕"], ["sut", "🥛"], ["non", "🍞"], ["go'sht", "🥩"], ["gosht", "🥩"], ["baliq", "🐟"], ["ichimlik", "🥤"], ["shirin", "🍫"], ["tuxum", "🥚"], ["yog", "🧈"], ["tozalik", "🧴"], ["kiyim", "👕"]];
export const catIcon = (name = "") => (ICONS.find(([k]) => name.toLowerCase().includes(k)) || [, "🛒"])[1];

const OWN_FILE = /^[0-9a-f]{32}\.(jpg|png|webp|gif)$/;
export const fileUrl = (folder, name) => (name && OWN_FILE.test(name) ? `${BASE}/uploads/${folder}/${name}` : null);
export const imageUrl = (p) => fileUrl("products", p?.image_file_id);
export const stickerUrl = (c) => fileUrl("categories", c?.sticker);
export const brandImageUrl = (b) => fileUrl("brands", b?.image);

export const MAX_PRODUCT_IMAGES = 5;
export const productImages = (p) => [
  ...(p.image_file_id ? [{ id: null, file: p.image_file_id }] : []),
  ...(p.extra_images || []).map((i) => ({ id: i.id, file: i.file_id })),
];
export const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];
export const MAX_IMAGE_MB = 5;
export function checkImage(file) {
  if (!IMAGE_TYPES.includes(file.type)) return t("Faqat JPG, PNG, WEBP yoki GIF rasm tanlang");
  if (file.size > MAX_IMAGE_MB * 1024 * 1024) return t("Rasm hajmi {mb} MB dan oshmasligi kerak", { mb: MAX_IMAGE_MB });
  return "";
}

export const finalPrice = (p) => Number(p.final_price ?? p.price);
export const discountOf = (p) => Number(p.discount) || 0;
export const LANG = { uz: "O'zbekcha", ru: "Русский", en: "English" };
