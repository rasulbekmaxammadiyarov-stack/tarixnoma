import { ArrowRightLeft, CheckCheck, Flag, Gavel, MapPin, PackageOpen, Swords, type LucideIcon } from 'lucide-react';
import type { GameKind } from '@/data/types';

export const GAME_ICON: Record<GameKind, LucideIcon> = {
  duel: Swords, tfblitz: CheckCheck, chronorace: Flag, auction: Gavel, mystery: PackageOpen, causes: ArrowRightLeft, place: MapPin,
};

export function GameIcon({ kind, size = 18, className }: { kind?: GameKind; size?: number; className?: string }) {
  const Icon = (kind && GAME_ICON[kind]) || Swords;
  return <Icon size={size} className={className} aria-hidden />;
}
