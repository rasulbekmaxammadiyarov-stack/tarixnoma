import {
  ArrowRightLeft, BookA, Brain, CalendarClock, CalendarRange, Castle, CheckCheck, Columns2, Crown, Feather, FileSignature, Flag, Gavel,
  HelpCircle, Hourglass, Landmark, Layers, Link2, ListOrdered, MessageSquareText, PackageOpen, PenLine, Puzzle,
  Scale, ScrollText, SearchX, Shield, Sparkles, Swords, Trophy, Zap, type LucideIcon,
} from 'lucide-react';
import type { GameKind } from '@/data/types';

export const GAME_ICON: Record<GameKind, LucideIcon> = {
  match: Puzzle, termdef: BookA, truefalse: CheckCheck, chronology: ListOrdered, clues: PackageOpen, oddone: SearchX, cloze: PenLine,
  causes: ArrowRightLeft, whichyear: CalendarClock, century: Hourglass, whois: Crown, state: Landmark, myth: Sparkles, blitz: Zap,
  flashcards: Layers, memory: Brain, sentence: MessageSquareText, finderror: HelpCircle, earlier: CalendarRange, later: Flag,
  treaty: FileSignature, dynasty: Castle, battle: Shield, culture: Feather, quickquiz: ScrollText, auction: Gavel, chain: Link2,
  compare: Columns2, howmany: Scale, chest: PackageOpen, teamduel: Swords, tournament: Trophy,
};

export function GameIcon({ kind, size = 18, className }: { kind?: GameKind; size?: number; className?: string }) {
  const Icon = (kind && GAME_ICON[kind]) || Swords;
  return <Icon size={size} className={className} aria-hidden />;
}
