// Sons 100 % synthétisés en WebAudio : aucun fichier audio à charger.
// Djembé/dundun + balafon/kora pentatonique selon l'arène, tempo dynamique,
// montée de pitch en combo, foule au K.O., et 8 signatures sonores de spéciaux.

let ctx = null, master = null, musicTimer = null, beat = 0;
let urgentMode = false;
let arenaTheme = {
  bpm: 116,
  scale: [261.63, 293.66, 329.63, 392.00, 440.00, 523.25],
  drumDensity: 0.72,
};

export const audioSettings = { sound: true, music: true };

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0.52;
  master.connect(ctx.destination);
}

function env(gain, t, a, peak, d) {
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.linearRampToValueAtTime(peak, t + a);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
}

function tone(freq, freqEnd, dur, type = 'sine', peak = 0.4, when = 0, out = master) {
  if (!ctx || !out) return;
  const t = ctx.currentTime + when;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(Math.max(20, freq), t);
  o.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t + dur);
  env(g, t, 0.005, peak, dur);
  o.connect(g); g.connect(out);
  o.start(t); o.stop(t + dur + 0.05);
}

function noise(dur, filterFreq, peak = 0.35, when = 0, type = 'lowpass', q = 1) {
  if (!ctx || !master) return;
  const t = ctx.currentTime + when;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource(); src.buffer = buf;
  const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = filterFreq; f.Q.value = q;
  const g = ctx.createGain(); env(g, t, 0.003, peak, dur);
  src.connect(f); f.connect(g); g.connect(master);
  src.start(t);
}

function sfxTone(freq, freqEnd, dur, type = 'sine', peak = 0.4, when = 0) {
  if (!audioSettings.sound) return;
  tone(freq, freqEnd, dur, type, peak, when);
}

function sfxNoise(dur, filterFreq, peak = 0.35, when = 0, type = 'lowpass', q = 1) {
  if (!audioSettings.sound) return;
  noise(dur, filterFreq, peak, when, type, q);
}

// Balafon / kora synthétisé (note boisée + harmonique octave)
function balafon(freq, peak = 0.12, dur = 0.32) {
  if (!ctx || !audioSettings.music) return;
  tone(freq, freq * 0.996, dur, 'triangle', peak, 0);
  tone(freq * 2, freq * 1.99, dur * 0.45, 'sine', peak * 0.35, 0);
}

// Acclamation de foule synthétisée (bruit filtré en vagues)
export function playCrowdCheer(dur = 1.1) {
  if (!ctx || !audioSettings.sound) return;
  const t = ctx.currentTime;
  const len = Math.floor(ctx.sampleRate * dur);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) {
    const envEnv = Math.sin((i / len) * Math.PI);
    d[i] = (Math.random() * 2 - 1) * envEnv;
  }
  const src = ctx.createBufferSource(); src.buffer = buf;
  const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.setValueAtTime(750, t);
  bp.frequency.linearRampToValueAtTime(1250, t + dur * 0.4);
  bp.frequency.linearRampToValueAtTime(650, t + dur);
  bp.Q.value = 1.4;
  const g = ctx.createGain();
  env(g, t, 0.08, 0.24, dur);
  src.connect(bp); bp.connect(g); g.connect(master);
  src.start(t);
}

export const sfx = {
  ui()     { sfxTone(660, 880, 0.08, 'triangle', 0.16); },
  select() { sfxTone(523, 523, 0.09, 'triangle', 0.2); sfxTone(784, 784, 0.15, 'triangle', 0.22, 0.08); },
  whoosh() { sfxNoise(0.12, 2400, 0.14, 0, 'bandpass', 1.5); },
  dash()   { sfxNoise(0.16, 1400, 0.22, 0, 'bandpass', 2); sfxTone(260, 110, 0.14, 'sine', 0.18); },
  punch()  { sfxNoise(0.12, 720, 0.48); sfxTone(155, 52, 0.14, 'sine', 0.52); },
  kick()   { sfxNoise(0.16, 520, 0.55); sfxTone(115, 40, 0.2, 'sine', 0.62); },
  finisher(){ sfxNoise(0.24, 460, 0.65); sfxTone(130, 36, 0.28, 'sawtooth', 0.25); sfxTone(95, 34, 0.28, 'sine', 0.7); },
  block()  { sfxTone(320, 210, 0.09, 'square', 0.13); sfxNoise(0.07, 3200, 0.18, 0, 'highpass'); },
  parry()  {
    sfxTone(880, 1320, 0.18, 'triangle', 0.28);
    sfxTone(1318, 1760, 0.24, 'sine', 0.22, 0.03);
    sfxNoise(0.08, 4500, 0.2, 0, 'highpass');
  },
  crit()   {
    sfxTone(240, 90, 0.2, 'sawtooth', 0.28);
    sfxTone(660, 990, 0.18, 'triangle', 0.24);
    sfxNoise(0.16, 1800, 0.35, 0, 'bandpass');
  },
  jump()   { sfxTone(290, 610, 0.15, 'sine', 0.14); },
  land()   { sfxNoise(0.07, 380, 0.14); sfxTone(95, 48, 0.08, 'sine', 0.18); },
  hurt()   { sfxTone(220, 125, 0.14, 'sawtooth', 0.16); },
  combo(n) {
    const pitch = Math.min(1.5, 1 + (n - 2) * 0.1);
    sfxTone(440 * pitch, 587 * pitch, 0.11, 'triangle', 0.16);
  },
  specialFor(id) {
    switch (id) {
      case 'soundiata':
        sfxTone(260, 1180, 0.42, 'sawtooth', 0.2);
        sfxNoise(0.45, 2200, 0.28, 0.04, 'bandpass', 2);
        sfxTone(110, 50, 0.45, 'sine', 0.55, 0.12);
        break;
      case 'fakoli':
        sfxTone(980, 420, 0.35, 'sawtooth', 0.18);
        sfxTone(1320, 680, 0.25, 'triangle', 0.2, 0.08);
        sfxNoise(0.32, 3200, 0.24, 0, 'bandpass');
        break;
      case 'nana-triban':
        [740, 880, 1046, 1175].forEach((f, i) => sfxTone(f, f * 1.15, 0.14, 'triangle', 0.18, i * 0.09));
        sfxNoise(0.4, 3800, 0.22, 0, 'highpass');
        break;
      case 'soumaoro':
        [196, 261.6, 329.6, 146.8].forEach((f, i) => sfxTone(f, f * 0.94, 0.45, 'triangle', 0.26, i * 0.08));
        sfxTone(75, 36, 0.6, 'sine', 0.62, 0.1);
        break;
      case 'sonni-ali':
        sfxNoise(0.65, 520, 0.42, 0, 'lowpass', 2.2);
        sfxTone(160, 68, 0.55, 'sine', 0.55, 0.05);
        break;
      case 'askia-mohammed':
        sfxTone(523, 1046, 0.28, 'triangle', 0.24);
        sfxTone(1046, 523, 0.36, 'sawtooth', 0.18, 0.12);
        sfxNoise(0.28, 2800, 0.28, 0.1, 'bandpass');
        break;
      case 'samory':
        sfxNoise(0.55, 950, 0.44, 0, 'bandpass', 1.2);
        sfxTone(120, 48, 0.5, 'sawtooth', 0.28);
        sfxTone(85, 42, 0.55, 'sine', 0.58, 0.06);
        break;
      case 'momo-traore':
        sfxTone(1400, 320, 0.24, 'sawtooth', 0.24);
        sfxNoise(0.28, 4200, 0.32, 0.02, 'highpass');
        sfxTone(150, 60, 0.3, 'sine', 0.5, 0.05);
        break;
      default:
        sfxTone(180, 920, 0.45, 'sawtooth', 0.2);
        sfxNoise(0.5, 1600, 0.28, 0.05, 'bandpass');
    }
    playCrowdCheer(0.85);
  },
  ko() {
    sfxTone(420, 55, 0.9, 'sawtooth', 0.3);
    sfxNoise(0.7, 420, 0.52, 0.05);
    sfxTone(68, 30, 1.05, 'sine', 0.72, 0.1);
    playCrowdCheer(1.3);
  },
  round() { [392, 523, 659].forEach((f, i) => sfxTone(f, f, 0.22, 'triangle', 0.26, i * 0.14)); },
  fight() { sfxTone(196, 196, 0.28, 'square', 0.18); sfxTone(392, 392, 0.42, 'square', 0.22, 0.14); },
};

// Motif 16 pas : 1 = dundun grave, 2 = claquement djembé aigu, 3 = roulade légère
const PATTERN = [1, 0, 2, 3, 1, 1, 0, 2, 1, 3, 2, 1, 0, 2, 3, 0];
const MELODY_IDX = [0, -1, 2, -1, 4, -1, 3, 1, 0, -1, 5, -1, 3, 2, 1, -1];

function scheduleStep() {
  if (!ctx || !audioSettings.music) return;
  const idx = beat % PATTERN.length;
  beat++;
  const v = PATTERN[idx];
  const dens = urgentMode ? Math.min(1, arenaTheme.drumDensity + 0.25) : arenaTheme.drumDensity;

  if (v === 1) {
    tone(118, 56, 0.22, 'sine', 0.42);
    noise(0.06, 500, 0.16);
  } else if (v === 2) {
    tone(350, 240, 0.1, 'triangle', 0.18);
    noise(0.05, 2600, 0.13, 0, 'bandpass');
  } else if (v === 3 && Math.random() < dens) {
    tone(240, 175, 0.08, 'triangle', 0.11);
  }

  const mIdx = MELODY_IDX[idx];
  if (mIdx >= 0 && arenaTheme.scale) {
    const note = arenaTheme.scale[mIdx % arenaTheme.scale.length];
    const octave = urgentMode && idx % 4 === 2 ? 2 : 1;
    balafon(note * octave, urgentMode ? 0.11 : 0.09, 0.28);
  }
}

function restartTimer() {
  if (musicTimer) { clearInterval(musicTimer); musicTimer = null; }
  if (!ctx || !audioSettings.music) return;
  const bpm = (arenaTheme.bpm || 116) * (urgentMode ? 1.18 : 1.0);
  const stepMs = Math.round((60000 / bpm) / 4); // doubles croches
  scheduleStep();
  musicTimer = setInterval(scheduleStep, stepMs);
}

export function setArenaMusic(theme) {
  if (!theme) return;
  arenaTheme = { ...arenaTheme, ...theme };
  if (musicTimer) restartTimer();
}

export function setMusicUrgency(urgent) {
  if (urgentMode === !!urgent) return;
  urgentMode = !!urgent;
  if (musicTimer) restartTimer();
}

export function startMusic() {
  if (!ctx || musicTimer || !audioSettings.music) return;
  restartTimer();
}

export function stopMusic() {
  urgentMode = false;
  if (musicTimer) { clearInterval(musicTimer); musicTimer = null; }
}
