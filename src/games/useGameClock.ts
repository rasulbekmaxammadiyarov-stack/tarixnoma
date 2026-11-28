import { useEffect, useState } from 'react';

export function useGameClock(running: boolean, resetKey: unknown) {
  const [sec, setSec] = useState(0);
  useEffect(() => setSec(0), [resetKey]);
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => setSec((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, [running]);
  return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
}
