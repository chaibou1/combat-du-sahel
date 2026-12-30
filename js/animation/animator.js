// Phase 3 — transitions/blend entre clips, piloté par l'état.
import {sampleClip} from './clips.js';
export class Animator{
 constructor(){this.current='idle';this.prev='idle';this.blend=1;this.t=0;this.prevT=0;}
 play(name){if(name===this.current)return;this.prev=this.current;this.prevT=this.t;this.current=name;this.t=0;this.blend=0;}
 step(dt){this.t+=dt;this.prevT+=dt;this.blend=Math.min(1,this.blend+dt*10);
  const a=sampleClip(this.prev,this.prevT),b=sampleClip(this.current,this.t),out={};
  for(const j of new Set([...Object.keys(a),...Object.keys(b)])) out[j]=(a[j]||0)*(1-this.blend)+(b[j]||0)*this.blend;
  return out;}
}
