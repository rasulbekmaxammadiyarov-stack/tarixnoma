export type Lang = 'uz' | 'kaa';
/** Bilingual text: Uzbek (Latin) and Karakalpak (Latin). */
export type L = Record<Lang, string>;

export type Grade = 5 | 6 | 7 | 8 | 9 | 10 | 11;
export const GRADES: Grade[] = [5, 6, 7, 8, 9, 10, 11];
/** Grades 7–11 split into Uzbekistan / World history tracks. */
export const hasTracks = (g: Grade) => g >= 7;

export type Track = 'general' | 'uzbekistan' | 'world';
export type ResourceType = 'lesson' | 'slides' | 'video' | 'quiz' | 'game';
export const RESOURCE_TYPES: ResourceType[] = ['lesson', 'slides', 'video', 'quiz', 'game'];

export interface HistEvent { year: number; /** display label, e.g. "1370" or "mil. avv. 329" */ label?: L; text: L }
export interface Term { term: L; def: L }
export interface MCQ { q: L; options: L[]; answer: number }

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

export type GameKind = 'timeline' | 'matching' | 'era';

export interface QuizData { mcq: MCQ[]; chrono?: HistEvent[] }

export interface Resource {
  id: string;
  type: ResourceType;
  grade: Grade;
  track: Track;
  topicId?: string;
  title: L;
  description: L;
  tags: L[];
  /** user-created via "Material qo'shish" */
  custom?: boolean;
  url?: string;
  durationMin?: number;
  slides?: { title: L; bullets: L[] }[];
  quiz?: QuizData;
  game?: GameKind;
  objectives?: L[];
  createdAt?: number;
}

export const l = (uz: string, kaa: string): L => ({ uz, kaa });
