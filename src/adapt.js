/** Difficulty band for one skill. Steps up after 4 first tries, down after 2 misses. */
export function noteSkill(stats, firstTry, letter) {
  const row = stats || { firstTry: 0, attempts: 0, streak: 0, missStreak: 0, band: 0, weak: [] };
  row.attempts = (row.attempts || 0) + 1;
  row.weak = Array.isArray(row.weak) ? row.weak.slice() : [];
  if (firstTry) {
    row.firstTry = (row.firstTry || 0) + 1;
    row.streak = (row.streak || 0) + 1;
    row.missStreak = 0;
    if (row.streak >= 4) {
      row.band = Math.min(2, (row.band || 0) + 1);
      row.streak = 0;
    }
    if (letter) row.weak = row.weak.filter((item) => item !== letter);
  } else {
    row.streak = 0;
    row.missStreak = (row.missStreak || 0) + 1;
    if (row.missStreak >= 2) {
      row.band = Math.max(0, (row.band || 0) - 1);
      row.missStreak = 0;
    }
    if (letter && !row.weak.includes(letter)) row.weak = row.weak.concat(letter).slice(-8);
  }
  return row;
}

/** Prefer a letter the child missed, until it is answered right. */
export function preferWeak(rng, pool, weak) {
  const hits = (weak || []).map((letter) => String(letter).toUpperCase()).filter((letter) => pool.includes(letter));
  if (hits.length && rng() < 0.72) return hits[Math.floor(rng() * hits.length)];
  return pool[Math.floor(rng() * pool.length)];
}
