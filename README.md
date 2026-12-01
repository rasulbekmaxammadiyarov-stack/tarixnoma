# TarixNoma

Educational platform for History teachers in Uzbekistan and Karakalpakstan (grades 5–11).
Trilingual UI and content: **Qaraqalpaqsha** (default), **O‘zbekcha** and **Русский**, each marked with an inline SVG flag (`src/components/Flag.tsx`).

## Run

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # static output in dist/ (hash routing; works on any static host)
```

## Structure

```
src/
  i18n/uz.json, kaa.json   UI strings (dotted keys, {var} interpolation)
  i18n/index.tsx           I18nProvider: t('tabs.lesson'), tr({uz, kaa}) for content
  data/types.ts            Grade, Track, Resource, Topic, L = {uz, kaa}
  data/topics.ts           Curriculum topics (28) with points, events, terms, questions
  data/resources.ts        Builds lesson plans, slides, videos, quizzes, games from topics; search
  data/games.ts            Era clues, map cities, schematic Uzbekistan outline
  context/store.tsx        Materials DB: Supabase `materials` table in cloud mode, localStorage offline
  auth/                    AuthContext + supabaseAdapter (cloud) / localAdapter (demo)
  lib/supabase.ts          Supabase client (enabled when VITE_SUPABASE_* are set)
  context/dialog.tsx       Bilingual confirm dialogs and toasts
  components/editor/       Bilingual add/edit form for every material type
  components/viewers/      Lesson / Slides / Video / Quiz (self-check, classroom) / Game viewers
  games/                   TimelineBuilder, MatchingGame, EraQuiz (+ map), OrderList
  pages/                   Home, Grade (tracks + 5 tabs), Search, Bookmarks
  lib/export.ts            Print-to-PDF and Word (.doc) export
```

## Editing materials

In cloud mode materials live in Supabase (see below). In local mode, on first visit all built-in
template materials are copied into `localStorage` (`tarixnoma.db.v2`) alongside the teacher's own materials, so **every** material can be
edited (✏️) or deleted (🗑) from its card or viewer. Each record is self-contained
(lesson stages, slides, questions, timeline events, matching pairs, era/map questions).

The database menu (🛢 in the header, and on the home page) offers:
- **Bazani yuklab olish (Export)** — saves everything to one `.json` file;
- **Bazani yuklash (Import)** — loads such a file in another browser/computer (replaces the current base);
- **Standart holatga qaytarish** — restores deleted/edited built-in materials (teacher-created ones are kept).

## Projector games and the class draw

**30 game types in 5 categories**, each available for every grade 5–11 (Uzbekistan,
Karakalpakstan and world history), in Karakalpak, Uzbek and Russian:

| Category | Games |
|---|---|
| Quick duel & logic | Haqiqatmi yoki Afsona? · Kim haq? (2 pozitsiya) · Ortiqchasini chiqar · Sabab yoki Natija? · Qaysi biri oldin? · Bir soniya — bir fakt |
| Chronology | Vaqt chizig‘ini tuzish · Yilni top (diapazon) · Sanalar dueli · Asrlar chorrahasi · O‘zgargan xronologiya · Davr kaliti |
| People, sources, terms | Men kimman? · Manba egasini top · Tarixiy sandiq · Juftini top (shaxs — hissa) · Laqab va unvon · Atama izohi |
| Map, places, symbols | Xaritadan top · Qaysi davlat / saltanat? · Yo‘nalish bo‘ylab sayohat · Tarixiy obida · Chegaradosh qo‘shnilar · Karta vs Fakt |
| Team attack | Blits-estafeta (60 s) · Auksion · 1 so‘z — 3 ishora · Xato matnni tuzat · Zanjir reaksiyasi · Super-final |

Every game opens in the same frame (`src/games/GameShell.tsx`): a 15–20-second rules card and the
**«2 Guruh Bahsi va Taymer»** panel (`src/games/arena.tsx`, `ArenaPanel.tsx`):

- timer modes: question timer (10/15/30/45/60 s), round / duel timer (60–180 s) or no timer;
  Start/Pause (also **Space**), +10 s / −10 s, reset; red warning in the last seconds, a short
  signal and «Vaqt tugadi!» at zero; after the first manual start, each new question restarts it;
- two groups with editable names, turn indicator and switch, quick +10 / +20 / −10, auto-turn;
  games award points automatically (names and scores are remembered between games);
- **Proyektor** button: full screen with only the game field, both scores and a big timer.

**Data structure** — one format per engine, all on the material record so admins can edit it:
`rounds` (`ChoiceItem`: question, options, answer, explain — used by 18 games), `statements`
(true/false), `persons` (reveal-the-clues), `routes`, `terms`, `events`, `words`, `quotes`,
`eras`, `mapQuestions`. To add a game or questions:
- `src/data/gameMeta.ts` — title, rules, category, engine, default timer and points of each kind;
- `src/data/gameContent.ts` — generators that build each grade's content from the curriculum topics;
- `src/data/gameBank.ts` — hand-written items (cause → effect, nicknames, monuments, neighbours,
  routes, map facts) with a grade range; append an item and every matching grade gets it;
- or simply edit any game in the app («Tahrirlash»): questions, options and the right answer.

Database v4 adds the 168 new per-grade games to existing local databases; in cloud mode the
first admin login after the update adds them to Supabase once.

**O‘quvchilar va Qur’a** (header, grade page, and the 🎲 button inside every test/game):
class rosters per grade/group (bulk paste, edit, delete, sample list), a spinning wheel with
optional sound (Web Audio) and confetti, 1 or 2 students (duel), three purposes
(board / test / game) and a no-repeat queue. Rosters are stored in `tarixnoma.classes` and are
part of the database export/import.

## PDF textbooks (Darsliklar)

The **Darsliklar** page (left menu, right below «Dars to‘plamlari»; route `/books?grade=&book=&blang=`)
shows grade (5–11, the last visited grade pre-selected) → textbook → language list → books. Old
`/grade/N?tab=books` links redirect there.
**Each language has its own list** (Qaraqalpaqsha / O‘zbekcha / Русский); the list follows the interface
language unless another list is chosen (`?blang=`).

- **Admin only** (buttons hidden for everyone else, writes blocked by RLS): add a PDF (up to **300 MB**;
  extension, size and `%PDF` header are checked and the pages counted before uploading), edit title /
  author / year / description / grade / textbook / language, replace the file, reorder, delete (the file
  is deleted too). The upload shows percent, MB and part number, can be cancelled, and retries a part on
  network errors; a failed upload removes the parts already sent.
- **Cover pictures**: admins upload a front cover per book (.jpg / .jpeg / .png / .webp up to 8 MB;
  type, size and readability checked, then shrunk in the browser to 1000 px JPEG), replace or remove it.
  Cards show it in a 3:4 frame with `object-cover`; books without a cover keep the drawn default cover.
  Covers are stored next to the PDF parts (`<book id>/cover-….jpg`), served by signed URLs, not
  draggable and without a context menu for teachers; replaced, removed or deleted covers are deleted.
- **Storage**: cloud — private bucket `books`, each book stored as 40 MB parts (fits the Free plan's
  50 MB per-object limit), table `books` (schema.sql section 9); local — IndexedDB.
- **Reader** (`src/components/books/BookReader.tsx`): opens inside the site with pdf.js through
  HTTP range requests (`src/lib/pdfRange.ts`), so a 300 MB book opens after downloading only the parts
  of the file it shows; page number, arrows, zoom, fit width/page, full screen.
- **Protection for teachers**: no download button, no bookmark, canvas only (no text to copy), no browser
  PDF toolbar, right-click / Ctrl+S / Ctrl+P blocked, signed links expire after an hour. As with any web
  page, a screenshot cannot be prevented.
- Supabase **Free** plan storage is 1 GB in total — about three 300 MB books; for a full library use
  the Pro plan.

## Topic lists (Mavzular ro‘yxati)

Every grade page has a **Mavzular** tab: textbooks (5–6: *Tarix*, *Qoraqalpog‘iston tarixi*; 7–11:
*O‘zbekiston tarixi*, *Jahon tarixi*, *Qoraqalpog‘iston tarixi*) → an ordered topic list → a topic page
with all its materials grouped as lesson plans, slides, videos, tests and games (filter by type,
«Barcha mavzular» to go back; the URL keeps `book`, `topic` and `type`). Materials in another
language than the interface are hidden behind a toggle; a lesson pack can be made from a topic.

Admins add, edit (title / description typed **separately** in Karakalpak, Uzbek and Russian — nothing
is copied or translated automatically; missing languages are flagged), move up/down, change the
grade or textbook of, and delete topics. Materials link to topics with `topicId` (the editor's topic
list is grouped by textbook; adding from a topic page preselects it); deleting a topic leaves its
materials «without topic».

Data: `src/context/topics.tsx`, `src/data/topicList.ts` (seeded from the curriculum topics).
Local mode: localStorage (`tarixnoma.topics`, included in the JSON export). Cloud mode: Supabase
`topics` table (schema.sql section 8) — approved users read, admins write; the first admin login seeds it.

## Uploading files (video, slides, tests)

«Material qo‘shish» keeps manual entry and links, and adds **file upload** for each type
(`src/components/editor/FileUpload.tsx`, `src/lib/files.ts`):

| Type | Files | Shown as |
|---|---|---|
| Video | .mp4, .webm, .mov — up to 50 MB | the site's own player (any proportion kept, no download button for viewers); length is read automatically |
| Slides | .pdf, .pptx, .ppt — up to 50 MB | **PDF**: page-by-page deck on canvas (keys ←/→, click edges, full screen for projectors), the original design stays intact. **PPTX**: safe in-browser text view of the slides + optional «Office Online» view (cloud only, sends a 1-hour link to Microsoft). **PPT**: clear advice to save as PDF |
| Test | Word (.docx, .doc), .xlsx, .csv, .json — up to 10 MB | parsed into interactive questions with options, right answer and explanation; a preview lists the questions and row-level errors before they are added (templates: CSV / JSON buttons) |

Test file columns (CSV/XLSX, first row = headers, any of the names): `question / savol / soraw / вопрос`
(or `question_uz`, `question_kaa`, `question_ru`), `A`–`F` (or `option1…6`), `answer / javob / juwap / ответ`
(A–F, 1–6 or the option text), `explain / izoh / túsinik / пояснение`. JSON: `{ "questions": [{ "question", "options": [], "answer", "explain" }] }`,
texts may be strings or `{ "uz", "kaa", "ru" }`.

**Word tests** (`src/lib/wordImport.ts`): .docx is read from its XML (paragraphs, Word's automatic
numbering, bold / highlighted runs, tables); .doc (Word 97–2003) through its piece table (plain text,
no formatting); RTF or HTML saved as .doc also work. The parser understands `1.` / `1)` / `Savol 1:` /
`1-savol.` questions (or a line ending with `?`), `A)` `A.` `a)` `А) Б)` options (also several on one line
or plain lines), answers via `Javob: B` / `To‘g‘ri javob:` / `Ответ:`, `*` / `+` / `✓`, a single bold or
highlighted option, or an answer key (`Javoblar: 1-A, 2-C`), and `Izoh:` / `Tushuntirish:` / `Пояснение:`
explanations. A `Savol | A | B | C | D | Javob | Izoh` table is read like a spreadsheet. The preview lists
every question, skipped questions with the reason (by question number) and warnings (fewer than 4
options, conflicting answer marks). Unreadable, broken or password-protected files are never uploaded.
A Word template can be downloaded from the import panel.

Unit tests: `npm test` (vitest + jsdom, fixtures in `tests/fixtures`, rebuilt by
`scripts/make-quiz-fixtures.py`).

Type and size are checked before upload, a progress bar shows the upload, and replaced, removed or
abandoned uploads (editor cancelled) are deleted again; deleting a material deletes its file.
Metadata (file name, size, type, date, grade, topic, material language, PRO/free) lives on the
material record, so files work with filters, search, bookmarks, lesson packs and the PRO rules.

- **Cloud mode**: private Supabase Storage bucket `materials` (`supabase/schema.sql`, section 7).
  Only admins write; a file can be read exactly when its material can (free / PRO with paid mode);
  files open through signed URLs that expire after an hour.
- **Local mode**: files are kept in this browser's IndexedDB (not included in the JSON export).

## Teacher workflow

- **Dars to‘plamlari** (`/packs`): bundle materials into an ordered lesson pack; "Darsni boshlash"
  opens a floating player that steps through them (works above classroom/full-screen mode).
  Add any material via the folder icon on its card. Deleting a material removes it from packs.
- **Roster archive**: “Hammasini tozalash” clears a class list in one click; a copy is saved to the
  **Arxiv** first (also before replace/delete). Save named snapshots manually and restore them (merge or replace).
- **Ball hisoblagichi**: draggable floating points tracker (handle or arrow keys; position remembered),
  with a Grades → Groups → Students tab to award −1/+1/+5/custom points straight from class rosters; (teams «Turon»/«Sug‘d», drawn students, any name)
  with +1/+5/−1, and an end-of-activity summary (podium, ranking, copy as text).
- **Dars varaqasi**: lesson plans and quizzes print as clean A4 hand-outs via `@media print`
  (`src/components/PrintSheet.tsx`), with an optional answer-key variant.
- **Save status**: last saved time + backup reminder when changes are newer than the last export.
  Export/Import covers materials, bookmarks, class rosters (with draw history), saved rosters archive and lesson packs (never user accounts).

## Languages

`src/i18n/{kaa,uz,ru}.json` hold the interface. Material text is stored as `{ uz, kaa, ru? }`;
Russian for the built-in content lives in `src/i18n/content.ru.json` (keyed by the Uzbek text) and is
used whenever a record has no explicit `ru` — so admin edits in Uzbek fall back gracefully. The
editor shows UZ / QQ / RU fields side by side.

## Accounts, roles and content protection

- **Sign-in gate:** only approved accounts reach the platform. On a fresh browser the first screen
  creates the **administrator** (no default password is shipped). Others register (name, role,
  login/e-mail, password) and stay **“Tasdiqlash kutilmoqda” (pending)** until the admin approves them
  in **Admin panel** (`/#/admin`): approve, reject, block, change role/plan, reset password, delete.
- **Roles:** only admins can add/edit/delete materials, export/import/reset the database or open
  the admin panel. Teachers and users can study, run classroom tools, packs, rosters and scoreboards.
- **Plans:** every user and material has a tier (`Bepul` / `Pullik PRO`). Paid mode is **off** by
  default (everything free); when the admin switches it on, PRO materials lock for free accounts.
- **Anti-save (non-admins):** download/print/Word buttons are hidden, print output is blanked,
  `Ctrl/Cmd+P/S/C/X/A/U` are blocked, text selection, copy/cut, right-click and image dragging are
  disabled; opened materials are hidden while the window is in the background, after a capture
  shortcut and while DevTools appear open. One active device per account is enforced by the database.
  There is no idle sign-out: a page can stay open for a whole lesson.
  These are **deterrents**: nothing in a browser can stop screenshots, phone cameras or devtools.

### Supabase (cloud mode) — active on the live site

The production build reads `.env.production` (`VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`).
The publishable key is public by design: every table is protected by Row Level Security.

- **Accounts:** Supabase Auth (e-mail + password). A trigger creates a `profiles` row with status
  `pending`; a pending/rejected/blocked user is signed out right after login.
- **Admin panel:** approve / reject / block, change role and tier (Free / PRO), reset password
  (`admin_set_password`), delete (`admin_delete_user`). The last approved admin cannot be removed.
- **Materials:** the `materials` table is the source of truth. Only admins can write. While
  "paid mode" is on, RLS hides PRO materials from free users. The first admin's login seeds the
  built-in curriculum.
- **First administrator:** open the site, choose "create admin", sign up with a **real e-mail** and
  the one-time setup code. Only its SHA-256 hash is stored (`private.setup_codes`); it is consumed on
  use. To issue a new code, see section 4 of [`supabase/schema.sql`](supabase/schema.sql).

New project setup:

1. Create a Supabase project and run [`supabase/schema.sql`](supabase/schema.sql) in the SQL editor, then
   [`supabase/security.sql`](supabase/security.sql) (one active device per account, device-switch limits,
   security log; data reads then require the account's active sign-in — admins are exempt).
   Then [`supabase/telegram.sql`](supabase/telegram.sql) (Telegram notice for new sign-ups; set the function
   URL for your project in it) and deploy the Edge Function `supabase/functions/telegram-bot`
   (`supabase functions deploy telegram-bot --no-verify-jwt`).

### Telegram: new sign-ups with an approve button

When someone registers, the database calls the Edge Function `telegram-bot` (pg_net trigger, asynchronous —
registration never waits for or fails because of it). The admin chat receives name, login / e-mail, role,
interface language and time (Tashkent) with **✅ Tasdiqlaş** / **❌ Rad etiş** buttons; a press approves or
rejects the account (only while it is still pending) and the message shows the result. Setup:

1. Create a bot with @BotFather (`/newbot`) and copy its token.
2. Supabase → Edge Functions → Secrets: `TELEGRAM_BOT_TOKEN`, and a long random `TELEGRAM_WEBHOOK_SECRET`.
3. Admin panel → *Telegram boti* → **Ulaş va sinov xabarini yuboriş** (registers the webhook), then send
   `/start` to the bot — it replies with the chat id.
4. Add that id as `TELEGRAM_ADMIN_CHAT_ID` and press the button again: a test message arrives.

Until these are set, sign-ups simply are not announced. Only button presses from `TELEGRAM_ADMIN_CHAT_ID`
with the webhook secret are accepted.
2. **Authentication → Sign In / Providers → Email:** keep e-mail/password on and turn
   **"Confirm email" off** (accounts are confirmed by the admin instead). Use real e-mail addresses:
   Supabase rejects made-up domains.
3. Put the project URL and publishable key in `.env.production`, then build and deploy.

**Local/demo mode:** build with the variables empty
(`VITE_SUPABASE_URL= VITE_SUPABASE_PUBLISHABLE_KEY= npm run build`). Accounts and materials then
live in this browser's localStorage (`src/auth/localAdapter.ts`), which is fine for offline demos but
is not a security boundary.

Copy protection (no right-click, saving, printing or text selection for non-admin users) only
discourages casual copying. An approved user can still read the data they are allowed to see.

## Design system

`src/index.css` defines the archival surfaces (`.card`, `.frame` with manuscript corner ornaments,
paper grain), `.rule-title`, `.eyebrow` and `.tnum` (tabular numerals). Each grade has an era
identity (accent colour, emblem, date span) in `src/data/gradeThemes.ts`, used by `Crest`.

## Adding built-in content

Add a `topic(...)` entry in `src/data/topics.ts` — the lesson plan, slide deck, video card,
quiz and game data for it are generated automatically. Existing visitors see new built-ins
after using "Standart holatga qaytarish". Grades 7–11 use the `uzbekistan` or
`world` track; grades 5–6 use `general`.

## Notes

- Sample video cards have no real video attached; they offer a YouTube search for the topic.
  Materials added with a YouTube link via "Material qo‘shish" embed directly.
- Karakalpak translations should be reviewed by a native-speaking teacher before production use.
- The map is schematic (approximate borders).
