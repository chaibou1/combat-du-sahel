// Physique kinematic spécialisée combat (audit §9) : pas de moteur rigide généraliste.
export class CombatPhysics {
  constructor({ bounds = 5.6, gravity = 0.012, jumpVelocity = 0.24, minSeparation = 0.7 } = {}){
    Object.assign(this, { bounds, gravity, jumpVelocity, minSeparation });
  }
  step(f){
    f.x += f.vx; f.vx *= f.grounded ? 0.72 : 0.98; if (Math.abs(f.vx) < 0.0005) f.vx = 0;
    if (!f.grounded || f.vy > 0){ f.y += f.vy; f.vy -= this.gravity; if (f.y <= 0){ f.y = 0; f.vy = 0; } }
    f.x = Math.max(-this.bounds, Math.min(this.bounds, f.x));
  }
  separate(a, b){
    const dx = b.x - a.x, dist = Math.abs(dx);
    if (dist < this.minSeparation && a.grounded && b.grounded){
      const push = (this.minSeparation - dist) / 2, dir = dx >= 0 ? 1 : -1;
      a.x = Math.max(-this.bounds, a.x - dir * push);
      b.x = Math.min(this.bounds, b.x + dir * push);
    }
  }
}
