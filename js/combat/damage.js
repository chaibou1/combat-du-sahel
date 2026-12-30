// Phase 2 — résolution dégâts/stun/recul, garde haute/basse, parry, counter, juggle.
import {comboScale} from './combo.js';
export function resolveHit({move,attacker,defender,blocked=false,parry=false,comboCount=0}){
 if(parry) return {parried:true,dmg:0,hitstun:0,blockstun:0,push:-2.8,attackerStun:.48};
 const counter=!blocked&&(defender.stateT??1)<(defender.attack?.startup??0)&&!!defender.attack;
 const whiffPunish=!blocked&&!!defender.whiffed;
 let dmg=move.dmg*(attacker.power??1)*comboScale(comboCount);
 if(counter)dmg*=1.25; if(whiffPunish)dmg*=1.15;
 if(blocked)dmg*=.12;
 const juggle=defender.airborne?Math.min(3,(defender.juggleCount||0)+1):0;
 return {parried:false,blocked,counter,whiffPunish,dmg,
  hitstun:(move.hitstun+(counter?6:0))/60,blockstun:move.blockstun/60,
  push:move.push*(blocked?.55:1),juggle,launch:juggle>0&&juggle<3?3.2:0};
}
export const guardStops=(move,guard)=>guard==='parry'||(move.height==='low'?guard==='low':guard==='high'||guard==='mid');
