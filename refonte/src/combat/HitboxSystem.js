import { MoveDatabase } from './MoveDatabase.js';
import { GuardSystem } from './GuardSystem.js';
// Hitbox active pendant les activeFrames ; une instance d'attaque ne touche qu'une fois par cible (audit §3/§8).
export class HitboxSystem {
  static hitboxOf(attacker){
    const move = attacker.currentMove; if (!move) return null;
    if (MoveDatabase.phaseAt(move, attacker.fsm.tickInState) !== 'active') return null;
    const x0 = attacker.x, x1 = attacker.x + attacker.facing * move.range;
    return { minX: Math.min(x0, x1), maxX: Math.max(x0, x1), minY: attacker.y + 0.4, maxY: attacker.y + 1.9, move };
  }
  static hurtboxOf(f){ return { minX: f.x - 0.35, maxX: f.x + 0.35, minY: f.y, maxY: f.y + 1.9 }; }
  static overlaps(a, b){ return a.minX <= b.maxX && a.maxX >= b.minX && a.minY <= b.maxY && a.maxY >= b.minY; }
  // Résout l'attaque de `attacker` contre `defender`. Retourne l'événement ou null.
  static resolve(attacker, defender, defenderInput, tick){
    const hb = this.hitboxOf(attacker); if (!hb) return null;
    if (attacker.attackInstance.hitTargets.has(defender.id)) return null;
    if (defender.fsm.state === 'ko') return null;
    if (!this.overlaps(hb, this.hurtboxOf(defender))) return null;
    attacker.attackInstance.hitTargets.add(defender.id);
    const move = hb.move;
    const blocked = GuardSystem.isBlocking(defender, defenderInput);
    const counter = !blocked && defender.fsm.state === 'attack' && MoveDatabase.phaseAt(defender.currentMove, defender.fsm.tickInState) === 'startup';
    const damage = blocked ? Math.max(1, Math.round(move.damage * 0.1)) : Math.round(move.damage * (counter ? 1.25 : 1));
    defender.hp = Math.max(0, defender.hp - damage);
    defender.vx = attacker.facing * move.pushback * 0.09;
    attacker.meter = Math.min(100, attacker.meter + move.meterGain);
    defender.meter = Math.min(100, defender.meter + (blocked ? 3 : 5));
    if (defender.hp <= 0) defender.fsm.force('ko');
    else if (blocked){ defender.fsm.force('blockstun'); defender.stunTicks = move.blockstunFrames; }
    else { defender.fsm.force('hitstun'); defender.stunTicks = move.hitstunFrames + (counter ? 6 : 0); defender.currentMove = null; }
    return { type: blocked ? 'block' : 'hit', tick, attacker: attacker.id, defender: defender.id, move: move.id, damage, counter, x: defender.x, y: defender.y + 1.3, ko: defender.hp <= 0 };
  }
}
