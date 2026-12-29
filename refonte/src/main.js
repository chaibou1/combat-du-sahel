import { Simulation } from './core/Simulation.js';
import { GameLoop } from './core/GameLoop.js';
import { InputManager } from './input/InputManager.js';
import { CombatBrain } from './ai/CombatBrain.js';
import { ThreeScene } from './render/ThreeScene.js';
import { AudioEngine } from './audio/AudioEngine.js';
import { CHARACTERS } from './data/characters.js';

const debug = new URLSearchParams(location.search).has('debug');
const sim = new Simulation();
const brain = new CombatBrain({ seed: 20261229 });
const input = new InputManager(() => sim.tickCount);
input.attachKeyboard();
document.querySelectorAll('[data-action]').forEach(el => input.bindButton(el, el.dataset.action));

const scene = new ThreeScene(document.getElementById('game'), { debug });
const audio = new AudioEngine();
const $ = id => document.getElementById(id);
const banner = $('banner');

function showBanner(text, ms = 1100){ banner.textContent = text; banner.classList.add('show'); clearTimeout(showBanner.t); showBanner.t = setTimeout(() => banner.classList.remove('show'), ms); }
sim.bus.on('hit', ev => { audio.hit(ev.counter); scene.vfx.burst(ev.x, ev.y, ev.counter ? 34 : 22); scene.rig.addShake(ev.ko ? 0.3 : 0.12); });
sim.bus.on('block', ev => { audio.block(); scene.vfx.burst(ev.x, ev.y, 10, 0x9ad1ff); });
sim.bus.on('whiff', () => audio.whiff());
sim.bus.on('special', () => audio.special());
sim.bus.on('fight', () => { audio.bell(); showBanner('COMBAT !', 700); });
sim.bus.on('roundStart', ({ round }) => showBanner(`MANCHE ${round}`, 900));
sim.bus.on('ko', () => { audio.ko(); showBanner('K.O. !', 1600); });
sim.bus.on('timeout', () => showBanner('TEMPS ÉCOULÉ', 1400));
sim.bus.on('matchEnd', ({ winner }) => {
  $('victory-name').textContent = sim.fighters[winner].def.name.toUpperCase() + ' GAGNE';
  $('victory').classList.add('show');
});
$('rematch').addEventListener('click', () => { $('victory').classList.remove('show'); sim.rematch(); showBanner('MANCHE 1', 900); });

function updateHud(){
  const [a, b] = sim.fighters;
  $('hp1').style.width = a.hp + '%'; $('hp2').style.width = b.hp + '%';
  $('meter1').style.width = a.meter + '%'; $('meter2').style.width = b.meter + '%';
  $('timer').textContent = sim.match.timerSeconds;
  $('wins1').textContent = '●'.repeat(sim.match.wins[0]) + '○'.repeat(Math.max(0, 2 - sim.match.wins[0]));
  $('wins2').textContent = '●'.repeat(sim.match.wins[1]) + '○'.repeat(Math.max(0, 2 - sim.match.wins[1]));
  if (debug) $('debug').textContent = `tick ${sim.tickCount} · ${sim.match.phase} · J1 ${a.fsm.state} x=${a.x.toFixed(2)} · IA ${b.fsm.state} x=${b.x.toFixed(2)}`;
}

let started = false;
const loop = new GameLoop({
  tick: () => {
    const p1 = input.sample(sim.tickCount);
    const p2 = sim.match.phase === 'fight' ? brain.decide(sim.fighters[1], sim.fighters[0]) : { left:false,right:false,up:false,down:false,block:false,punch:false,kick:false,special:false };
    sim.tick([p1, p2]);
  },
  render: alpha => { scene.render(sim, alpha, 1 / 60, performance.now() / 1000); updateHud(); },
});

window.addEventListener('resize', () => scene.resize());
$('start').addEventListener('click', async () => {
  audio.unlock();
  $('start').disabled = true; $('start').textContent = 'CHARGEMENT…';
  if (!started){
    await scene.loadFighters([CHARACTERS.soundiata, CHARACTERS.soumaoro]);
    started = true;
  }
  titleRaf = false;
  $('title').classList.add('hidden');
  showBanner('MANCHE 1', 900);
  loop.start();
});
// Précharge les GLB en arrière-plan dès l'ouverture (chargement à la demande, audit §6)
scene.loadFighters([CHARACTERS.soundiata, CHARACTERS.soumaoro]).then(() => { started = true; $('start').disabled = false; $('start').textContent = 'JOUER'; if (new URLSearchParams(location.search).has('autostart')) $('start').click(); }).catch(err => { $('start').textContent = 'ERREUR DE CHARGEMENT'; console.error(err); });
let titleRaf = true;
(function titleLoop(){ if (!titleRaf) return; scene.render(sim, 0, 1 / 60, performance.now() / 1000); updateHud(); requestAnimationFrame(titleLoop); })();
