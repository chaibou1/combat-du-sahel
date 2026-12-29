import { emptyInput } from '../input/InputBuffer.js';
// IA : décide à partir de la distance et des états visibles, jamais des entrées futures du joueur (audit §3).
// RNG seedé -> déterministe, testable.
export function mulberry32(seed){ let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
export class CombatBrain {
  constructor({ seed = 1234, reactionTicks = 14, aggression = 0.65 } = {}){
    this.rng = mulberry32(seed); this.reactionTicks = reactionTicks; this.aggression = aggression;
    this.cooldown = 0; this.plan = emptyInput(); this.planTicks = 0;
  }
  decide(self, opponent){
    if (this.planTicks > 0){ this.planTicks--; const p = { ...this.plan }; this.plan.punch = this.plan.kick = this.plan.special = false; return p; }
    const input = emptyInput();
    const dist = Math.abs(opponent.x - self.x);
    const toward = opponent.x > self.x ? 'right' : 'left';
    const away = toward === 'right' ? 'left' : 'right';
    const r = this.rng();
    if (opponent.fsm.state === 'attack' && dist < 2.0 && r < 0.55){ input[away] = true; input.block = true; this.planTicks = 10; }
    else if (dist > 2.4){ input[toward] = true; this.planTicks = 18; }
    else if (dist > 1.25){ if (r < this.aggression){ input[toward] = true; } else input.kick = true; this.planTicks = 8; }
    else {
      if (self.meter >= 100 && r < 0.5) input.special = true;
      else if (r < 0.45) input.punch = true;
      else if (r < 0.7) input.kick = true;
      else if (r < 0.85){ input[away] = true; input.block = true; }
      else input.up = true;
      this.planTicks = this.reactionTicks;
    }
    this.plan = { ...input };
    return input;
  }
}
