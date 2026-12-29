import { FighterStateMachine } from './FighterStateMachine.js';
let nextInstance = 1;
export class Fighter {
  constructor(def, x, facing){
    this.def = def; this.id = def.id; this.maxHp = def.hp;
    this.reset(x, facing);
  }
  reset(x, facing){
    this.x = x; this.prevX = x; this.y = 0; this.prevY = 0; this.vx = 0; this.vy = 0;
    this.facing = facing; this.hp = this.maxHp; this.meter = 0;
    this.fsm = new FighterStateMachine(); this.currentMove = null; this.attackInstance = null; this.stunTicks = 0;
  }
  get grounded(){ return this.y <= 0.001; }
  startAttack(move){
    this.currentMove = move;
    this.attackInstance = { id: nextInstance++, move: move.id, hitTargets: new Set() };
    this.fsm.force('attack');
    if (move.meterCost) this.meter = Math.max(0, this.meter - move.meterCost);
  }
}
