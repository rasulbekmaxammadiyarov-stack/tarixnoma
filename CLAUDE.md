# TarixNoma — loyiha qoidalari

## Qat’iy qoidalar

- Hech qachon slayd, dars ishlanma, test yoki boşqa kontent ustiga foydalanuvçi emaili, logini yoki ism-familiyasidan iborat qiya yozuv (watermark overlay) qöşilmasin.
  (Never draw the user's email, login or name over slides, lesson plans, tests or any other content — no diagonal / repeated watermark layer of any kind. `tests/noWatermark.test.ts` enforces this.)
- Özbekça matnlar (`src/i18n/uz.json` va kontent) yangi lotin alifbosida: Ğğ, Öö, Şş, Çç; "ng" saqlanadi; sh / ch / o‘ / g‘ işlatilmaydi (`tests/uzLatin.test.ts`).
- Interfeys yozuvlari uç tilda: uz, kaa, ru.
