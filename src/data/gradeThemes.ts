import { l, type Grade, type L } from './types';

export type Motif = 'flame' | 'column' | 'caravan' | 'dome' | 'minaret' | 'quill' | 'star';

/** Each grade gets its own era character: accent colour, emblem and date span. */
export interface GradeTheme { grade: Grade; accent: string; deep: string; tint: string; motif: Motif; span: L }

/** Spans are shown exactly as written (Uzbek text kept verbatim, no alphabet conversion). */
export const GRADE_THEMES: Record<Grade, GradeTheme> = {
  5: { grade: 5, accent: '#B7791F', deep: '#5C3A0A', tint: '#FBF1DC', motif: 'flame', span: l("QADIMGI DAVRDAN HOZIRGI KUNGACHA", "ÁYYEMGI DÁWIRDEN HÁZIRGI KÚNGE SHEKEM", "С ДРЕВНОСТИ ДО НАШИХ ДНЕЙ") },
  6: { grade: 6, accent: '#B4532A', deep: '#5A2412', tint: '#FBE9E0', motif: 'column', span: l("ODAM PAYDO BO'LGAN DAVRDAN MILODIY 476-YILGACHA", "ADAM PAYDA BOLǴAN DÁWIRDEN BIZIŃ ERAMIZDIŃ 476-JILINA SHEKEM", "ОТ ПОЯВЛЕНИЯ ЧЕЛОВЕКА ДО 476 ГОДА Н. Э.") },
  7: { grade: 7, accent: '#1F7A6E', deep: '#0B3B35', tint: '#E3F2EF', motif: 'caravan', span: l("IV-XIII ASRLAR", "IV–XIII ÁSIRLER", "IV–XIII ВЕКА") },
  8: { grade: 8, accent: '#2F4FA8', deep: '#14224F', tint: '#E6EBF8', motif: 'dome', span: l("XIII-XV ASRLAR", "XIII–XV ÁSIRLER", "XIII–XV ВЕКА") },
  9: { grade: 9, accent: '#13809A', deep: '#073A47', tint: '#E1F2F6', motif: 'minaret', span: l("XVI-XIX ASRLAR", "XVI–XIX ÁSIRLER", "XVI–XIX ВЕКА") },
  10: { grade: 10, accent: '#9B2C47', deep: '#4A1020', tint: '#F8E4E9', motif: 'quill', span: l("XIX-XX ASR OXIRI", "XIX – XX ÁSIR AQIRI", "XIX – КОНЕЦ XX ВЕКА") },
  11: { grade: 11, accent: '#1E7A4E', deep: '#0A3A24', tint: '#E2F3EA', motif: 'star', span: l("XX ASR OXIRI - XXI ASR", "XX ÁSIR AQIRI – XXI ÁSIR", "КОНЕЦ XX – XXI ВЕК") },
};

/** Small emblem glyphs drawn in a 24×24 box (stroke = currentColor). */
export const MOTIF_PATHS: Record<Motif, string> = {
  flame: 'M12 21c-3.9 0-6.5-2.6-6.5-6.1 0-3.2 2.4-5 3.6-7.9.6 1.5 1.5 2.4 2.5 2.9-.1-2.6.9-5.2 3-6.9-.2 3 1.4 4.6 2.8 6.6 1 1.4 1.6 3 1.6 4.9 0 3.9-2.9 6.5-7 6.5zM12 21c-1.6 0-2.8-1.1-2.8-2.7 0-1.7 1.5-2.4 2.3-4 .9 1.2 3.3 2.1 3.3 4 0 1.6-1.2 2.7-2.8 2.7z',
  column: 'M4 6h16M5 4h14l1 2H4zM6 8h12M7 8v11M10.4 8v11M13.6 8v11M17 8v11M5 19h14M4 21h16',
  caravan: 'M3 17l1.2-4.5c.3-1.2 1.4-2 2.6-2h.6c.6-1.6 1.8-2.6 3.1-2.6s2 1 2.6 2.3c.5-.9 1.3-1.4 2.2-1.4 1.6 0 2.3 1.6 2.5 3.1l1.4-3.9 1.4-.3-.3 1.6-1.8 4.6M6 17v4M9.5 17v4M15 17v4M18 16.5V21M3 17h16',
  dome: 'M12 2.5v2.2M12 4.7c-4.2 2.4-6.4 6.3-6 10.3h12c.4-4-1.8-7.9-6-10.3zM12 4.7c-1.6 2.7-2.3 6.3-2 10.3M12 4.7c1.6 2.7 2.3 6.3 2 10.3M5 15h14v2.6H5zM4 21h16M6.5 17.6V21M17.5 17.6V21',
  minaret: 'M12 2v2M10.4 4h3.2l.5 3h-4.2zM9.6 7h4.8M10 7l-1 14h6l-1-14M8.6 11.5h6.8M8.2 16h7.6M7 21h10',
  quill: 'M20 3c-5.5.6-10 4.4-11.6 10l-1.6 1.6 2.6 2.6 1.6-1.6C16.6 14 20.4 9.5 21 4zM8.4 13L3 20.6M13 9.6l-2.4 2.4M4.5 21h7',
  star: 'M12 2.5l2.2 4.4 4.5-1.6-1.6 4.5 4.4 2.2-4.4 2.2 1.6 4.5-4.5-1.6L12 21.5l-2.2-4.4-4.5 1.6 1.6-4.5L2.5 12l4.4-2.2-1.6-4.5 4.5 1.6zM12 8.6a3.4 3.4 0 1 1 0 6.8 3.4 3.4 0 0 1 0-6.8z',
};
