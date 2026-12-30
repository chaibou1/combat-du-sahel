// Phase 1 — pas fixe 60 ticks/s, accumulation, delta borné, interpolation.
export const TICK = 1/60;
export class FixedClock {
  constructor(tick=TICK,maxFrame=0.25){this.tick=tick;this.maxFrame=maxFrame;this.acc=0;this.ticks=0;}
  advance(frameDt){ this.acc+=Math.min(this.maxFrame,Math.max(0,frameDt)); let n=0;
    while(this.acc>=this.tick){this.acc-=this.tick;n++;this.ticks++;} return n; }
  get alpha(){return this.acc/this.tick;}
}
export const lerp=(a,b,t)=>a+(b-a)*t;
