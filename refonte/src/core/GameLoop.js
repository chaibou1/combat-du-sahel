// Simulation à pas fixe 60 Hz, indépendante du rendu (audit §3). Rattrapage plafonné.
export class GameLoop {
  constructor({ tick, render, tickHz = 60, maxCatchUpTicks = 5 }) {
    this.tick = tick; this.render = render; this.stepMs = 1000 / tickHz;
    this.maxCatchUpTicks = maxCatchUpTicks; this.acc = 0; this.last = null; this.running = false; this.alpha = 0;
  }
  frame(nowMs) {
    if (this.last === null) this.last = nowMs;
    this.acc += Math.min(nowMs - this.last, this.stepMs * this.maxCatchUpTicks);
    this.last = nowMs;
    let n = 0;
    while (this.acc >= this.stepMs && n < this.maxCatchUpTicks) { this.tick(); this.acc -= this.stepMs; n++; }
    if (n === this.maxCatchUpTicks) this.acc = 0; // on jette le retard plutôt que spiraler
    this.alpha = this.acc / this.stepMs;
    this.render(this.alpha);
    return n;
  }
  start() { this.running = true; const loop = t => { if (!this.running) return; this.frame(t); requestAnimationFrame(loop); }; requestAnimationFrame(loop); }
  stop() { this.running = false; this.last = null; }
}
