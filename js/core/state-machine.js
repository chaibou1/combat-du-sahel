// Phase 1 — états combattant et transitions autorisées.
export const TRANSITIONS={
 idle:['walk','jump','block','punch','kick','special','dash','hurt','ko','victory'],
 walk:['idle','jump','block','punch','kick','special','dash','hurt','ko'],
 jump:['idle','airKick','hurt','ko'], block:['idle','hurt','ko','punch','kick','dash'],
 punch:['punch2','finisher','special','idle','hurt','ko'], punch2:['finisher','special','idle','hurt','ko'],
 kick:['finisher','special','idle','hurt','ko'], finisher:['special','idle','hurt','ko'],
 airKick:['idle','hurt','ko'], special:['idle','hurt','ko'], dash:['idle','hurt','ko'],
 hurt:['idle','ko'], ko:[], victory:[]};
export class StateMachine{
 constructor(s='idle'){this.state=s;this.t=0;}
 can(to){return to===this.state||(TRANSITIONS[this.state]||[]).includes(to);}
 go(to){if(!this.can(to))return false;this.state=to;this.t=0;return true;}
 tick(dt){this.t+=dt;}
}
