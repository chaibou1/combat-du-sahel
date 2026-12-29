// Moteur de typographie cinétique 60 FPS (GPU transform/opacity uniquement).
// Aucun texte statique : chaque titre, annonce, dégât, combo, timer et bannière bouge réellement.

export function splitLetters(el, text, className = 'k-char') {
  el.textContent = '';
  const chars = [];
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const span = document.createElement('span');
    span.className = className + (ch === ' ' ? ' k-space' : '');
    span.textContent = ch === ' ' ? '\u00A0' : ch;
    span.style.setProperty('--i', i);
    el.appendChild(span);
    chars.push(span);
  }
  return chars;
}

export function animateMenuTitle(el) {
  if (!el) return;
  const lines = ['COMBAT', 'DU SAHEL'];
  el.innerHTML = '';
  let idx = 0;
  lines.forEach((line, lIdx) => {
    const row = document.createElement('span');
    row.className = 'k-title-line';
    for (const ch of line) {
      const s = document.createElement('span');
      s.className = 'k-title-char' + (ch === ' ' ? ' k-space' : '');
      s.textContent = ch === ' ' ? '\u00A0' : ch;
      s.style.setProperty('--i', idx++);
      row.appendChild(s);
    }
    el.appendChild(row);
    if (lIdx === 0) el.appendChild(document.createElement('br'));
  });
}

export class KineticAnnouncer {
  constructor(el) {
    this.el = el;
    this.timer = null;
    this.exitTimer = null;
  }
  show(text, style = 'gold') {
    if (!this.el) return;
    clearTimeout(this.timer);
    clearTimeout(this.exitTimer);
    this.el.className = 'k-announce k-' + style;
    this.el.innerHTML = '';

    // Barre d'onde lumineuse traversante
    const bar = document.createElement('i');
    bar.className = 'k-shock-bar';
    this.el.appendChild(bar);

    const wrap = document.createElement('div');
    wrap.className = 'k-announce-wrap';
    const chars = splitLetters(wrap, text, 'k-ann-char');
    chars.forEach((c, i) => {
      const dir = (i % 2 === 0 ? -1 : 1) * (6 + (i % 3) * 4);
      c.style.setProperty('--rot', dir + 'deg');
      c.style.setProperty('--delay', (i * 28) + 'ms');
    });
    this.el.appendChild(wrap);

    // Étincelles cinétiques autour du texte
    for (let s = 0; s < 10; s++) {
      const sp = document.createElement('span');
      sp.className = 'k-spark';
      const angle = (s / 10) * Math.PI * 2 + (Math.random() - 0.5) * 0.4;
      const dist = 60 + Math.random() * 90;
      sp.style.setProperty('--sx', Math.cos(angle) * dist + 'px');
      sp.style.setProperty('--sy', Math.sin(angle) * dist + 'px');
      sp.style.setProperty('--sd', (80 + Math.random() * 140) + 'ms');
      this.el.appendChild(sp);
    }

    void this.el.offsetWidth;
    this.el.classList.add('active');
    if (text.includes('COMBATTEZ') || text.includes('K.O')) {
      this.el.classList.add('vibrate');
    }

    this.timer = setTimeout(() => {
      this.el.classList.add('exit');
      this.exitTimer = setTimeout(() => {
        this.el.classList.remove('active', 'exit', 'vibrate');
      }, 320);
    }, 950);
  }
}

export class KineticSpecialBanner {
  constructor(el, imgEl, nameEl, moveEl) {
    this.el = el;
    this.imgEl = imgEl;
    this.nameEl = nameEl;
    this.moveEl = moveEl;
    this.timer = null;
  }
  show(def, imgSrc) {
    if (!this.el) return;
    clearTimeout(this.timer);
    this.el.style.setProperty('--accent', def.colorHex || '#f5c542');
    this.imgEl.src = imgSrc;
    this.nameEl.textContent = def.name;
    splitLetters(this.moveEl, def.special, 'k-spec-char');
    this.el.classList.remove('show', 'leaving');
    void this.el.offsetWidth;
    this.el.classList.add('show');
    this.timer = setTimeout(() => {
      this.el.classList.add('leaving');
      setTimeout(() => this.el.classList.remove('show', 'leaving'), 280);
    }, 1180);
  }
}

// Pool de textes de dégâts en trajectoire balistique (zéro allocation pendant le combat)
export class FloatingTextPool {
  constructor(container, size = 14) {
    this.container = container;
    this.items = [];
    for (let i = 0; i < size; i++) {
      const el = document.createElement('div');
      el.className = 'k-float';
      el.style.opacity = '0';
      container.appendChild(el);
      this.items.push({
        el, active: false, x: 0, y: 0, vx: 0, vy: 0,
        rot: 0, vrot: 0, scale: 1, life: 0, maxLife: 0.75
      });
    }
    this.idx = 0;
  }
  spawn(screenX, screenY, text, kind = 'normal') {
    const it = this.items[this.idx];
    this.idx = (this.idx + 1) % this.items.length;
    it.active = true;
    it.x = screenX + (Math.random() - 0.5) * 26;
    it.y = screenY - 12;
    it.vx = (Math.random() - 0.5) * 140 + (kind === 'crit' ? 40 : 0);
    it.vy = kind === 'crit' ? -260 : kind === 'parry' ? -220 : -190;
    it.rot = (Math.random() - 0.5) * 16;
    it.vrot = (Math.random() - 0.5) * 35;
    it.scale = kind === 'crit' ? 1.55 : kind === 'parry' ? 1.35 : 1.15;
    it.maxLife = kind === 'crit' || kind === 'parry' ? 0.95 : 0.72;
    it.life = it.maxLife;
    it.el.className = 'k-float k-float-' + kind;
    it.el.textContent = text;
    it.el.style.opacity = '1';
  }
  step(dt) {
    for (let i = 0; i < this.items.length; i++) {
      const it = this.items[i];
      if (!it.active) continue;
      it.life -= dt;
      if (it.life <= 0) {
        it.active = false;
        it.el.style.opacity = '0';
        continue;
      }
      it.vy += 520 * dt;
      it.x += it.vx * dt;
      it.y += it.vy * dt;
      it.rot += it.vrot * dt;
      const p = it.life / it.maxLife;
      const pop = p > 0.82 ? 1 + (1 - p) * 2.2 : 1;
      const alpha = p < 0.3 ? p / 0.3 : 1;
      it.el.style.opacity = alpha.toFixed(2);
      it.el.style.transform =
        `translate3d(${it.x.toFixed(1)}px,${it.y.toFixed(1)}px,0) rotate(${it.rot.toFixed(1)}deg) scale(${(it.scale * pop).toFixed(2)})`;
    }
  }
  clear() {
    for (const it of this.items) { it.active = false; it.el.style.opacity = '0'; }
  }
}

export class KineticCombo {
  constructor(el) {
    this.el = el;
    this.numEl = el.querySelector('.combo-num');
    this.barEl = el.querySelector('.combo-bar > i');
    this.count = 0;
    this.timer = 0;
  }
  update(count, frac) {
    if (count < 2) {
      if (this.count >= 2) {
        this.el.classList.add('fade-out');
        setTimeout(() => { if (this.count < 2) this.el.classList.remove('show', 'fade-out'); }, 220);
      }
      this.count = count;
      return;
    }
    this.el.classList.remove('fade-out', 'tier-2', 'tier-3');
    if (count >= 5) this.el.classList.add('tier-3');
    else if (count >= 3) this.el.classList.add('tier-2');

    if (count !== this.count) {
      this.count = count;
      this.numEl.textContent = count;
      this.el.classList.remove('show', 'pop');
      void this.el.offsetWidth;
      this.el.classList.add('show', 'pop');
    } else {
      this.el.classList.add('show');
    }
    if (this.barEl) this.barEl.style.transform = `scaleX(${Math.max(0, Math.min(1, frac)).toFixed(3)})`;
  }
  reset() {
    this.count = 0;
    this.el.classList.remove('show', 'pop', 'fade-out', 'tier-2', 'tier-3');
  }
}

export class KineticTimer {
  constructor(boxEl, spanEl) {
    this.box = boxEl;
    this.span = spanEl;
    this.lastVal = -1;
  }
  update(val) {
    const v = Math.max(0, Math.ceil(val));
    if (v === this.lastVal) return;
    this.lastVal = v;
    this.span.textContent = v;
    this.box.classList.toggle('urgent', v <= 15 && v > 0);
    this.span.classList.remove('tick');
    void this.span.offsetWidth;
    this.span.classList.add('tick');
  }
}

export function setWaveText(el, text) {
  if (!el) return;
  if (el.dataset.lastText === text) return;
  el.dataset.lastText = text;
  if (!text) { el.textContent = ''; return; }
  splitLetters(el, text, 'k-wave-char');
}

export function animateCounter(el, target, suffix = '') {
  if (!el) return;
  const start = performance.now();
  const dur = 550;
  const tick = now => {
    const p = Math.min(1, (now - start) / dur);
    const eased = 1 - Math.pow(1 - p, 3);
    el.textContent = Math.round(target * eased) + suffix;
    if (p < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
