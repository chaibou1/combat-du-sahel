// Flux du jeu : splash → menu → sélection (Combat rapide / Arcade 5 combats / 2J) → VS → combat.
import { CHARACTERS, ARENAS, loadCharacter, loadArena, loadLogo, loadPortraits, loadArenaThumbs } from './data.js';
import { Fight } from './engine.js';
import { initAudio, sfx, startMusic, stopMusic, setArenaMusic, setMusicUrgency, audioSettings } from './audio.js';
import {
  animateMenuTitle, KineticAnnouncer, KineticSpecialBanner,
  FloatingTextPool, KineticCombo, KineticTimer, setWaveText, animateCounter
} from './kinetic-text.js';

const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const settings = Object.assign(
  { sound: true, music: true, vibrate: true, eco: false, reduced: false, difficulty: 'normal', roundTime: 60 },
  JSON.parse(localStorage.getItem('cds-settings') || '{}')
);
const saveSettings = () => localStorage.setItem('cds-settings', JSON.stringify(settings));
audioSettings.sound = settings.sound;
audioSettings.music = settings.music;

let gameMode = 'quick'; // 'quick' | 'arcade' | '2p'
let selectedChar = null;
let chosenOpponent = null; // null = aléatoire
let selectedArena = ARENAS[0];
let fight = null;
let opponent = null;
let arcadeState = { step: 0, roster: [], arenas: [] };
let lastHp = { p1: 1, p2: 1 };
let ghostTimers = {};

const wins = JSON.parse(localStorage.getItem('cds-wins') || '{}');
const arcadeWins = Number(localStorage.getItem('cds-arcade') || '0');

// Instances typographie cinétique
const announcer = new KineticAnnouncer($('#announce'));
const specBanner = new KineticSpecialBanner($('#special-banner'), $('#special-img'), $('#special-name'), $('#special-move'));
const floatTexts = new FloatingTextPool($('#fx-text-layer'), 14);
const comboP1 = new KineticCombo($('#combo-p1'));
const comboP2 = new KineticCombo($('#combo-p2'));
const timerCtrl = new KineticTimer($('#hud-timer'), $('#timer-val'));

function show(id) {
  $$('.screen').forEach(s => s.classList.toggle('active', s.id === 'screen-' + id));
  $('#rotate-hint').classList.toggle('hidden', !(id === 'fight' && innerHeight > innerWidth));
}
function loading(on) { $('#loader').classList.toggle('hidden', !on); }
function vibrate(ms) { if (settings.vibrate && navigator.vibrate) navigator.vibrate(ms); }

let portraits = {};

function statBar(label, v) {
  return `<span>${label}<span class="statbar"><i style="width:${Math.round(v)}%"></i></span></span>`;
}
function detailHTML(c) {
  return `<strong>${c.full.toUpperCase()}</strong> · ${c.empire} · Spécial : <strong>${c.special}</strong><br>${c.desc}
    <div class="stats">${statBar('Vie', c.hp - 55)}${statBar('Vitesse', c.speed * 15)}${statBar('Puissance', c.power * 62)}
    <span>Victoires : ${wins[c.id] || 0}</span><span>Arcade : ${arcadeWins}</span></div>`;
}

async function buildCharGrid(gridEl, detailEl, onPick) {
  gridEl.innerHTML = '';
  for (const c of CHARACTERS) {
    const card = document.createElement('button');
    card.className = 'char-card';
    card.dataset.id = c.id;
    card.innerHTML = `<img alt="${c.full}"><span>${c.name}</span>`;
    gridEl.appendChild(card);
    card.querySelector('img').src = portraits[c.id] || '';
    card.addEventListener('click', () => {
      initAudio(); sfx.ui();
      gridEl.querySelectorAll('.char-card').forEach(x => x.classList.toggle('selected', x === card));
      detailEl.innerHTML = detailHTML(c);
      onPick(c);
    });
  }
}

function buildOpponentChips() {
  const wrap = $('#opp-chips');
  wrap.innerHTML = '';
  const randBtn = document.createElement('button');
  randBtn.className = 'opp-chip' + (!chosenOpponent ? ' on' : '');
  randBtn.textContent = '🎲 ALÉATOIRE';
  randBtn.addEventListener('click', () => {
    initAudio(); sfx.ui(); chosenOpponent = null;
    wrap.querySelectorAll('.opp-chip').forEach(b => b.classList.toggle('on', b === randBtn));
  });
  wrap.appendChild(randBtn);

  for (const c of CHARACTERS) {
    const b = document.createElement('button');
    b.className = 'opp-chip' + (chosenOpponent === c ? ' on' : '');
    b.innerHTML = `<img src="${portraits[c.id] || ''}" alt="">${c.name.split(' ')[0]}`;
    b.addEventListener('click', () => {
      initAudio(); sfx.ui(); chosenOpponent = c;
      wrap.querySelectorAll('.opp-chip').forEach(x => x.classList.toggle('on', x === b));
    });
    wrap.appendChild(b);
  }
}

function refreshSelectModeUI() {
  const badge = $('#select-mode-badge');
  const oppBar = $('#opponent-bar');
  const title = $('#select-title');
  if (gameMode === 'arcade') {
    badge.textContent = 'ARCADE · 5 COMBATS';
    title.textContent = 'TON GUERRIER ARCADE';
    oppBar.classList.add('hidden');
  } else if (gameMode === '2p') {
    badge.textContent = '2 JOUEURS LOCAL';
    title.textContent = 'CHOISIS J1 ET J2';
    oppBar.classList.remove('hidden');
    $('#opp-label').textContent = 'JOUEUR 2 :';
  } else {
    badge.textContent = 'COMBAT RAPIDE';
    title.textContent = 'CHOISIS TON COMBATTANT';
    oppBar.classList.remove('hidden');
    $('#opp-label').textContent = 'ADVERSAIRE :';
  }
  $('#select-arena-chip').textContent = '🏟️ ' + selectedArena.name;
}

async function buildArenaGrid() {
  const grid = $('#arena-grid');
  grid.innerHTML = '';
  const thumbs = await loadArenaThumbs();
  for (const a of ARENAS) {
    const card = document.createElement('button');
    card.className = 'arena-card' + (a === selectedArena ? ' selected' : '');
    card.innerHTML = `<img src="${thumbs[a.id]}" alt="${a.name}"><span>${a.name}<br><small>${a.sub}</small></span>`;
    grid.appendChild(card);
    card.addEventListener('click', () => {
      initAudio(); sfx.select(); selectedArena = a;
      grid.querySelectorAll('.arena-card').forEach(x => x.classList.toggle('selected', x === card));
      refreshSelectModeUI();
    });
  }
}

function setHp(side, frac) {
  const fill = $('#hp-' + side), ghost = $('#hp-ghost-' + side);
  fill.style.transform = `scaleX(${frac})`;
  fill.classList.toggle('low', frac < 0.28);
  if (Math.abs(frac - lastHp[side]) > 0.001) {
    const prev = lastHp[side];
    lastHp[side] = frac;
    clearTimeout(ghostTimers[side]);
    if (frac >= prev) {
      ghost.style.transition = 'none';
      ghost.style.transform = `scaleX(${frac})`;
    } else {
      ghostTimers[side] = setTimeout(() => {
        ghost.style.transition = 'transform .65s ease-out';
        ghost.style.transform = `scaleX(${frac})`;
      }, 420);
    }
  }
}

function updateHud(h) {
  setHp('p1', h.hp1);
  setHp('p2', h.hp2);
  $('#energy-p1').style.width = h.meter1 + '%';
  $('#energy-p2').style.width = h.meter2 + '%';
  const p1Ready = h.meter1 >= 100;
  document.querySelector('.energy-left').classList.toggle('ready', p1Ready);
  $('#tc-special')?.classList.toggle('ready', p1Ready);
  setWaveText($('#energy-label-p1'), p1Ready ? 'SPÉCIAL PRÊT !' : '');
  timerCtrl.update(h.timer);
  setMusicUrgency(h.timer <= 15 || h.hp1 < 0.28 || h.hp2 < 0.28);
  comboP1.update(h.combo1 || 0, h.combo1Frac || 0);
  comboP2.update(h.combo2 || 0, h.combo2Frac || 0);

  for (const [id, n] of [['#pips-p1', h.wins1], ['#pips-p2', h.wins2]]) {
    [...$(id).children].forEach((pip, i) => pip.classList.toggle('won', i < n));
  }
}

function initArcadeRun() {
  const pool = CHARACTERS.filter(c => c !== selectedChar).sort(() => Math.random() - 0.5);
  arcadeState = {
    step: 0,
    roster: pool.slice(0, 5),
    arenas: [...ARENAS].sort(() => Math.random() - 0.5).slice(0, 5),
  };
}

async function startMatch(isArcadeNext = false) {
  loading(true);
  if (gameMode === 'arcade') {
    if (!isArcadeNext) initArcadeRun();
    opponent = arcadeState.roster[arcadeState.step];
    selectedArena = arcadeState.arenas[arcadeState.step];
  } else {
    opponent = chosenOpponent || CHARACTERS.filter(c => c !== selectedChar)[
      Math.floor(Math.random() * (CHARACTERS.length - 1))
    ];
  }

  const isBoss = gameMode === 'arcade' && arcadeState.step === 4;
  const [a1, a2, arena] = await Promise.all([
    loadCharacter(selectedChar.id),
    loadCharacter(opponent.id),
    loadArena(selectedArena.id),
  ]);

  // Écran VS cinétique
  $('#vs-img-p1').src = a1.idle;
  $('#vs-img-p2').src = a2.idle;
  $('#vs-name-p1').textContent = selectedChar.name;
  $('#vs-name-p2').textContent = opponent.name;
  $('#vs-empire-p1').textContent = selectedChar.empire;
  $('#vs-empire-p2').textContent = opponent.empire;
  $('#vs-spec-p1').textContent = selectedChar.special;
  $('#vs-spec-p2').textContent = opponent.special;
  $('#vs-tag-p1').textContent = 'J1';
  $('#vs-tag-p2').textContent = gameMode === '2p' ? 'J2' : isBoss ? 'BOSS' : 'CPU';
  $('#vs-arena').textContent = 'ARÈNE : ' + selectedArena.name;

  const arcTag = $('#vs-arcade-tag');
  if (gameMode === 'arcade') {
    arcTag.classList.remove('hidden');
    arcTag.textContent = isBoss ? 'COMBAT 5/5 · BOSS FINAL !' : `ARCADE · COMBAT ${arcadeState.step + 1}/5`;
  } else {
    arcTag.classList.add('hidden');
  }

  loading(false);
  show('vs');
  sfx.select();
  vibrate(40);
  await new Promise(r => setTimeout(r, 2000));

  $('#hud-name-p1').textContent = selectedChar.name;
  $('#hud-name-p2').textContent = opponent.name + (isBoss ? ' ★' : '');
  $('#hud-portrait-p1').src = portraits[selectedChar.id];
  $('#hud-portrait-p2').src = portraits[opponent.id];
  $('#pause-overlay').classList.add('hidden');
  $('#end-overlay').classList.add('hidden');
  floatTexts.clear();
  comboP1.reset();
  comboP2.reset();
  lastHp = { p1: 1, p2: 1 };
  setHp('p1', 1);
  setHp('p2', 1);
  show('fight');

  if (fight) fight.destroy();
  setArenaMusic(selectedArena.theme);
  fight = new Fight($('#gl'), {
    p1: selectedChar,
    p2: opponent,
    arenaAssets: arena,
    arenaMeta: selectedArena,
    charAssets: { p1: a1, p2: a2 },
    difficulty: settings.difficulty,
    eco: settings.eco,
    reducedMotion: settings.reduced,
    roundTime: settings.roundTime,
    mode: gameMode,
    isBoss,
    callbacks: {
      onHud: updateHud,
      onAnnounce: (txt, style) => announcer.show(txt, style),
      onFloatText: (x, y, txt, kind) => floatTexts.spawn(x, y, txt, kind),
      onTick: dt => floatTexts.step(dt),
      onSpecial(def) {
        specBanner.show(def, (def === selectedChar ? a1 : a2).special);
        const sl = $('#speedlines');
        sl.classList.remove('show'); void sl.offsetWidth; sl.classList.add('show');
      },
      onEvent(name, arg) {
        if (name === 'special') {
          sfx.specialFor(arg);
          vibrate([40, 35, 90]);
          return;
        }
        if (name === 'combo') { sfx.combo(arg); return; }
        if (sfx[name]) sfx[name]();
        if (['punch', 'kick', 'finisher', 'crit'].includes(name)) vibrate(28);
        if (name === 'parry') vibrate([20, 30, 40]);
        if (name === 'ko') {
          vibrate(220);
          const sl = $('#speedlines');
          sl.classList.remove('show'); void sl.offsetWidth; sl.classList.add('show');
        }
      },
      onEnd(winnerDef, playerWon, stats) {
        setMusicUrgency(false);
        if (playerWon && gameMode !== '2p') {
          wins[selectedChar.id] = (wins[selectedChar.id] || 0) + 1;
          localStorage.setItem('cds-wins', JSON.stringify(wins));
        }

        const nextBtn = $('#btn-next-arcade');
        const rematchBtn = $('#btn-rematch');
        let endTitle = playerWon ? 'VICTOIRE !' : 'DÉFAITE';
        let endSub = '';

        if (gameMode === '2p') {
          endTitle = playerWon ? 'VICTOIRE J1 !' : 'VICTOIRE J2 !';
          endSub = `${winnerDef.full} l'emporte à ${selectedArena.name}.`;
          nextBtn.classList.add('hidden');
          rematchBtn.classList.remove('hidden');
        } else if (gameMode === 'arcade') {
          if (playerWon && arcadeState.step < 4) {
            endTitle = `COMBAT ${arcadeState.step + 1}/5 GAGNÉ !`;
            endSub = `Prochain adversaire : ${arcadeState.roster[arcadeState.step + 1].full}`;
            nextBtn.classList.remove('hidden');
            rematchBtn.classList.add('hidden');
          } else if (playerWon && arcadeState.step === 4) {
            const total = Number(localStorage.getItem('cds-arcade') || '0') + 1;
            localStorage.setItem('cds-arcade', String(total));
            endTitle = 'CHAMPION DU SAHEL !';
            endSub = `${selectedChar.full} a conquis le tournoi Arcade en 5 combats !`;
            nextBtn.classList.add('hidden');
            rematchBtn.classList.remove('hidden');
          } else {
            endTitle = 'ÉLIMINÉ EN ARCADE';
            endSub = `${opponent.full} t'a arrêté au combat ${arcadeState.step + 1}/5.`;
            nextBtn.classList.add('hidden');
            rematchBtn.classList.remove('hidden');
          }
        } else {
          nextBtn.classList.add('hidden');
          rematchBtn.classList.remove('hidden');
          endSub = playerWon
            ? `${selectedChar.full} triomphe à ${selectedArena.name}. Victoires : ${wins[selectedChar.id]}`
            : `${opponent.full} remporte le combat à ${selectedArena.name}.`;
        }

        $('#end-img').src = (playerWon ? a1 : a2).special;
        $('#end-title').textContent = endTitle;
        $('#end-sub').textContent = endSub;
        $('#end-stats').innerHTML =
          `<span>Combo max<strong id="st-combo">0</strong></span>` +
          `<span>Parades<strong id="st-parry">0</strong></span>` +
          `<span>Spéciaux<strong id="st-spec">0</strong></span>`;

        setTimeout(() => {
          $('#end-overlay').classList.remove('hidden');
          animateCounter($('#st-combo'), stats?.maxCombo || 0);
          animateCounter($('#st-parry'), stats?.parries || 0);
          animateCounter($('#st-spec'), stats?.specials || 0);
        }, 850);
      },
    },
  });
  fight.pushHud();
  startMusic();
}

function quitFight() {
  if (fight) { fight.destroy(); fight = null; }
  floatTexts.clear();
  stopMusic();
  show('menu');
}

// Navigation & modes
$$('[data-go]').forEach(b => b.addEventListener('click', () => {
  initAudio(); sfx.ui(); show(b.dataset.go);
}));
$$('[data-mode]').forEach(b => b.addEventListener('click', () => {
  initAudio(); sfx.ui();
  gameMode = b.dataset.mode;
  refreshSelectModeUI();
  show('select');
}));
$('#screen-splash').addEventListener('click', () => {
  initAudio(); sfx.select(); show('menu'); startMusic();
});
$('#btn-fight').addEventListener('click', () => { initAudio(); startMatch(false); });
$('#btn-next-arcade').addEventListener('click', () => {
  initAudio();
  arcadeState.step++;
  startMatch(true);
});
$('#btn-pause').addEventListener('click', () => {
  if (!fight) return;
  fight.setPaused(true);
  $('#pause-overlay').classList.remove('hidden');
});
$('#btn-resume').addEventListener('click', () => {
  $('#pause-overlay').classList.add('hidden');
  fight?.setPaused(false);
});
$('#btn-quit').addEventListener('click', quitFight);
$('#btn-rematch').addEventListener('click', () => startMatch(false));
$('#btn-change').addEventListener('click', () => { quitFight(); show('select'); });
$('#btn-home').addEventListener('click', quitFight);

// Paramètres
function bindSettings() {
  const map = [['#set-sound', 'sound'], ['#set-music', 'music'], ['#set-vibrate', 'vibrate'], ['#set-eco', 'eco'], ['#set-reduced', 'reduced']];
  for (const [sel, key] of map) {
    const el = $(sel);
    el.checked = settings[key];
    el.addEventListener('change', () => {
      settings[key] = el.checked; saveSettings();
      audioSettings.sound = settings.sound;
      audioSettings.music = settings.music;
      if (key === 'music') settings.music ? startMusic() : stopMusic();
    });
  }
  for (const [sel, key, num] of [['#set-difficulty', 'difficulty', false], ['#set-time', 'roundTime', true]]) {
    const seg = $(sel);
    seg.querySelectorAll('button').forEach(b => {
      b.classList.toggle('on', String(settings[key]) === b.dataset.v);
      b.addEventListener('click', () => {
        settings[key] = num ? Number(b.dataset.v) : b.dataset.v; saveSettings();
        seg.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
        initAudio(); sfx.ui();
      });
    });
  }
}

// Contrôles tactiles multi-touch robustes + double-tap esquive + glisser POING → PIED
const activePointers = new Map();
let lastTapDir = { left: 0, right: 0 };

function bindTouchBtn(btn, key) {
  btn.addEventListener('pointerdown', e => {
    e.preventDefault();
    initAudio();
    try { btn.setPointerCapture(e.pointerId); } catch {}
    activePointers.set(e.pointerId, key);
    btn.classList.add('pressed');
    if (!fight) return;

    if (key === 'left' || key === 'right') {
      const now = performance.now();
      if (now - lastTapDir[key] < 240) {
        fight.setHeld(key, true);
        fight.press('dash');
      }
      lastTapDir[key] = now;
      fight.setHeld(key, true);
    } else if (key === 'block') {
      fight.setHeld('block', true);
    } else {
      fight.press(key);
    }
  });

  // Glisser du pouce de POING vers PIED pour enchaîner le combo
  btn.addEventListener('pointermove', e => {
    if (!fight || !activePointers.has(e.pointerId)) return;
    const prevKey = activePointers.get(e.pointerId);
    if (prevKey !== 'punch' && prevKey !== 'kick') return;
    const under = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('.tc');
    const underKey = under?.dataset?.key;
    if (underKey && underKey !== prevKey && (underKey === 'punch' || underKey === 'kick')) {
      activePointers.set(e.pointerId, underKey);
      btn.classList.remove('pressed');
      under.classList.add('pressed');
      fight.press(underKey);
    }
  });

  const release = e => {
    e.preventDefault();
    const k = activePointers.get(e.pointerId) || key;
    activePointers.delete(e.pointerId);
    $$('.tc').forEach(b => { if (b.dataset.key === k) b.classList.remove('pressed'); });
    if (fight && ['left', 'right', 'block'].includes(k)) fight.setHeld(k, false);
  };
  btn.addEventListener('pointerup', release);
  btn.addEventListener('pointercancel', release);
  btn.addEventListener('contextmenu', e => e.preventDefault());
}
$$('.tc').forEach(btn => bindTouchBtn(btn, btn.dataset.key));

// Clavier (Solo + 2 Joueurs local compatible AZERTY & QWERTY)
const KEYMAP_SOLO = {
  ArrowLeft: [1, 'left'], ArrowRight: [1, 'right'], ArrowDown: [1, 'block'],
  ArrowUp: [1, 'jump'], Space: [1, 'jump'],
  KeyA: [1, 'punch'], KeyS: [1, 'kick'], KeyD: [1, 'special'],
  ShiftLeft: [1, 'dash'], ShiftRight: [1, 'dash'],
};
const KEYMAP_2P = {
  KeyQ: [1, 'left'], KeyA: [1, 'left'], KeyD: [1, 'right'],
  KeyZ: [1, 'jump'], KeyW: [1, 'jump'], KeyS: [1, 'block'],
  KeyF: [1, 'punch'], KeyG: [1, 'kick'], KeyH: [1, 'special'], KeyE: [1, 'dash'],
  ArrowLeft: [2, 'left'], ArrowRight: [2, 'right'], ArrowUp: [2, 'jump'], ArrowDown: [2, 'block'],
  KeyJ: [2, 'punch'], KeyK: [2, 'kick'], KeyL: [2, 'special'], KeyM: [2, 'dash'],
};

addEventListener('keydown', e => {
  if (e.code === 'Escape' && fight) {
    const paused = $('#pause-overlay').classList.contains('hidden');
    fight.setPaused(paused);
    $('#pause-overlay').classList.toggle('hidden', !paused);
    return;
  }
  const map = gameMode === '2p' ? KEYMAP_2P : KEYMAP_SOLO;
  const bind = map[e.code];
  if (!bind || !fight || e.repeat) return;
  e.preventDefault(); initAudio();
  const [pl, act] = bind;
  if (['left', 'right', 'block'].includes(act)) fight.setHeld(act, true, pl);
  else fight.press(act, pl);
});
addEventListener('keyup', e => {
  const map = gameMode === '2p' ? KEYMAP_2P : KEYMAP_SOLO;
  const bind = map[e.code];
  if (!bind || !fight) return;
  const [pl, act] = bind;
  if (['left', 'right', 'block'].includes(act)) fight.setHeld(act, false, pl);
});

// Manette (polling léger)
let padPrev = [];
setInterval(() => {
  if (!fight || fight.paused) return;
  const pad = navigator.getGamepads?.()[0];
  if (!pad) return;
  const axis = pad.axes[0] || 0;
  fight.setHeld('left', axis < -0.4 || !!pad.buttons[14]?.pressed);
  fight.setHeld('right', axis > 0.4 || !!pad.buttons[15]?.pressed);
  fight.setHeld('block', !!pad.buttons[6]?.pressed || !!pad.buttons[13]?.pressed);
  const map = [[0, 'jump'], [2, 'punch'], [1, 'kick'], [3, 'special'], [5, 'dash']];
  for (const [i, action] of map) {
    const now = !!pad.buttons[i]?.pressed;
    if (now && !padPrev[i]) fight.press(action);
    padPrev[i] = now;
  }
}, 50);

addEventListener('resize', () => {
  fight?.resize();
  $('#rotate-hint').classList.toggle('hidden',
    !($('#screen-fight').classList.contains('active') && innerHeight > innerWidth));
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden && fight && !fight.paused) {
    fight.setPaused(true);
    $('#pause-overlay').classList.remove('hidden');
  }
});

// Démarrage
(async () => {
  bindSettings();
  animateMenuTitle($('#menu-title'));
  portraits = await loadPortraits();
  const logo = await loadLogo();
  $('#splash-logo').src = logo;
  const arena = await loadArena('kirina');
  document.querySelector('.menu-bg').style.backgroundImage = `url(${arena.bg})`;
  await buildCharGrid($('#select-grid'), $('#select-detail'), c => {
    selectedChar = c;
    $('#btn-fight').disabled = false;
  });
  await buildCharGrid($('#gallery-grid'), $('#gallery-detail'), () => {});
  buildOpponentChips();
  await buildArenaGrid();
  refreshSelectModeUI();
  document.querySelector('#select-grid .char-card')?.click();
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
})();
