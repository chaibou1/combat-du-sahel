import { EventBus } from './EventBus.js';
import { MatchState, MatchPhase } from './MatchState.js';
import { Fighter } from '../combat/Fighter.js';
import { MoveDatabase } from '../combat/MoveDatabase.js';
import { HitboxSystem } from '../combat/HitboxSystem.js';
import { CombatPhysics } from '../physics/CombatPhysics.js';
import { CHARACTERS } from '../data/characters.js';
import { ARENAS } from '../data/arenas.js';

// Cœur de combat indépendant du rendu (audit §3). tick(inputs) avance d'1/60 s, déterministe.
export class Simulation {
  constructor({ p1 = 'soundiata', p2 = 'soumaoro', arena = 'kirina', match = {} } = {}){
    this.bus = new EventBus();
    this.match = new MatchState(match);
    this.physics = new CombatPhysics({ bounds: ARENAS[arena].bounds });
    this.fighters = [new Fighter(CHARACTERS[p1], -2.4, 1), new Fighter(CHARACTERS[p2], 2.4, -1)];
    this.tickCount = 0; this.hitstop = 0;
  }
  resetRound(){
    this.hitstop = 0;
    this.fighters[0].reset(-2.4, 1); this.fighters[1].reset(2.4, -1);
  }
  rematch(){ this.match.resetMatch(); this.resetRound(); this.bus.emit('rematch', {}); }
  tick(inputs){
    this.tickCount++;
    const phase = this.match.phase;
    if (phase !== MatchPhase.FIGHT){
      const ev = this.match.tickPhase();
      for (const f of this.fighters){ f.prevX = f.x; f.prevY = f.y; f.fsm.tick(); }
      if (ev === 'nextRound'){ this.resetRound(); this.bus.emit('roundStart', { round: this.match.round }); }
      if (ev === 'fight') this.bus.emit('fight', { round: this.match.round });
      if (ev === 'matchEnd') this.bus.emit('matchEnd', { winner: this.match.matchWinner });
      return;
    }
    if (this.hitstop > 0){ this.hitstop--; return; } // gel d'impact, paramétrable (audit §5.3)
    const [a, b] = this.fighters;
    for (const f of this.fighters){ f.prevX = f.x; f.prevY = f.y; }
    // Orientation face à l'adversaire quand actionnable au sol
    for (const [f, o] of [[a, b], [b, a]]) if (f.fsm.actionable && f.grounded) f.facing = o.x >= f.x ? 1 : -1;
    this.applyInput(a, inputs[0]); this.applyInput(b, inputs[1]);
    for (const f of this.fighters) f.fsm.tick();
    this.physics.step(a); this.physics.step(b); this.physics.separate(a, b);
    // Résolution des coups (les deux sens, puis événements)
    const events = [HitboxSystem.resolve(a, b, inputs[1], this.tickCount), HitboxSystem.resolve(b, a, inputs[0], this.tickCount)].filter(Boolean);
    for (const ev of events){
      this.bus.emit(ev.type, ev);
      if (ev.type === 'hit'){ this.hitstop = ev.ko ? 10 : 4; }
    }
    // Fin d'attaque / stun
    for (const f of this.fighters){
      if (f.fsm.state === 'attack' && MoveDatabase.phaseAt(f.currentMove, f.fsm.tickInState) === 'done'){
        if (f.attackInstance && f.attackInstance.hitTargets.size === 0) this.bus.emit('whiff', { fighter: f.id, move: f.currentMove.id });
        f.currentMove = null; f.fsm.force(f.grounded ? 'idle' : 'jump');
      }
      if ((f.fsm.state === 'hitstun' || f.fsm.state === 'blockstun') && f.fsm.tickInState >= f.stunTicks) f.fsm.force('idle');
      if (f.fsm.state === 'jump' && f.grounded && f.vy === 0) f.fsm.force('idle');
    }
    // KO / timer
    const koA = a.hp <= 0, koB = b.hp <= 0;
    if (koA || koB){
      const winner = koA && koB ? null : (koB ? 0 : 1);
      if (winner !== null && this.fighters[winner].fsm.state !== 'ko') this.fighters[winner].fsm.force('win');
      if (this.match.endRound(winner, 'ko')) this.bus.emit('ko', { winner, round: this.match.round });
      return;
    }
    if (this.match.tickTimer() <= 0){
      const winner = a.hp === b.hp ? null : (a.hp > b.hp ? 0 : 1);
      if (this.match.endRound(winner, 'timeout')) this.bus.emit('timeout', { winner, round: this.match.round });
    }
  }
  applyInput(f, input){
    if (f.fsm.state === 'attack' || f.fsm.state === 'hitstun' || f.fsm.state === 'blockstun' || f.fsm.state === 'ko' || f.fsm.state === 'win') return;
    if (!f.grounded){ if (input.punch) f.startAttack(MoveDatabase.get('punch')); return; }
    if (input.special && f.meter >= 100){ f.startAttack(MoveDatabase.get('special')); this.bus.emit('special', { fighter: f.id }); return; }
    if (input.punch){ f.startAttack(MoveDatabase.get('punch')); return; }
    if (input.kick){ f.startAttack(MoveDatabase.get('kick')); return; }
    if (input.up){ f.vy = this.physics.jumpVelocity; f.y = 0.01; f.fsm.force('jump'); return; }
    if (input.down){ f.fsm.set('crouch'); return; }
    const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    if (dir !== 0){
      const holdingBack = dir !== f.facing;
      f.x += dir * f.def.walkSpeed * (holdingBack ? 0.8 : 1);
      f.fsm.set(holdingBack && input.block ? 'block' : 'walk');
    } else f.fsm.set(input.block ? 'block' : 'idle');
  }
  snapshot(){
    return { tick: this.tickCount, phase: this.match.phase, timer: this.match.timerSeconds, wins: [...this.match.wins],
      fighters: this.fighters.map(f => ({ id: f.id, x: +f.x.toFixed(4), y: +f.y.toFixed(4), hp: f.hp, meter: f.meter, state: f.fsm.state })) };
  }
}
