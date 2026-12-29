export const FighterState = { IDLE:'idle', WALK:'walk', JUMP:'jump', CROUCH:'crouch', ATTACK:'attack', BLOCK:'block', HITSTUN:'hitstun', BLOCKSTUN:'blockstun', KNOCKDOWN:'knockdown', KO:'ko', WIN:'win' };
const TRANSITIONS = {
  idle:      ['walk','jump','crouch','attack','block','hitstun','blockstun','ko','win'],
  walk:      ['idle','jump','crouch','attack','block','hitstun','blockstun','ko','win'],
  jump:      ['idle','attack','hitstun','ko'],
  crouch:    ['idle','attack','block','hitstun','blockstun','ko'],
  attack:    ['idle','hitstun','blockstun','ko','win'],
  block:     ['idle','walk','attack','blockstun','hitstun','ko'],
  hitstun:   ['idle','knockdown','ko'],
  blockstun: ['idle','block','ko'],
  knockdown: ['idle','ko'],
  ko:        [],
  win:       [],
};
export class FighterStateMachine {
  constructor(){ this.state = FighterState.IDLE; this.tickInState = 0; }
  can(to){ return to === this.state || (TRANSITIONS[this.state] ?? []).includes(to); }
  set(to){ if (!this.can(to)) return false; if (to !== this.state){ this.state = to; this.tickInState = 0; } return true; }
  force(to){ this.state = to; this.tickInState = 0; }
  tick(){ this.tickInState++; }
  get actionable(){ return ['idle','walk','crouch','block'].includes(this.state); }
}
