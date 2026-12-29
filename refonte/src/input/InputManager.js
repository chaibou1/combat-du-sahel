import { InputBuffer, emptyInput } from './InputBuffer.js';
const KEYS = { ArrowLeft:'left', ArrowRight:'right', ArrowUp:'up', ArrowDown:'down', KeyA:'punch', KeyS:'kick', KeyD:'special', KeyF:'block', Space:'up' };
// Clavier + boutons tactiles -> InputBuffer. Le tick courant est fourni par la simulation.
export class InputManager {
  constructor(getTick){ this.buffer = new InputBuffer(8); this.getTick = getTick; this.touchHeld = new Set(); }
  attachKeyboard(target = window){
    target.addEventListener('keydown', e => { const a = KEYS[e.code]; if (a && !e.repeat){ this.buffer.press(a, this.getTick()); e.preventDefault(); } });
    target.addEventListener('keyup', e => { const a = KEYS[e.code]; if (a) this.buffer.release(a); });
    target.addEventListener('blur', () => this.buffer.clear());
  }
  bindButton(el, action){
    const on = e => { e.preventDefault(); el.classList.add('pressed'); this.touchHeld.add(action); this.buffer.press(action, this.getTick()); };
    const off = e => { e.preventDefault(); el.classList.remove('pressed'); this.touchHeld.delete(action); this.buffer.release(action); };
    el.addEventListener('pointerdown', on); el.addEventListener('pointerup', off);
    el.addEventListener('pointercancel', off); el.addEventListener('pointerleave', off);
  }
  sample(tick){
    const input = emptyInput();
    for (const a of ['left','right','up','down','block']) input[a] = this.buffer.isHeld(a) || this.touchHeld.has(a);
    for (const a of ['punch','kick','special']) input[a] = this.buffer.consume(a, tick);
    return input;
  }
}
