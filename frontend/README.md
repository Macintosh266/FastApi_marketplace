# MarketPlace frontend (React + Vite)

```bash
cd frontend
cp .env.example .env     # VITE_API_URL — backend manzili
npm install
npm run dev              # http://localhost:3000
```

Backend `.env` faylida `CORS_ORIGINS=http://localhost:3000` bo'lishi kerak (default shunday).

Sahifalar: Katalog, Savat/Buyurtma, Buyurtmalarim, Boshqaruv (staff/admin), Statistika (faqat admin/super_admin).

## Mahsulot rasmlari
Rasm "Boshqaruv" sahifasida mahsulot qo'shishda yoki jadvaldan ("Yuklash" / "Almashtirish") yuklanadi.
Backend fayllarni `UPLOAD_DIR` (default: `uploads/`) papkasida saqlaydi va `/uploads/products/<nom>` orqali beradi.
Productionda bu papkani doimiy saqlang (volume) va zaxira nusxasini oling.

## Chegirma va profil
- Chegirma foizda (0–100) kiritiladi. Xaridor to'laydigan narxni backend hisoblaydi (`final_price`), buyurtma ham shu narxda yoziladi.
- Mavjud bazaga `products.discount` ustuni ilova ishga tushganda avtomatik qo'shiladi (qo'lda migratsiya shart emas).
- Profil sahifasi (`/profile`): ma'lumotlar, til, email, parol va saqlangan manzillar.

## Boshqaruv paneli (`/admin`)
Rolga qarab bo'limlar ko'rinadi (haqiqiy ruxsat backend'da tekshiriladi):

| Bo'lim | staff | admin | super_admin |
|---|:--:|:--:|:--:|
| Mahsulotlar (brend, tavsif, chegirma, rasm), Buyurtmalar | ✓ | ✓ | ✓ |
| Mening do'konim (nom, manzil, faollik) | | ✓ | |
| Foydalanuvchilar (qidirish, bloklash), Fikrlar, Statistika | | ✓ | ✓ |
| Kategoriyalar, Brendlar, barcha Do'konlar (+ Billz kalitlari), rol berish | | | ✓ |

## Terminalga chiqarish (faqat `npm run dev`)
Kodning istalgan joyiga `console.log("nom", qiymat)` yozing — natija brauzer konsolida ham,
`npm run dev` ochiq turgan terminalda ham `[brauzer:log] ...` ko'rinishida chiqadi.
`console.warn`, `console.error` va ushlanmagan xatolar ham yuboriladi; barcha API so'rovlari `[api] ...` bilan avtomatik yoziladi.
`password`, `token`, `secret` nomli maydonlar `***` bilan almashtiriladi. Production build'da bu o'chiq.

## Xarita va manzillar
- **Profil → Manzillarim:** manzilni xaritada ko'rish ("Xaritada"), xaritadan o'zgartirish ("O'zgartirish": xaritada bosing yoki markerni sudrang),
  yangisini qo'shish, o'chirish. Manzil matni nuqtadan avtomatik to'ldiriladi va qo'lda tahrirlanadi.
- **Savat:** yetkazib berishda "Xaritadan tanlash" yoki saqlangan 📍 manzil; nuqta buyurtma bilan birga saqlanadi.
- **Boshqaruv → Buyurtmalar:** xodim buyurtma manzilini xaritada ko'radi va "Yo'nalishni ochish" havolasini oladi.
- Qidiruv, "Mening joylashuvim" (brauzer ruxsati kerak) va nuqta bo'yicha manzil topish bor.
- Texnologiya: Leaflet + OpenStreetMap plitkalari, manzil qidirish — Nominatim. API kalit kerak emas.
  Nominatim ommaviy xizmati yengil foydalanish uchun (sekundiga ~1 so'rov). Yuklama oshsa, `src/map/geo.js` dagi
  `reverseGeocode` va `searchAddress` funksiyalarini o'z geokoderingizga (yoki Yandex/Google) almashtiring.
- Leaflet faqat xarita ochilganda yuklanadi (alohida chunk).

## Kategoriya stikeri va brend rasmi
Boshqaruv → Kategoriyalar / Brendlar: yaratishda rasm tanlash, jadvaldan "Yuklash / Almashtirish / Olib tashlash".
Stiker katalogdagi kategoriya tugmalarida, brend rasmi mahsulot sahifasida ko'rinadi (rasm bo'lmasa — avvalgi belgi).
Shaffof PNG/WEBP tavsiya etiladi. Fayllar `uploads/categories/` va `uploads/brands/` ichida saqlanadi.
