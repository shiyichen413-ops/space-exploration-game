// Procedural sound, nothing more: a tiny WebAudio synth for bleeps and chimes.
// No audio files, no network; every sound is a few oscillators the code builds.
let context = null;

function audio() {
  if (context) return context;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    context = new AC();
  } catch {
    return null;
  }
  return context;
}

/** One short tone: frequency, seconds, wave shape, volume. */
export function beep(freq, duration = 0.12, type = 'sine', volume = 0.06) {
  const ac = audio();
  if (!ac) return;
  try {
    if (ac.state === 'suspended') void ac.resume();
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(volume, ac.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + duration);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start();
    osc.stop(ac.currentTime + duration);
  } catch {
    // Sound is garnish: a failure here must never stop the game.
  }
}

/** Two notes up, for a jump plotted. */
export function travelSound() {
  beep(330, 0.1, 'triangle', 0.05);
  setTimeout(() => beep(494, 0.14, 'triangle', 0.05), 90);
}

/** A rising sweep, for a scan completing. */
export function scanSound() {
  beep(520, 0.08, 'sine', 0.05);
  setTimeout(() => beep(780, 0.1, 'sine', 0.05), 80);
  setTimeout(() => beep(1040, 0.12, 'sine', 0.05), 160);
}

/** A small chime, for a discovery catalogued. */
export function foundSound() {
  beep(660, 0.1, 'sine', 0.06);
  setTimeout(() => beep(880, 0.12, 'sine', 0.06), 100);
  setTimeout(() => beep(1320, 0.18, 'sine', 0.05), 200);
}

/** A low buzz, for an action the ship cannot afford. */
export function errorSound() {
  beep(160, 0.16, 'square', 0.04);
}

/** A warm major chord, for the sector surveyed. */
export function winSound() {
  [523, 659, 784].forEach((freq, i) => {
    setTimeout(() => beep(freq, 0.3, 'triangle', 0.05), i * 110);
  });
}

/** Audio stays silent until the player does something: browsers require a gesture. */
export function audioNote() {
  return 'all sounds are synthesized on first user gesture; no audio assets';
}
