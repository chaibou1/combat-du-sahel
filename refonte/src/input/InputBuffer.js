// Buffer de commandes horodaté en ticks (audit §3) : une pression reste valable `windowTicks`.
export class InputBuffer {
  constructor(windowTicks = 8){ this.windowTicks = windowTicks; this.queue = []; this.held = new Set(); }
  press(action, tick){ this.queue.push({ action, tick }); this.held.add(action); }
  release(action){ this.held.delete(action); }
  isHeld(action){ return this.held.has(action); }
  // Consomme la plus ancienne pression de `action` encore dans la fenêtre.
  consume(action, tick){
    this.queue = this.queue.filter(e => tick - e.tick <= this.windowTicks);
    const i = this.queue.findIndex(e => e.action === action);
    if (i < 0) return false;
    this.queue.splice(i, 1); return true;
  }
  clear(){ this.queue = []; this.held.clear(); }
}
export const emptyInput = () => ({ left:false, right:false, up:false, down:false, block:false, punch:false, kick:false, special:false });
