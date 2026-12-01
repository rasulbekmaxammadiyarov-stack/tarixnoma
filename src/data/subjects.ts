import type { Book, Grade, Resource, Track } from './types';

/*
 * Grade → subject (textbook) → topic → the topic's materials.
 * A material belongs to a topic by `topicId`. Materials without a topic (the grade's games, final tests,
 * older uploads) are shown under the subject as "general materials" and can be attached to a topic.
 */

/** Track of new materials of a subject (also how topic-less materials are matched to it). */
export const trackOfBook = (grade: Grade, book: Book): Track => (grade < 7 ? 'general' : book === 'world' ? 'world' : 'uzbekistan');

/** Subject whose general materials another one shows: Karakalpakstan history uses the Uzbekistan / general ones. */
export const hostBook = (grade: Grade, book: Book): Book => (book === 'karakalpakstan' ? (grade < 7 ? 'general' : 'uzbekistan') : book);

/** A topic-less material of this grade listed under a subject (not for Karakalpakstan, which only borrows games). */
function belongs(r: Resource, grade: Grade, book: Book): boolean {
  if (r.grade !== grade || book === 'karakalpakstan') return false;
  if (grade < 7) return true;
  return r.track === 'general' || r.track === book;
}

/** Materials of a grade without a valid topic, shown under the subject (games only for Karakalpakstan). */
export function looseMaterials(resources: Resource[], grade: Grade, book: Book, topicIds: Set<string>): Resource[] {
  const host = hostBook(grade, book);
  return resources.filter((r) => !(r.topicId && topicIds.has(r.topicId)) && belongs(r, grade, host) && (book !== 'karakalpakstan' || r.type === 'game'));
}
