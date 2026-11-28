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
  context/store.tsx        Bookmarks + user materials (localStorage), active viewer
  components/viewers/      Lesson / Slides / Video / Quiz (self-check, classroom) / Game viewers
  games/                   TimelineBuilder, MatchingGame, EraQuiz (+ map), OrderList
  pages/                   Home, Grade (tracks + 5 tabs), Search, Bookmarks
  lib/export.ts            Print-to-PDF and Word (.doc) export
```

## Adding content

Add a `topic(...)` entry in `src/data/topics.ts` — the lesson plan, slide deck, video card,
quiz and game data for it are generated automatically. Grades 7–11 use the `uzbekistan` or
`world` track; grades 5–6 use `general`.

## Notes

- Sample video cards have no real video attached; they offer a YouTube search for the topic.
  Materials added with a YouTube link via "Material qo‘shish" embed directly.
- Karakalpak translations should be reviewed by a native-speaking teacher before production use.
- The map is schematic (approximate borders).
