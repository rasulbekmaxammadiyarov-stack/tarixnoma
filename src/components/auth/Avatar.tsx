import type { User } from '@/auth/types';
import { useAvatarUrl } from '@/lib/avatar';

/** Round profile picture, or the initials when there is none. */
export default function Avatar({ user, size = 40, className = '' }: { user: Pick<User, 'name' | 'avatarPath'>; size?: number; className?: string }) {
  const url = useAvatarUrl(user.avatarPath);
  const initials = user.name.split(/\s+/).map((p) => p[0]).slice(0, 2).join('').toUpperCase() || '?';
  return (
    <span className={`relative grid shrink-0 place-items-center overflow-hidden rounded-full bg-navy font-crest font-bold text-bronze-light ${className}`}
      style={{ width: size, height: size, fontSize: Math.max(10, size * 0.36) }} data-avatar={url ? 'image' : 'initials'}>
      {url ? <img src={url} alt="" className="h-full w-full object-cover" draggable={false} /> : initials}
    </span>
  );
}
