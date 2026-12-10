import {
  ArrowUpDown, BookA, CheckCheck, ListOrdered, Puzzle, CalendarDays, CalendarRange, Castle, CircleSlash2, Compass, Crown, Feather, FileWarning, Flag, Gavel,
  GitFork, Hourglass, KeyRound, Landmark, Lightbulb, Link, Link2, MapPin, Medal, PackageOpen, Route, Ruler, Scale, Search, Shuffle, Swords, Timer, Zap,
  type LucideIcon,
} from 'lucide-react';
import type { GameKind } from '@/data/types';

export const GAME_ICON: Record<GameKind, LucideIcon> = {
  truefalse: Swords, whoisright: Scale, oddone: CircleSlash2, causeeffect: GitFork, whichfirst: ArrowUpDown, flashfact: Zap,
  timeline: Hourglass, yearrange: Ruler, dateduel: CalendarDays, centuries: CalendarRange, brokenchrono: Shuffle, erakey: KeyRound,
  whoami: Search, source: Feather, chest: PackageOpen, matching: Link2, nickname: Crown, termdef: BookA,
  map: MapPin, era: Flag, route: Route, monument: Landmark, neighbors: Compass, mapfact: Castle,
  blitz: Timer, auction: Gavel, threehints: Lightbulb, fixtext: FileWarning, chain: Link, superfinal: Medal,
  quickpair: Puzzle, quicktf: CheckCheck, quickorder: ListOrdered,
};

export function GameIcon({ kind, size = 18, className }: { kind?: GameKind; size?: number; className?: string }) {
  const I = (kind && GAME_ICON[kind]) || Swords;
  return <I size={size} className={className} aria-hidden="true" />;
}
