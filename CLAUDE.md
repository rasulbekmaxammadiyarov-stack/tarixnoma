# TarixNoma — loyiha qoidalari

## Qat’iy qoidalar

- Hech qachon slayd, dars ishlanma, test yoki boşqa kontent ustiga foydalanuvçi emaili, logini yoki ism-familiyasidan iborat qiya yozuv (watermark overlay) qöşilmasin.
  (Never draw the user's email, login or name over slides, lesson plans, tests or any other content — no diagonal / repeated watermark layer of any kind. `tests/noWatermark.test.ts` enforces this.)
- Saytdan faqat Darslik kitoblar va Dars işlanmalari yuklab olinadi; slaydlar, videolar, testlar va öyinlar faqat sayt içida körinadi (saqlaş taqiqlangan).
  (Only textbooks and lesson plans may be downloaded. Slides, videos, tests and games are view-only: no download / save / print button, no direct file link, `<video controlsList="nodownload" disablePictureInPicture>`. A Pro lesson plan needs an active trial / Pro. `tests/downloadRules.test.ts` enforces this.)
- Özbekça matnlar (`src/i18n/uz.json` va kontent) yangi lotin alifbosida: Ğğ, Öö, Şş, Çç; "ng" saqlanadi; sh / ch / o‘ / g‘ işlatilmaydi (`tests/uzLatin.test.ts`).
- Interfeys yozuvlari uç tilda: uz, kaa, ru.
