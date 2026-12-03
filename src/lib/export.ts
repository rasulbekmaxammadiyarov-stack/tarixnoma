/** Deterministic shuffle (same order on every screen of the same test). */
export function shuffleStable<X>(arr: X[]): X[] {
  return arr.map((x, i) => ({ x, k: (i * 7919 + 13) % 31 })).sort((a, b) => a.k - b.k).map((o) => o.x);
}

export function shuffle<X>(arr: X[]): X[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
