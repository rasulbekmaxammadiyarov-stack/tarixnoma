# TarixNoma

Educational platform for History teachers in Uzbekistan and Karakalpakstan (grades 5–11).
Bilingual UI and content: **Uzbek (Latin)** and **Karakalpak (Latin)**.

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
  context/store.tsx        Local database (localStorage): CRUD, reset, export/import, bookmarks
  context/dialog.tsx       Bilingual confirm dialogs and toasts
  components/editor/       Bilingual add/edit form for every material type
  components/viewers/      Lesson / Slides / Video / Quiz (self-check, classroom) / Game viewers
  games/                   TimelineBuilder, MatchingGame, EraQuiz (+ map), OrderList
  pages/                   Home, Grade (tracks + 5 tabs), Search, Bookmarks
  lib/export.ts            Print-to-PDF and Word (.doc) export
```

## Editing materials

On first visit all built-in template materials are copied into `localStorage`
(`tarixnoma.db.v2`) alongside the teacher's own materials, so **every** material can be
edited (✏️) or deleted (🗑) from its card or viewer. Each record is self-contained
(lesson stages, slides, questions, timeline events, matching pairs, era/map questions).

The database menu (🛢 in the header, and on the home page) offers:
- **Bazani yuklab olish (Export)** — saves everything to one `.json` file;
- **Bazani yuklash (Import)** — loads such a file in another browser/computer (replaces the current base);
- **Standart holatga qaytarish** — restores deleted/edited built-in materials (teacher-created ones are kept).

## Projector games and the class draw

Seven game types: timeline, matching, map/era quiz, **«Kim menman?»** (facts worth 100→25),
**«Haqiqatmi yoki Afsona?»** (two-team duel, 15 s timer, keys Q/W and O/P),
**«Tarixiy Sandiq»** (guess the term letter by letter, 6 tries) and **«Manba egasini top!»**
(quotes/excerpts → author or period). Every grade ships with two sample sets of each new game
(`src/data/classroomGames.ts`; duel and chest content is generated from the topics).

**O‘quvchilar va Qur’a** (header, grade page, and the 🎲 button inside every test/game):
class rosters per grade/group (bulk paste, edit, delete, sample list), a spinning wheel with
optional sound (Web Audio) and confetti, 1 or 2 students (duel), three purposes
(board / test / game) and a no-repeat queue. Rosters are stored in `tarixnoma.classes` and are
part of the database export/import.

## Teacher workflow

- **Dars to‘plamlari** (`/packs`): bundle materials into an ordered lesson pack; "Darsni boshlash"
  opens a floating player that steps through them (works above classroom/full-screen mode).
  Add any material via the folder icon on its card. Deleting a material removes it from packs.
- **Ball hisoblagichi**: floating points tracker (teams «Turon»/«Sug‘d», drawn students, any name)
  with +1/+5/−1, and an end-of-activity summary (podium, ranking, copy as text).
- **Dars varaqasi**: lesson plans and quizzes print as clean A4 hand-outs via `@media print`
  (`src/components/PrintSheet.tsx`), with an optional answer-key variant.
- **Save status**: last saved time + backup reminder when changes are newer than the last export.
  Export/Import covers materials, bookmarks, class rosters (with draw history) and lesson packs.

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
