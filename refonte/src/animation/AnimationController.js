// Animation pilotée par l'état de combat, pas l'inverse (audit §3).
export class AnimationController {
  constructor(mixer, clips){ // clips: { idle, walk, punch, kick } AnimationAction
    this.mixer = mixer; this.actions = clips; this.current = null;
    for (const [name, action] of Object.entries(clips)){
      if (name === 'punch' || name === 'kick'){ action.setLoop(2200, 1); action.clampWhenFinished = true; } // LoopOnce
    }
  }
  play(name, { fade = 0.12, timeScale = 1 } = {}){
    const next = this.actions[name] ?? this.actions.idle;
    if (!next || next === this.current) { if (next) next.timeScale = timeScale; return; }
    next.reset(); next.timeScale = timeScale; next.enabled = true;
    if (this.current) this.current.crossFadeTo(next, fade, false); else next.play();
    next.play(); this.current = next; this.currentName = name;
  }
  update(dt){ this.mixer.update(dt); }
}
