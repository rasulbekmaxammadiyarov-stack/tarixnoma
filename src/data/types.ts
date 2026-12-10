export type Lang = 'kaa' | 'uz' | 'ru';
export const LANGS: Lang[] = ['kaa', 'uz', 'ru'];
/**
 * Multilingual text: Uzbek (Latin) and Karakalpak (Latin) are always present;
 * Russian is optional — when missing it is looked up in the content dictionary
 * (src/i18n/content.ru.json) and finally falls back to Uzbek.
 */
export interface L { uz: string; kaa: string; ru?: string }

export type Grade = 5 | 6 | 7 | 8 | 9 | 10 | 11;
export const GRADES: Grade[] = [5, 6, 7, 8, 9, 10, 11];
/** Grades 7–11 split into Uzbekistan / World history tracks. */
export const hasTracks = (g: Grade) => g >= 7;

export type Track = 'general' | 'uzbekistan' | 'world';

/** Textbook (darslik) a topic list belongs to. 5–6 grades: general + Karakalpakstan; 7–11: Uzbekistan, World, Karakalpakstan. */
export type Book = 'general' | 'uzbekistan' | 'world' | 'karakalpakstan';
export const booksFor = (g: Grade): Book[] => (g >= 7 ? ['uzbekistan', 'world', 'karakalpakstan'] : ['general', 'karakalpakstan']);
/** Text kept separately in each language (no automatic filling between languages). */
export interface Text3 { uz: string; kaa: string; ru: string }
/** One entry of a managed topic list ("Mavzular ro‘yxati"). Materials link to it by `topicId`. */
export interface TopicEntry {
  id: string;
  grade: Grade;
  book: Book;
  /** order inside grade + book (0-based) */
  position: number;
  title: Text3;
  description: Text3;
  /** printed page number in the textbook where the topic starts (shown as a badge; opens the book there) */
  bookPage?: number;
  /** shipped with the app (seeded from the curriculum) */
  builtin?: boolean;
  updatedAt?: number;
}
export type ResourceType = 'lesson' | 'slides' | 'video' | 'quiz' | 'game';
export const RESOURCE_TYPES: ResourceType[] = ['lesson', 'slides', 'video', 'quiz', 'game'];

export interface HistEvent { year: number; /** display label, e.g. "1370" or "mil. avv. 329" */ label?: L; text: L }
export interface Term { term: L; def: L }
export interface MCQ { q: L; options: L[]; answer: number; /** optional explanation shown after answering */ explain?: L }

export interface Topic {
  id: string;
  grade: Grade;
  track: Track;
  title: L;
  summary: L;
  points: L[];
  events: HistEvent[];
  terms: Term[];
  questions: MCQ[];
  /** Approximate video length in minutes */
  videoMin: number;
}

/**
 * Every game type (30). The catalog in src/games/catalog.ts says which engine plays each kind,
 * its category, default timer and points; the content lives on the material record.
 */
export const GAME_KINDS = [
  // quick duel & logic
  'truefalse', 'whoisright', 'oddone', 'causeeffect', 'whichfirst', 'flashfact',
  // chronology
  'timeline', 'yearrange', 'dateduel', 'centuries', 'brokenchrono', 'erakey',
  // people, sources & terms
  'whoami', 'source', 'chest', 'matching', 'nickname', 'termdef',
  // map, places & symbols
  'map', 'era', 'route', 'monument', 'neighbors', 'mapfact',
  // team attack & fast rounds
  'blitz', 'auction', 'threehints', 'fixtext', 'chain', 'superfinal',
  // simple topic games: strict +10 per correct item
  'quickpair', 'quicktf', 'quickorder',
] as const;
export type GameKind = (typeof GAME_KINDS)[number];

export interface QuizData { mcq: MCQ[]; chrono?: HistEvent[] }
/** Text of one slide (read from an uploaded .pptx for the safe in-site view). */
export interface Slide { title: L; bullets: L[] }
export interface EraItem { id: string; name: L; period: string; clues: L[] }
export interface MapQuestion { city: string; prompt: L }
/** "Kim menman?" — facts are revealed one by one (most vague first). */
export interface PersonItem { answer: L; facts: L[]; distractors: L[] }
/** "Haqiqatmi yoki Afsona?" duel statement. */
export interface Statement { text: L; isTrue: boolean; explain: L }
/** "Tarixiy Sandiq" — guess the word letter by letter. */
export interface WordItem { answer: L; clue: L }
/** "Manba egasini top!" — quote/excerpt and its author or period. */
export interface QuoteItem { text: L; answer: L; distractors: L[]; note: L }
/**
 * One question with options — the shared format of most games (Kim haq?, Ortiqchasini chiqar,
 * Yilni top, Atama izohi, Blits, Auksion, Super-final …). `answer` is the index of the right option.
 */
export interface ChoiceItem {
  q: L;
  options: L[];
  answer: number;
  /** shown after answering */
  explain?: L;
  /** keep the options in the given order (years, centuries) instead of shuffling them */
  ordered?: boolean;
}
/** "Yo‘nalish bo‘ylab sayohat": stops of a historical route in the right order. */
export interface RouteItem { title: L; stops: L[]; note?: L }

/**
 * A PDF textbook file. Large books are stored as parts of PART_SIZE bytes (cloud mode) so they fit the
 * storage per-object limit; the reader requests only the byte ranges it needs.
 */
export interface BookFile {
  name: string;
  size: number;
  pages?: number;
  store: 'cloud' | 'local';
  /** storage keys of the parts in order (cloud) or the single IndexedDB key (local) */
  parts: string[];
  partSize: number;
  uploadedAt: number;
}
/** Cover image of a book (resized in the browser before upload). */
export interface BookCover { key: string; store: 'cloud' | 'local'; mime: string; size: number; width: number; height: number; uploadedAt: number }
/** One PDF book in the "Darsliklar" library of a grade + textbook + language. */
export interface BookEntry {
  id: string;
  grade: Grade;
  book: Book;
  /** each language has its own list of books */
  lang: Lang;
  position: number;
  title: string;
  author?: string;
  year?: string;
  description?: string;
  /** PDF pages before the book's printed page 1 (cover, contents…): PDF page = printed page + pageOffset */
  pageOffset?: number;
  file: BookFile;
  /** front cover picture; the default cover is drawn when missing */
  cover?: BookCover;
  createdAt: number;
  updatedAt: number;
}

/** Kind of an uploaded material file. */
export type FileKind = 'lesson' | 'video' | 'slides' | 'quiz';
/**
 * An uploaded file attached to a material. The bytes live in Supabase Storage (cloud mode, private
 * bucket "materials", key "<material id>/<file>") or in this browser's IndexedDB (local mode);
 * the material record only keeps this metadata.
 */
export interface FileRef {
  key: string;
  name: string;
  size: number;
  mime: string;
  /** lower-case extension without the dot: docx, doc, mp4, webm, mov, pptx, ppt (older: pdf), json, csv, xlsx */
  ext: string;
  kind: FileKind;
  store: 'cloud' | 'local';
  uploadedAt: number;
  /**
   * PowerPoint only: the same presentation as a PDF, made on the server with LibreOffice (pictures, backgrounds,
   * fonts and layout kept), stored next to the file. `src` = the file key it was made from (a replaced file
   * gets a new one).
   */
  preview?: { key: string; src: string; pages: number; size: number; at: number; v?: number };
  /** the PDF could not be made from this file (src = file key) */
  previewError?: { src: string; error?: string; at?: number; v?: number };
}

/** A class or group (e.g. "7-A") with its students, for the random draw. */
export interface Student { id: string; name: string }
export interface DrawRecord { at: number; names: string[]; purpose: 'board' | 'test' | 'game' }
export interface ClassGroup {
  id: string; name: string; grade: Grade; students: Student[];
  /** ids already called in the current round */
  called: string[];
  /** most recent draws (newest first) */
  history?: DrawRecord[];
}

/** Saved copy of a class list ("Arxiv"), made manually or automatically before clear/replace. */
export interface RosterSnapshot {
  id: string;
  label: string;
  grade: Grade;
  groupName: string;
  students: string[];
  savedAt: number;
  reason: 'manual' | 'beforeClear' | 'beforeReplace';
}

/** "Dars to‘plami": an ordered set of materials launched in sequence during a lesson. */
export interface LessonPack { id: string; title: string; grade: Grade; note?: string; items: string[]; createdAt: number; updatedAt: number; lastUsed?: number }

/** Points tracker used during quizzes and classroom games. */
export interface ScoreEntry { id: string; name: string; score: number; /** roster student id */ ref?: string; /** class / group name */ group?: string }
export interface Scoreboard {
  open: boolean; collapsed: boolean; title: string; entries: ScoreEntry[];
  /** dragged position (top-left, px); default is the bottom-right corner */
  pos?: { x: number; y: number };
  tab?: 'scores' | 'classes';
  /** slid down to the small corner pill after a click outside the panel (scores are kept) */
  min?: boolean;
}

/**
 * A material is fully self-contained: everything a viewer or game shows lives on
 * the record itself, so built-in (template) materials can be edited like any other.
 */
export interface Resource {
  id: string;
  type: ResourceType;
  grade: Grade;
  track: Track;
  /** links a built-in material to a curriculum topic (used by the topic filter) */
  topicId?: string;
  title: L;
  description: L;
  tags: L[];
  /** year / period badge shown on the card, e.g. "1370" or "mil. avv. 329" */
  era?: L;
  /** access tier — PRO materials are locked for free users only when paid mode is on */
  tier?: 'free' | 'pro';
  /** only the name of a PRO material the user may not open yet (no Pro subscription); never has content */
  locked?: boolean;
  /** shipped with the app (restorable via "reset to defaults") */
  builtin?: boolean;
  /** a built-in material that the teacher has modified */
  edited?: boolean;
  /** created by the teacher via the add form */
  custom?: boolean;
  url?: string;
  /** uploaded file: lesson plan (Word), slides (PowerPoint), video or the original test file */
  file?: FileRef;
  /** language of the material itself; undefined = all three languages */
  lang?: Lang;
  durationMin?: number;
  /** key dates (lesson, video) or timeline game events */
  events?: HistEvent[];
  /** glossary (lesson) or matching game pairs */
  terms?: Term[];
  /* quiz */
  quiz?: QuizData;
  /* games */
  game?: GameKind;
  eras?: EraItem[];
  mapQuestions?: MapQuestion[];
  persons?: PersonItem[];
  statements?: Statement[];
  words?: WordItem[];
  quotes?: QuoteItem[];
  /** question-with-options games */
  rounds?: ChoiceItem[];
  /** route games */
  routes?: RouteItem[];
  createdAt?: number;
  updatedAt?: number;
}

export const l = (uz: string, kaa: string, ru?: string): L => (ru ? { uz, kaa, ru } : { uz, kaa });
