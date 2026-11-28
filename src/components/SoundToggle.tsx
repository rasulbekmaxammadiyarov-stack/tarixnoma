import { Volume2, VolumeX } from 'lucide-react';
import { setMuted, useMuted } from '@/lib/sound';
import { useI18n } from '@/i18n';

export default function SoundToggle({ dark = false }: { dark?: boolean }) {
  const muted = useMuted();
  const { t } = useI18n();
  return (
    <button type="button" onClick={() => setMuted(!muted)} aria-pressed={!muted}
      className={`rounded-lg p-2 transition ${dark ? 'text-parchment/80 hover:bg-white/10' : 'text-navy-500 hover:bg-parchment-200'}`}
      title={muted ? t('draw.soundOn') : t('draw.soundOff')} aria-label={muted ? t('draw.soundOn') : t('draw.soundOff')}>
      {muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
    </button>
  );
}
