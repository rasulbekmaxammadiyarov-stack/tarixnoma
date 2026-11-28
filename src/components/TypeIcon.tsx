import { BookOpenText, Gamepad2, ListChecks, Presentation, PlayCircle, type LucideProps } from 'lucide-react';
import type { ResourceType } from '@/data/types';

const MAP = { lesson: BookOpenText, slides: Presentation, video: PlayCircle, quiz: ListChecks, game: Gamepad2 } as const;

export const TYPE_COLORS: Record<ResourceType, string> = {
  lesson: 'bg-navy text-parchment',
  slides: 'bg-bronze text-white',
  video: 'bg-[#7C2D12] text-parchment',
  quiz: 'bg-[#365314] text-parchment',
  game: 'bg-[#4C1D95] text-parchment',
};

export default function TypeIcon({ type, ...props }: { type: ResourceType } & LucideProps) {
  const C = MAP[type];
  return <C {...props} />;
}
