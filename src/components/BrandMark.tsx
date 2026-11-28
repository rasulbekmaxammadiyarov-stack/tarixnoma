/** Public URL of the brand logo; BASE_URL keeps it working under the GitHub Pages subpath. */
export const LOGO_URL = `${import.meta.env.BASE_URL}logo.png`;

/**
 * TarixNoma brand logo (public/logo.png): a rounded app-icon tile with a hairline ring and soft
 * shadow. `dark` uses a light ring so the tile stays defined on dark backgrounds.
 */
export default function BrandMark({ size = 40, dark = false, className = '' }: { size?: number; dark?: boolean; className?: string }) {
  return (
    <img src={LOGO_URL} width={size} height={size} alt="TarixNoma" draggable={false} decoding="async"
      style={{ width: size, height: size, borderRadius: Math.round(size * 0.22) }}
      className={`inline-block shrink-0 select-none bg-[#00112A] object-cover ring-1 ${dark ? 'ring-white/20 shadow-[0_4px_14px_-4px_rgba(0,0,0,.7)]' : 'ring-black/10 shadow-[0_4px_12px_-4px_rgba(15,23,42,.45)]'} ${className}`} />
  );
}
