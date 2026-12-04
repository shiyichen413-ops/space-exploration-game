// A small seeded random number generator (mulberry32): the same seed gives the
// same sector, which is what makes the screenshot scenes repeatable.
import { CLOCK_RATE, CLOCK_START } from './config.js';

export function createRandom(seed) {
  let a = seed | 0;
  return function random() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A whole number in [min, max] from the seeded stream. */
export function randomInt(random, min, max) {
  return min + Math.floor(random() * (max - min + 1));
}

/** A float in [min, max) from the seeded stream. */
export function randomRange(random, min, max) {
  return min + random() * (max - min);
}

/** One element of `items`, picked by the seeded stream. */
export function randomPick(random, items) {
  return items[Math.floor(random() * items.length)];
}

/** A shuffled copy of `items`, using only the seeded stream. */
export function shuffled(random, items) {
  const copy = items.slice();
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

/** A deterministic mission-clock stamp, so log entries read like a survey diary. */
export function clockStamp(elapsedSeconds) {
  const totalMinutes = CLOCK_START.hour * 60 + CLOCK_START.minute + Math.floor(elapsedSeconds * CLOCK_RATE);
  const sol = CLOCK_START.sol + Math.floor(totalMinutes / 1440);
  const mins = totalMinutes % 1440;
  const hh = String(Math.floor(mins / 60)).padStart(2, '0');
  const mm = String(mins % 60).padStart(2, '0');
  return `Sol ${sol} · ${hh}:${mm}`;
}
