import { useEffect, useState } from 'react';

/** Where floating panels should render: inside the full-screen element if there is one, else <body>. */
export function useOverlayRoot(): HTMLElement {
  const get = () => (document.fullscreenElement as HTMLElement | null) ?? document.body;
  const [root, setRoot] = useState<HTMLElement>(get);
  useEffect(() => {
    const h = () => setRoot(get());
    document.addEventListener('fullscreenchange', h);
    return () => document.removeEventListener('fullscreenchange', h);
  }, []);
  return root;
}
