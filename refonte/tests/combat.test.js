import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Simulation } from '../src/core/Simulation.js';
import { MatchPhase } from '../src/core/MatchState.js';
import { MoveDatabase } from '../src/combat/MoveDatabase.js';
import { GameLoop } from '../src/core/GameLoop.js';
import { InputBuffer, emptyInput } from '../src/input/InputBuffer.js';
import { CombatBrain } from '../src/ai/CombatBrain.js';

const inp = patch => ({ ...emptyInput(), ...patch });
// Sim en phase FIGHT, combattants proches
function fightSim(opts = {}){
  const sim = new Simulation({ match: { introTicks: 1, roundEndTicks: 5, ...opts } });
  sim.tick([inp(), inp()]); // intro -> fight
  assert.equal(sim.match.phase, MatchPhase.FIGHT);
  sim.fighters[0].x = -0.6; sim.fighters[1].x = 0.6;
  return sim;
}
test('frames : un poing startup 10 ne touche pas avant le tick 10, touche au tick 10', () => {
  const sim = fightSim();
  sim.tick([inp({ punch: true }), inp()]); // déclenchement (tick 1 du coup)
  for (let i = 0; i < 8; i++){ sim.tick([inp(), inp()]); assert.equal(sim.fighters[1].hp, 100, `pas de touche au tick ${i + 2}`); }
  sim.tick([inp(), inp()]); // tick 10 du coup : première frame active
  assert.equal(sim.fighters[1].hp, 92);
});
test('hit unique par instance : les frames actives suivantes ne retouchent pas', () => {
  const sim = fightSim(); let hits = 0; sim.bus.on('hit', () => hits++);
  sim.tick([inp({ punch: true }), inp()]);
  for (let i = 0; i < 40; i++) sim.tick([inp(), inp()]);
  assert.equal(hits, 1); assert.equal(sim.fighters[1].hp, 92);
});
test('garde : dégâts chip, blockstun, pas de hitstun', () => {
  const sim = fightSim(); let blocked = null; sim.bus.on('block', e => blocked = e);
  sim.tick([inp({ punch: true }), inp({ right: true, block: true })]);
  for (let i = 0; i < 12; i++) sim.tick([inp(), inp({ right: true, block: true })]);
  assert.ok(blocked); assert.equal(sim.fighters[1].hp, 99);
  assert.equal(sim.fighters[1].fsm.state, 'blockstun');
});
test('counter-hit : frapper pendant le startup adverse majore les dégâts', () => {
  const sim = fightSim(); let ev = null; sim.bus.on('hit', e => ev = e);
  sim.tick([inp(), inp({ kick: true })]);            // Soumaoro démarre un pied (startup 14)
  sim.tick([inp({ punch: true }), inp()]);           // Soundiata poing (startup 10) touche pendant ce startup
  for (let i = 0; i < 12; i++) sim.tick([inp(), inp()]);
  assert.ok(ev?.counter); assert.equal(sim.fighters[1].hp, 90); // 8 * 1.25 = 10
});
test('KO, manche gagnée, manche suivante, victoire au meilleur des 3', () => {
  const sim = fightSim(); sim.fighters[1].hp = 5;
  sim.tick([inp({ punch: true }), inp()]);
  for (let i = 0; i < 40 && sim.match.phase === MatchPhase.FIGHT; i++) sim.tick([inp(), inp()]);
  assert.equal(sim.match.phase, MatchPhase.ROUND_END);
  assert.deepEqual(sim.match.wins, [1, 0]);
  for (let i = 0; i < 6; i++) sim.tick([inp(), inp()]); // roundEnd -> intro manche 2
  assert.equal(sim.match.round, 2); assert.equal(sim.fighters[1].hp, 100);
  sim.tick([inp(), inp()]); // intro -> fight
  sim.fighters[0].x = -0.6; sim.fighters[1].x = 0.6; sim.fighters[1].hp = 5;
  sim.tick([inp({ punch: true }), inp()]);
  for (let i = 0; i < 40 && sim.match.phase === MatchPhase.FIGHT; i++) sim.tick([inp(), inp()]);
  assert.equal(sim.match.matchWinner, 0);
  for (let i = 0; i < 6; i++) sim.tick([inp(), inp()]);
  assert.equal(sim.match.phase, MatchPhase.MATCH_END);
});
test('timer : à 0, le plus de vie gagne la manche', () => {
  const sim = fightSim({ roundTicks: 30 }); sim.fighters[1].hp = 40;
  for (let i = 0; i < 32; i++) sim.tick([inp(), inp()]);
  assert.equal(sim.match.phase, MatchPhase.ROUND_END);
  assert.deepEqual(sim.match.wins, [1, 0]); assert.equal(sim.match.endReason, 'timeout');
});
test('spécial : exige jauge pleine, consomme 100, gros dégâts', () => {
  const sim = fightSim();
  sim.tick([inp({ special: true }), inp()]); assert.notEqual(sim.fighters[0].fsm.state, 'attack');
  sim.fighters[0].meter = 100;
  sim.tick([inp({ special: true }), inp()]); assert.equal(sim.fighters[0].meter, 0);
  for (let i = 0; i < 22; i++) sim.tick([inp(), inp()]);
  assert.equal(sim.fighters[1].hp, 80);
});
test('déterminisme : mêmes entrées horodatées = même résultat (avec IA seedée)', () => {
  const run = () => {
    const sim = new Simulation({ match: { introTicks: 1 } });
    const brain = new CombatBrain({ seed: 42 });
    for (let t = 0; t < 1800; t++){
      const p1 = inp({ right: t % 120 < 60, punch: t % 90 === 0, kick: t % 150 === 0 });
      const p2 = sim.match.phase === 'fight' ? brain.decide(sim.fighters[1], sim.fighters[0]) : inp();
      sim.tick([p1, p2]);
    }
    return JSON.stringify(sim.snapshot());
  };
  assert.equal(run(), run());
});
test('GameLoop : même nombre de ticks à 30, 60 et 120 FPS de rendu', () => {
  for (const fps of [30, 60, 120]){
    let ticks = 0; const loop = new GameLoop({ tick: () => ticks++, render: () => {} });
    loop.frame(0);
    for (let i = 1; i <= fps * 2; i++) loop.frame(i * 1000 / fps); // 2 secondes
    assert.ok(Math.abs(ticks - 120) <= 1, `${fps} FPS -> ${ticks} ticks`);
  }
});
test('InputBuffer : fenêtre de validité en ticks', () => {
  const buf = new InputBuffer(8);
  buf.press('punch', 100);
  assert.equal(buf.consume('punch', 108), true);
  buf.press('kick', 100);
  assert.equal(buf.consume('kick', 109), false);
});
test('MoveDatabase : phases startup/active/recovery/done', () => {
  const punch = MoveDatabase.get('punch');
  assert.equal(MoveDatabase.phaseAt(punch, 9), 'startup');
  assert.equal(MoveDatabase.phaseAt(punch, 10), 'active');
  assert.equal(MoveDatabase.phaseAt(punch, 13), 'recovery');
  assert.equal(MoveDatabase.phaseAt(punch, 31), 'done');
});
