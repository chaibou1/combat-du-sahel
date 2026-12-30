// Moteur de combat 2,5D en Three.js (MIT).
// Déformation anatomique GLSL en temps réel (pieds ancrés, fouet, vent, C-curve, aura de silhouette, split RGB),
// ghost crossfade entre poses, combos P→P→K, esquive i-frames, parade parfaite, IA & mode 2J.

import * as THREE from 'three';
import { POSES } from './data.js';
import { VFXManager } from './vfx.js';
import { launchSpecial, stepSpecials } from './specials.js';
// Phases 1-7 (fiche 2.0) : modules extraits, engine.js = façade de compatibilité.
import { FixedClock, TICK } from './core/clock.js';
import { InputBuffer } from './core/input-buffer.js';
import { attacksInSeconds, MOVES } from './combat/moves.js';
import { attackConnects } from './combat/hitboxes.js';
import { resolveHit } from './combat/damage.js';
import { canCancel } from './combat/combo.js';
import { identityOf } from './combat/characters.js';
import { Animator } from './animation/animator.js';
import { Rig2D } from './animation/rig.js';
import { decide, PROFILES } from './ai/brain.js';
import { cameraTarget, pixelRatio, QualityGovernor } from './render/camera.js';

const WORLD = { minX: -5.6, maxX: 5.6, groundY: 0, height: 3.55, gravity: -23.5 };

const ATTACKS = attacksInSeconds(); // frame data js/combat/moves.js

const DIFF = {
  facile:    { react: 0.52, aggression: 0.36, block: 0.18, dash: 0.08, special: 0.35, dmgMul: 0.82 },
  normal:    { react: 0.30, aggression: 0.58, block: 0.38, dash: 0.22, special: 0.65, dmgMul: 1.00 },
  difficile: { react: 0.18, aggression: 0.78, block: 0.62, dash: 0.38, special: 0.92, dmgMul: 1.12 },
  boss:      { ...PROFILES.boss },
};

const FIGHTER_VERT = `
  uniform float uTime;
  uniform float uShearX;
  uniform float uSquashX;
  uniform float uSquashY;
  uniform float uHurtCurve;
  uniform float uBreath;
  uniform float uWind;
  varying vec2 vUv;

  void main() {
    vUv = uv;
    vec3 p = position;
    float wTorso = smoothstep(0.06, 0.44, uv.y);
    float wHead  = smoothstep(0.55, 0.95, uv.y);
    float wCloth = smoothstep(0.28, 0.92, abs(uv.x - 0.5) * 2.0) * smoothstep(0.14, 0.88, uv.y);

    // Respiration et micro-dynamique de posture (pieds verrouillés à uv.y = 0)
    p.x *= uSquashX;
    p.y *= uSquashY;
    p.x += sin(uv.y * 3.14159) * uHurtCurve;
    p.x += uShearX * wTorso;
    p.x += sin(uv.y * 10.5 - uTime * 7.5) * uWind * wCloth;
    p.y += sin(uv.y * 4.2) * uBreath * wHead;

    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }
`;

const FIGHTER_FRAG = `
  uniform sampler2D uMap;
  uniform float uFlash;
  uniform float uChromatic;
  uniform float uAuraStrength;
  uniform vec3 uAuraColor;
  uniform vec3 uRimColor;
  uniform float uSunDir;
  uniform float uShield;
  varying vec2 vUv;

  void main() {
    vec2 uv = vUv;
    vec4 tex = texture2D(uMap, uv);

    // Split RGB sur gros impacts
    if (uChromatic > 0.004) {
      float r = texture2D(uMap, clamp(uv + vec2(uChromatic, 0.0), 0.001, 0.999)).r;
      float b = texture2D(uMap, clamp(uv - vec2(uChromatic, 0.0), 0.001, 0.999)).b;
      tex.r = mix(tex.r, r, 0.85);
      tex.b = mix(tex.b, b, 0.85);
    }

    // Aura de silhouette réelle (4 échantillons uniquement quand active)
    float outline = 0.0;
    if (uAuraStrength > 0.01 && tex.a < 0.45) {
      float px = 0.012;
      float aMax = max(
        max(texture2D(uMap, clamp(uv + vec2(px, 0.0), 0.0, 1.0)).a,
            texture2D(uMap, clamp(uv - vec2(px, 0.0), 0.0, 1.0)).a),
        max(texture2D(uMap, clamp(uv + vec2(0.0, px), 0.0, 1.0)).a,
            texture2D(uMap, clamp(uv - vec2(0.0, px), 0.0, 1.0)).a)
      );
      outline = smoothstep(0.15, 0.75, aMax) * (1.0 - tex.a) * uAuraStrength;
    }

    if (tex.a < 0.04 && outline < 0.02) discard;

    // Rim lighting directionnel selon la lumière de l'arène
    float rimProbe = texture2D(uMap, clamp(uv - vec2(uSunDir * 0.014, -0.01), 0.0, 1.0)).a;
    float rim = clamp(tex.a - rimProbe, 0.0, 1.0) * 0.65;

    vec3 rgb = tex.rgb + uRimColor * rim;
    rgb = mix(rgb, vec3(1.0, 0.95, 0.82), clamp(uFlash, 0.0, 0.9));
    rgb += uAuraColor * outline * 1.4;
    if (uShield > 0.01) {
      rgb = mix(rgb, vec3(0.45, 0.82, 1.0), uShield * 0.35);
    }

    float outA = max(tex.a, outline * 0.9);
    gl_FragColor = vec4(rgb, outA);
  }
`;

function textureFrom(uri) {
  const tex = new THREE.TextureLoader().load(uri);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

class Fighter {
  constructor(def, assets, side, arenaTheme, isBoss = false) {
    this.def = def;
    this.side = side;
    this.isBoss = isBoss;
    this.textures = {};
    for (const p of POSES) this.textures[p] = textureFrom(assets[p]);
    this.textures.special = textureFrom(assets.special);
    this.aspect = {};
    for (const p of [...POSES, 'special']) this.aspect[p] = assets[p + '_ar'] || 0.7;

    // Maillage subdivisé 14x22 pour déformation anatomique GLSL
    const geo = new THREE.PlaneGeometry(1, 1, 14, 22);
    geo.translate(0, 0.5, 0);

    this.mat = new THREE.ShaderMaterial({
      uniforms: {
        uMap: { value: this.textures.idle },
        uTime: { value: 0 },
        uShearX: { value: 0 },
        uSquashX: { value: 1 },
        uSquashY: { value: 1 },
        uHurtCurve: { value: 0 },
        uBreath: { value: 0 },
        uWind: { value: 0.012 },
        uFlash: { value: 0 },
        uChromatic: { value: 0 },
        uAuraStrength: { value: 0 },
        uAuraColor: { value: new THREE.Color(def.color) },
        uRimColor: { value: new THREE.Color(arenaTheme?.sunColor ?? 0xffcf70) },
        uSunDir: { value: arenaTheme?.sunDir ?? 0.6 },
        uShield: { value: 0 },
      },
      vertexShader: FIGHTER_VERT,
      fragmentShader: FIGHTER_FRAG,
      transparent: true,
      depthWrite: false,
    });

    this.mesh = new THREE.Mesh(geo, this.mat);
    this.mesh.renderOrder = 10;

    // Ombre au sol
    const shGeo = new THREE.CircleGeometry(0.88, 24);
    shGeo.rotateX(-Math.PI / 2);
    this.shadow = new THREE.Mesh(shGeo, new THREE.MeshBasicMaterial({
      color: 0x000000, transparent: true, opacity: 0.42, depthWrite: false,
    }));
    this.shadow.position.y = 0.02;
    this.shadow.renderOrder = 2;

    // Bouclier de garde
    const shieldGeo = new THREE.RingGeometry(0.65, 0.85, 24);
    this.shieldMesh = new THREE.Mesh(shieldGeo, new THREE.MeshBasicMaterial({
      color: 0x74caff, transparent: true, opacity: 0,
      side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    this.shieldMesh.renderOrder = 14;

    this.identity = identityOf(def.id);
    this.animator = new Animator();
    this.inputBuffer = new InputBuffer(13);
    this.whiffed = false; this.juggleCount = 0; this.crouch = false;
    // Rig articulé 2,5D (Soundiata) : pièces découpées sur squelette invisible.
    this.rig = null;
    if (this.identity.rig) {
      const h = WORLD.height, ar = this.aspect.idle || 0.7;
      this.rig = new Rig2D(THREE, this.textures.idle, h * ar, h);
      this.mesh.visible = false;
    }
    this.reset(true);
  }

  reset(full = false) {
    this.x = this.side * 2.55;
    this.y = 0;
    this.vx = 0;
    this.vy = 0;
    this.facing = -this.side;
    this.hp = this.def.hp;
    this.maxHp = this.def.hp;
    this.state = 'idle';
    this.stateT = 0;
    this.pose = 'idle';
    this.attack = null;
    this.attackKind = null;
    this.hasHit = false;
    this.airborne = false;
    this.blocking = false;
    this.blockStartT = -99;
    this.flash = 0;
    this.chromatic = 0;
    this.invulnT = 0;
    this.dashCooldown = 0;
    this.dashDir = 1;
    this.comboStep = 0;
    this.comboWindow = 0;
    this.comboCount = 0;
    this.comboExpire = 0;
    this.critReady = false;
    this.stunT = 0;
    this.landSquash = 0;
    this.koBounced = false;
    this.stepDustT = 0;
    this.buffer = null;
    this.bufferT = 0;
    this.whiffed = false; this.juggleCount = 0;
    if (full) { this.meter = 0; this.wins = 0; }
    this.mat.uniforms.uMap.value = this.textures.idle;
    this.sync(0, 0);
  }

  setPose(pose, vfx = null, ghostColor = null) {
    if (this.pose === pose) return;
    if (vfx && this.textures[this.pose]) {
      vfx.ghost(
        this.textures[this.pose], this.x, this.y,
        this.mesh.scale.x, this.mesh.scale.y,
        ghostColor ?? this.def.color, this.mat.uniforms.uShearX.value * 0.5, 0.13, 0.42
      );
    }
    this.pose = pose;
    this.mat.uniforms.uMap.value = this.textures[pose] || this.textures.idle;
  }

  get busy() {
    return ['punch', 'punch2', 'kick', 'finisher', 'airKick', 'special', 'hurt', 'ko', 'dash', 'victory'].includes(this.state);
  }

  sync(t, dt) {
    const u = this.mat.uniforms;
    u.uTime.value = t;
    let sx = 1, sy = 1, shear = 0, hurtCurve = 0, rot = 0, breath = 0, wind = 0.012;

    if (this.state === 'idle' && !this.airborne) {
      breath = Math.sin(t * 4.5 + this.side) * 0.028;
      sy = 1 + Math.sin(t * 4.5 + this.side) * 0.022;
      sx = 1 / Math.sqrt(sy);
      rot = Math.sin(t * 2.25 + this.side) * 0.018;
    } else if (this.state === 'walk') {
      const cyc = t * 13.5;
      const bounce = Math.abs(Math.sin(cyc));
      sy = 0.96 + bounce * 0.055;
      sx = 1 / Math.sqrt(sy);
      const dirSign = Math.sign(this.vx) * this.facing;
      shear = dirSign * 0.085 + Math.sin(cyc) * 0.035;
      rot = -dirSign * 0.055;
      wind = 0.028;
    } else if (['punch', 'punch2', 'kick', 'finisher', 'airKick', 'special'].includes(this.state)) {
      const a = this.attack || ATTACKS.punch;
      const p = this.stateT;
      if (p < a.startup) {
        // Anticipation : compression & recul
        const k = p / Math.max(0.01, a.startup);
        shear = -0.14 * k;
        sx = 1 + 0.08 * k;
        sy = 1 - 0.07 * k;
        rot = 0.08 * k * this.facing;
      } else if (p < a.startup + a.active) {
        // Frappe fouettée
        const k = (p - a.startup) / Math.max(0.01, a.active);
        const whip = Math.sin(k * Math.PI);
        shear = 0.24 * whip;
        sx = 1 + 0.14 * whip;
        sy = 1 - 0.06 * whip;
        rot = -0.11 * whip * this.facing;
        wind = 0.035;
      } else {
        // Retour élastique amorti
        const k = (p - a.startup - a.active) / Math.max(0.01, a.recover);
        const damp = Math.exp(-k * 5) * Math.cos(k * 12);
        shear = 0.08 * damp;
        sy = 1 + 0.04 * damp;
        sx = 1 / Math.sqrt(sy);
      }
    } else if (this.state === 'dash') {
      sx = 1.14; sy = 0.9;
      shear = 0.22 * (this.dashDir * this.facing);
      rot = -0.18 * this.dashDir;
      wind = 0.045;
    } else if (this.state === 'hurt') {
      const shakeX = Math.sin(t * 75) * 0.055;
      hurtCurve = -0.18 * Math.exp(-this.stateT * 4.5) + shakeX;
      sx = 1.09; sy = 0.92;
      rot = 0.14 * this.facing;
    } else if (this.state === 'ko') {
      const k = Math.min(1, this.stateT * 1.8);
      rot = this.facing * k * 1.38;
      if (this.y <= 0.04 && this.koBounced) {
        const wave = Math.exp(-(this.stateT - 0.35) * 6) * Math.sin((this.stateT - 0.35) * 28);
        sy = 1 - Math.abs(wave) * 0.16;
        sx = 1 / Math.sqrt(sy);
      }
    } else if (this.state === 'victory') {
      const hop = Math.abs(Math.sin(t * 7)) * 0.12;
      sy = 1 + Math.sin(t * 7) * 0.04;
      sx = 1 / Math.sqrt(sy);
      this.mesh.position.y = this.y + hop;
    }

    if (this.airborne && this.state !== 'ko' && this.state !== 'airKick') {
      const stretch = Math.min(0.14, Math.abs(this.vy) * 0.015);
      sy *= 1 + stretch;
      sx /= Math.sqrt(1 + stretch);
      wind = 0.032;
    }

    if (this.landSquash > 0) {
      this.landSquash = Math.max(0, this.landSquash - dt * 5.5);
      const sq = Math.sin(this.landSquash * Math.PI) * 0.16;
      sy *= (1 - sq);
      sx *= (1 + sq * 0.9);
    }

    u.uShearX.value = shear;
    u.uSquashX.value = sx;
    u.uSquashY.value = sy;
    u.uHurtCurve.value = hurtCurve;
    u.uBreath.value = breath;
    u.uWind.value = wind;
    u.uFlash.value = this.flash > 0 ? Math.min(0.95, this.flash * 7.5) : 0;
    u.uChromatic.value = this.chromatic;
    u.uShield.value = this.blocking ? 1.0 : 0.0;

    // Aura de silhouette réelle si Spécial prêt, pendant un spécial, critique prêt ou Boss
    let aura = 0;
    if (this.state === 'special') aura = 1.0;
    else if (this.meter >= 100) aura = 0.48 + Math.sin(t * 7) * 0.22;
    else if (this.critReady) aura = 0.65;
    else if (this.isBoss) aura = 0.35;
    u.uAuraStrength.value = aura;

    const h = WORLD.height * (this.pose === 'special' ? 0.94 : 1);
    const ar = this.aspect[this.pose] || 0.7;
    this.mesh.scale.set(this.facing * h * ar, h, 1);
    if (this.state !== 'victory') this.mesh.position.set(this.x, this.y, 0);
    this.mesh.rotation.z = rot;

    const shScale = Math.max(0.32, 1 - this.y * 0.15);
    this.shadow.scale.set(shScale, 1, shScale * 0.42);
    this.shadow.position.x = this.x;
    this.shadow.material.opacity = 0.42 * shScale;

    if (this.rig) {
      const clip = this.state === 'ko' ? 'hurt'
        : this.state === 'special' ? 'special'
        : ['punch','punch2','finisher'].includes(this.state) ? 'punch'
        : ['kick','airKick'].includes(this.state) ? 'kick'
        : this.state === 'walk' ? 'walk' : this.state === 'hurt' ? 'hurt'
        : this.blocking ? 'block' : 'idle';
      this.animator.play(clip);
      const pose = this.animator.step(Math.max(dt, 1/240));
      this.rig.setPose(pose, this.x, this.y, this.facing, this.flash);
      this.rig.group.rotation.z = this.state === 'ko' ? rot : 0;
    }
    if (this.blocking) {
      this.shieldMesh.position.set(this.x + this.facing * 0.52, this.y + 1.85, 0.3);
      this.shieldMesh.material.opacity = 0.42 + Math.sin(t * 18) * 0.14;
      this.shieldMesh.scale.setScalar(1 + Math.sin(t * 12) * 0.06);
    } else {
      this.shieldMesh.material.opacity = 0;
    }
  }
}

export class Fight {
  constructor(canvas, opts) {
    this.canvas = canvas;
    this.opts = opts;
    this.cb = opts.callbacks;
    this.mode = opts.mode || 'quick'; // 'quick' | 'arcade' | '2p'
    this.arenaTheme = opts.arenaMeta?.theme || {};

    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    const isTouch = matchMedia('(pointer: coarse)').matches;
    this.eco = !!opts.eco; this.reducedMotion = !!opts.reducedMotion;
    this.quality = new QualityGovernor();
    this.renderer.setPixelRatio(pixelRatio({ dpr: devicePixelRatio, touch: isTouch, eco: this.eco }));

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.Fog(this.arenaTheme.fogColor ?? 0x1a1208, 16, 36);
    this.camera = new THREE.PerspectiveCamera(38, 16 / 9, 0.1, 80);
    this.camera.position.set(0, 2.15, 8.6);
    this.projVec = new THREE.Vector3();

    this.vfx = new VFXManager(this.scene);
    this.buildStage(opts.arenaAssets, this.arenaTheme);

    this.p1 = new Fighter(opts.p1, opts.charAssets.p1, -1, this.arenaTheme, false);
    this.p2 = new Fighter(opts.p2, opts.charAssets.p2, 1, this.arenaTheme, !!opts.isBoss);
    for (const f of [this.p1, this.p2]) {
      this.scene.add(f.mesh, f.shadow, f.shieldMesh);
      if (f.rig) this.scene.add(f.rig.group);
    }

    this.specialFX = [];
    this.input1 = { left: false, right: false, jump: false, block: false };
    this.pressed1 = new Set();
    this.input2 = { left: false, right: false, jump: false, block: false };
    this.pressed2 = new Set();

    this.aiT = 0;
    this.diff = DIFF[opts.isBoss ? 'boss' : opts.difficulty] || DIFF.normal;
    const prof = PROFILES[identityOf(opts.p2.id).profile] || PROFILES.technique;
    if (!opts.isBoss) this.diff = { ...prof, react: this.diff.react, dmgMul: this.diff.dmgMul,
      aggression: (prof.aggression + this.diff.aggression) / 2, block: (prof.block + this.diff.block) / 2 };
    this.phase = 'intro';
    this.phaseT = 0;
    this.round = 1;
    this.timer = opts.roundTime;
    this.time = 0;
    this.shake = 0;
    this.hitstop = 0;
    this.slowmo = 1;
    this.slowmoT = 0;
    this.camZoomBoost = 0;
    this.paused = false;
    this.destroyed = false;
    this.stats = { maxCombo: 0, parries: 0, specials: 0 };
    this.last = performance.now();
    this.clock = new FixedClock();
    this.frameCount = 0;

    this.resize();
    this.cb.onAnnounce('MANCHE 1', 'gold');
    this.cb.onEvent('round');
    this.loop = this.loop.bind(this);
    requestAnimationFrame(this.loop);
  }

  buildStage(arena, theme) {
    const bgTex = textureFrom(arena.bg);
    this.far = this.vfx.buildArenaBackdrop(bgTex, theme);

    // Sol en perspective aux couleurs de l'arène
    const c = document.createElement('canvas'); c.width = 4; c.height = 256;
    const g = c.getContext('2d');
    const grad = g.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, theme.groundTop || '#8a5a33');
    grad.addColorStop(0.28, theme.groundMid || '#a06a3a');
    grad.addColorStop(1, theme.groundBot || '#5e3c20');
    g.fillStyle = grad; g.fillRect(0, 0, 4, 256);
    const groundTex = new THREE.CanvasTexture(c);
    groundTex.colorSpace = THREE.SRGBColorSpace;
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(46, 9),
      new THREE.MeshBasicMaterial({ map: groundTex, transparent: true, opacity: 0.34, depthWrite: false })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(0, 0, -1.2);
    ground.renderOrder = 1;
    this.scene.add(ground);

    // Poussière ambiante de l'arène
    const N = 220, pos = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 24;
      pos[i * 3 + 1] = Math.random() * 6.8;
      pos[i * 3 + 2] = -6 + Math.random() * 8;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.dust = new THREE.Points(geo, new THREE.PointsMaterial({
      color: theme.dustColor ?? 0xffd9a0,
      size: 0.06, transparent: true, opacity: 0.55, depthWrite: false,
    }));
    this.scene.add(this.dust);
  }

  press(action, player = 1) {
    if (player === 2) this.pressed2.add(action);
    else this.pressed1.add(action);
  }
  setHeld(action, on, player = 1) {
    const inp = player === 2 ? this.input2 : this.input1;
    if (action in inp) inp[action] = on;
  }
  setPaused(p) { this.paused = p; this.last = performance.now(); }

  resize() {
    const w = this.canvas.clientWidth || innerWidth;
    const h = this.canvas.clientHeight || innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camZ = this.camera.aspect < 1 ? 13.0 : this.camera.aspect < 1.5 ? 10.2 : 8.5;
    this.camera.updateProjectionMatrix();
  }

  destroy() {
    this.destroyed = true;
    this.scene.traverse(o => {
      o.geometry?.dispose?.();
      if (o.material) { o.material.map?.dispose?.(); o.material.dispose?.(); }
    });
    this.renderer.dispose();
  }

  worldToScreen(wx, wy) {
    const w = this.canvas.clientWidth || innerWidth;
    const h = this.canvas.clientHeight || innerHeight;
    this.projVec.set(wx, wy, 0.3).project(this.camera);
    return {
      x: (this.projVec.x * 0.5 + 0.5) * w,
      y: (-this.projVec.y * 0.5 + 0.5) * h,
    };
  }

  spawnText(wx, wy, text, kind = 'normal') {
    if (!this.cb.onFloatText) return;
    const p = this.worldToScreen(wx, wy);
    this.cb.onFloatText(p.x, p.y, text, kind);
  }

  startAttack(f, foe, kind) {
    if (this.phase !== 'fight') return;
    if (kind === 'special') {
      if (f.meter < 100 || f.airborne) return;
      f.meter = 0;
      if (f === this.p1) this.stats.specials++;
      this.cb.onSpecial(f.def);
      this.cb.onEvent('special', f.def.id);
      this.slowmo = 0.28;
      this.slowmoT = 0.42;
      this.camZoomBoost = -1.1;
      f.state = 'special';
      f.stateT = 0;
      f.attack = ATTACKS.special;
      f.attackKind = 'special';
      f.hasHit = false;
      f.setPose('special', this.vfx, f.def.color);
      return;
    }

    // Combo automatique : punch -> punch2 -> finisher
    let actual = kind;
    if (f.airborne) {
      actual = 'airKick';
    } else if (kind === 'punch' && f.comboWindow > 0 && f.comboStep === 1) {
      actual = 'punch2';
    } else if ((kind === 'kick' || kind === 'punch') && f.comboWindow > 0 && f.comboStep >= 2) {
      actual = 'finisher';
    }

    f.state = actual;
    f.stateT = 0;
    f.attack = ATTACKS[actual];
    f.attackKind = actual;
    f.hasHit = false;
    const pose = (actual === 'punch2') ? 'punch' : (actual === 'finisher' || actual === 'airKick') ? 'kick' : actual;
    f.setPose(pose, this.vfx, f.def.color);
    this.cb.onEvent('whoosh');

    if (!f.airborne) {
      f.vx = f.facing * (actual === 'finisher' ? 2.4 : actual === 'kick' ? 1.4 : 0.9);
    } else {
      f.vx = f.facing * 3.8;
      f.vy = Math.min(f.vy, -2.5);
    }

    // Ruban 3D d'arc de frappe dès l'amorce
    const rY = f.airborne ? f.y + 1.5 : 1.95;
    const rCol = ATTACKS[actual].color;
    const rRad = actual === 'finisher' ? 1.55 : actual === 'kick' ? 1.4 : 1.15;
    this.vfx.slashRibbon(f.x + f.facing * 0.45, rY, f.facing, rCol, rRad, actual === 'finisher' ? 0.34 : 0.24, -1.0, 1.15, 0.22);
  }

  startDash(f, dir) {
    if (f.busy || f.airborne || f.dashCooldown > 0 || this.phase !== 'fight') return;
    f.state = 'dash';
    f.stateT = 0;
    f.dashDir = dir;
    f.invulnT = 0.20;
    f.dashCooldown = 0.55;
    f.vx = dir * 10.5;
    f.setPose(dir === f.facing ? 'walk' : 'block', this.vfx, 0x9fd8ff);
    this.vfx.burst(f.x, 0.2, 0xe8c38e, 10, 2.8, 5.0);
    this.cb.onEvent('dash');
  }

  applyHit(att, def, kind) {
    if (def.invulnT > 0) {
      this.spawnText(def.x, def.y + 2.4, 'ESQUIVE !', 'parry');
      return;
    }

    const atk = ATTACKS[kind] || ATTACKS.punch;
    const blocked = def.blocking && !def.airborne && def.state !== 'hurt';

    // Parade parfaite (fenêtre 0.18s)
    if (blocked && (this.time - def.blockStartT) <= 0.18) {
      def.meter = Math.min(100, def.meter + 18);
      def.critReady = true;
      att.stunT = 0.48;
      att.vx = -att.facing * 2.8;
      this.hitstop = 0.11;
      this.shake = Math.max(this.shake, 0.3);
      def.chromatic = 0.018;
      this.vfx.ring(def.x + def.facing * 0.4, 1.9, 0x7be0ff, 0.25, 2.6, 0.32);
      this.vfx.burst(def.x + def.facing * 0.4, 1.9, 0x9be8ff, 26, 5.2, 4.0);
      this.spawnText(def.x, 2.6, 'PARADE !', 'parry');
      this.cb.onEvent('parry');
      if (def === this.p1) this.stats.parries++;
      this.pushHud();
      return;
    }

    const res = resolveHit({ move: MOVES[kind] || MOVES.punch,
      attacker: { power: att.def.power * (att === this.p2 ? this.diff.dmgMul : 1) },
      defender: def, blocked, comboCount: att.comboCount });
    let dmg = res.dmg;
    let isCrit = false;
    if (!blocked && att.critReady) {
      dmg *= 1.35;
      att.critReady = false;
      isCrit = true;
    }

    const roundDmg = Math.max(1, Math.round(dmg));
    def.hp = Math.max(0, def.hp - dmg);
    att.meter = Math.min(100, att.meter + atk.meter);
    def.meter = Math.min(100, def.meter + dmg * 0.55);
    def.vx = att.facing * atk.push * (blocked ? 0.55 : 1);
    def.flash = blocked ? 0.05 : 0.11;
    if (isCrit || kind === 'finisher') def.chromatic = 0.022;

    const hx = (att.x + def.x) / 2, hy = 2.0 + def.y;
    this.vfx.burst(hx, hy, blocked ? 0x9fd8ff : isCrit ? 0xff4e4e : atk.color, blocked ? 14 : 24, blocked ? 3.2 : 4.8);
    if (!blocked) this.vfx.ring(hx, hy, isCrit ? 0xff5a4e : atk.color, 0.18, 1.7, 0.22);

    this.shake = Math.max(this.shake, blocked ? 0.1 : isCrit ? 0.42 : atk.shake);
    this.hitstop = blocked ? 0.03 : isCrit ? 0.1 : atk.hitstop;
    this.cb.onEvent(blocked ? 'block' : isCrit ? 'crit' : kind);

    if (blocked) {
      def.stunT = Math.max(def.stunT, res.blockstun);
      this.spawnText(def.x, def.y + 2.3, 'GARDE', 'block');
    } else {
      // Progression combo
      att.comboStep = kind === 'punch' ? 1 : kind === 'punch2' ? 2 : 0;
      att.comboWindow = kind === 'finisher' ? 0 : 0.48;
      att.comboCount++;
      att.comboExpire = 1.45;
      if (att === this.p1 && att.comboCount > this.stats.maxCombo) this.stats.maxCombo = att.comboCount;
      if (att.comboCount >= 2) this.cb.onEvent('combo', att.comboCount);

      this.spawnText(def.x, def.y + 2.4, isCrit ? `-${roundDmg} CRITIQUE!` : `-${roundDmg}`, isCrit ? 'crit' : 'normal');
      def.state = def.hp <= 0 ? 'ko' : 'hurt';
      def.stateT = 0;
      def.stunT = Math.max(def.stunT, res.hitstun);
      def.juggleCount = res.juggle;
      if (res.launch && def.hp > 0) { def.vy = res.launch; def.airborne = true; }
      if (res.counter) this.spawnText(def.x, def.y + 2.9, 'COUNTER !', 'crit');
      if (res.whiffPunish) this.spawnText(def.x, def.y + 2.9, 'PUNITION !', 'crit');
      def.setPose(def.hp <= 0 ? 'ko' : 'hurt', this.vfx, 0xff5a4e);
      if (def.hp <= 0) {
        def.vy = 5.2;
        def.vx = att.facing * 5.8;
        def.airborne = true;
        this.endRound(att);
      }
    }
    this.pushHud();
  }

  applySpecialHit(att, def, cfg) {
    if (def.invulnT > 0) {
      this.spawnText(def.x, def.y + 2.4, 'ESQUIVE !', 'parry');
      return;
    }
    const blocked = def.blocking && !def.airborne && def.state !== 'hurt';
    let dmg = cfg.dmg * att.def.power * (att === this.p2 ? this.diff.dmgMul : 1);
    if (blocked) dmg *= (cfg.pierce ?? 0.2);

    const roundDmg = Math.max(1, Math.round(dmg));
    def.hp = Math.max(0, def.hp - dmg);
    def.vx = att.facing * cfg.push * (blocked ? 0.6 : 1);
    if (cfg.launch && !blocked) {
      def.vy = cfg.launch;
      def.airborne = true;
    }
    def.flash = 0.14;
    def.chromatic = 0.028;

    const hx = (att.x + def.x) / 2, hy = 1.9 + def.y;
    this.vfx.burst(hx, hy, att.def.color, 36, 6.4);
    this.vfx.ring(hx, hy, att.def.color, 0.3, 2.8, 0.32);
    this.shake = Math.max(this.shake, 0.48);
    this.hitstop = 0.09;
    this.cb.onEvent(blocked ? 'block' : 'kick');

    if (!blocked) {
      att.comboCount++;
      att.comboExpire = 1.45;
      if (att === this.p1 && att.comboCount > this.stats.maxCombo) this.stats.maxCombo = att.comboCount;
      this.spawnText(def.x, def.y + 2.5, `-${roundDmg} !`, 'crit');
      def.state = def.hp <= 0 ? 'ko' : 'hurt';
      def.stateT = 0;
      def.setPose(def.hp <= 0 ? 'ko' : 'hurt', this.vfx, att.def.color);
      if (def.hp <= 0) {
        def.vy = 5.8;
        def.vx = att.facing * 6.4;
        def.airborne = true;
        this.endRound(att);
      }
    } else {
      this.spawnText(def.x, def.y + 2.3, `-${roundDmg} PERCÉ`, 'block');
    }
    this.pushHud();
  }

  stepFighter(f, foe, input, pressed, dt) {
    f.stateT += dt;
    f.flash = Math.max(0, f.flash - dt);
    f.chromatic = Math.max(0, f.chromatic - dt * 0.16);
    f.invulnT = Math.max(0, f.invulnT - dt);
    f.dashCooldown = Math.max(0, f.dashCooldown - dt);
    f.comboWindow = Math.max(0, f.comboWindow - dt);
    f.stunT = Math.max(0, f.stunT - dt);
    if (f.comboExpire > 0) {
      f.comboExpire -= dt;
      if (f.comboExpire <= 0) f.comboCount = 0;
    }

    // Buffer d'entrée 0.22s pour combos ultra fluides sur mobile
    for (const act of ['special', 'kick', 'punch', 'dash']) {
      if (pressed.has(act)) { f.inputBuffer.push(act); break; }
    }
    f.inputBuffer.step();
    f.buffer = f.inputBuffer.peek();
    if (f.buffer && (f.state === 'idle' || f.state === 'walk' || f.hasHit)) f.inputBuffer.consume(f.buffer);

    const dist = foe.x - f.x;
    if (!f.busy && this.phase === 'fight') f.facing = dist >= 0 ? 1 : -1;
    const wasBlocking = f.blocking;
    f.blocking = false;

    if (f.state === 'ko') {
      f.vx *= (1 - dt * 2.5);
    } else if (f.state === 'victory') {
      f.vx *= 0.85;
    } else if (f.stunT > 0) {
      f.state = 'hurt';
      f.setPose('hurt');
      f.vx *= 0.88;
    } else if (f.state === 'dash') {
      if (Math.random() < 0.55) {
        this.vfx.ghost(f.textures[f.pose], f.x, f.y, f.mesh.scale.x, f.mesh.scale.y, 0x9fd8ff, f.dashDir * 0.22, 0.14, 0.32);
      }
      if (f.stateT >= 0.22) {
        f.state = 'idle';
        f.setPose('idle');
      }
    } else if (f.state === 'hurt') {
      if (f.stateT > 0.32) { f.state = 'idle'; f.setPose('idle'); }
    } else if (['punch', 'punch2', 'kick', 'finisher', 'airKick', 'special'].includes(f.state)) {
      const a = f.attack;
      const total = a.startup + a.active + a.recover;
      if (f.state === 'special' && !f.hasHit && f.stateT >= a.startup) {
        f.hasHit = true;
        launchSpecial(this, f, foe);
      } else if (f.state !== 'special' && !f.hasHit &&
                 f.stateT >= a.startup && f.stateT <= a.startup + a.active) {
        const inRange = attackConnects(f, foe, MOVES[f.state] || MOVES.punch);
        if (inRange) {
          f.hasHit = true;
          this.applyHit(f, foe, f.state);
        }
      }
      // Cancel possible en Spécial ou combo rapide après le coup touché
      if (f.hasHit && f.buffer === 'special' && f.meter >= 100 && !f.airborne && f.state !== 'special') {
        f.buffer = null;
        this.startAttack(f, foe, 'special');
      } else if (f.hasHit && f.stateT >= a.startup + a.active + 0.04 &&
                 (f.buffer === 'punch' || f.buffer === 'kick') && f.comboWindow > 0 && canCancel(f.state, f.buffer === 'kick' ? 'finisher' : 'punch2', f.hasHit)) {
        const nextAct = f.buffer;
        f.buffer = null;
        this.startAttack(f, foe, nextAct);
      } else if (f.stateT >= total) {
        if (!f.hasHit && f.state !== 'special') { f.whiffed = true; setTimeout(() => f.whiffed = false, 450); }
        f.state = 'idle';
        f.setPose(f.airborne ? 'jump' : 'idle');
      }
    } else if (this.phase === 'fight') {
      const back = f.facing > 0 ? input.left : input.right;
      if (f.buffer === 'special' && f.meter >= 100 && !f.airborne) {
        f.buffer = null;
        this.startAttack(f, foe, 'special');
      } else if (f.buffer === 'dash') {
        f.buffer = null;
        const dir = input.left ? -1 : input.right ? 1 : -f.facing;
        this.startDash(f, dir);
      } else if (f.buffer === 'punch' || f.buffer === 'kick') {
        const act = f.buffer;
        f.buffer = null;
        this.startAttack(f, foe, act);
      } else if ((input.block || (back && Math.abs(dist) < 3.4 && foe.busy)) && !f.airborne) {
        f.blocking = true;
        if (!wasBlocking) f.blockStartT = this.time;
        f.state = 'block';
        f.setPose('block');
        f.vx = 0;
      } else {
        if (f.state === 'block') f.state = 'idle';
        let move = 0;
        if (input.left) move -= 1;
        if (input.right) move += 1;
        f.vx = move * f.def.speed;
        if (pressed.has('jump') && !f.airborne) {
          f.vy = 9.0;
          f.airborne = true;
          f.setPose('jump', this.vfx);
          this.vfx.burst(f.x, 0.12, 0xe0b476, 8, 2.0, 5.0);
          if (f === this.p1) this.cb.onEvent('jump');
        }
        if (!f.airborne) {
          f.setPose(move !== 0 ? 'walk' : 'idle');
          if (move !== 0) {
            f.stepDustT -= dt;
            if (f.stepDustT <= 0) {
              f.stepDustT = 0.22;
              this.vfx.burst(f.x - move * 0.25, 0.08, 0xd9a86a, 4, 1.3, 4.0);
            }
          }
        }
        f.state = move !== 0 ? 'walk' : 'idle';
      }
    }

    // Physique verticale & rebond K.O.
    if (f.airborne || f.y > 0) {
      f.vy += WORLD.gravity * dt;
      f.y += f.vy * dt;
      if (f.y <= 0) {
        f.y = 0;
        if (f.state === 'ko' && !f.koBounced && Math.abs(f.vy) > 2.2) {
          f.koBounced = true;
          f.vy = Math.abs(f.vy) * 0.34;
          this.vfx.burst(f.x, 0.15, 0xd9a86a, 18, 3.6);
          this.vfx.ring(f.x, 0.06, 0xf5c542, 0.2, 2.2, 0.28, true);
          this.shake = Math.max(this.shake, 0.32);
        } else {
          f.vy = 0;
          f.airborne = false;
          f.landSquash = 1;
          this.vfx.burst(f.x, 0.12, 0xd9a86a, 8, 1.8);
          if (f === this.p1) this.cb.onEvent('land');
          if (!f.busy) f.setPose('idle');
        }
      }
    }

    f.x += f.vx * dt;
    if (!f.busy && !f.airborne && f.state !== 'walk') f.vx *= 0.8;
    f.x = Math.max(WORLD.minX, Math.min(WORLD.maxX, f.x));

    // Séparation des corps
    const gap = foe.x - f.x;
    if (Math.abs(gap) < 0.95 && Math.abs(foe.y - f.y) < 1.6) {
      const push = (0.95 - Math.abs(gap)) / 2 * Math.sign(gap || 1);
      f.x -= push;
      foe.x += push;
    }
    f.sync(this.time, dt);
  }

  stepAI(dt) {
    this.aiT -= dt;
    const me = this.p2, foe = this.p1, dist = foe.x - me.x, ad = Math.abs(dist);
    if (this.aiT > 0 || this.phase !== 'fight') return;
    this.aiT = this.diff.react * (0.7 + Math.random() * 0.55);
    this.input2 = { left: false, right: false, jump: false, block: false };
    const toward = dist > 0 ? 'right' : 'left';
    const away = dist > 0 ? 'left' : 'right';
    const r = Math.random();

    const brain = decide({ dist, me, foe, profile: this.diff });
    if (brain.punish) { this.pressed2.add(brain.action); return; }
    const spDist = me.def.specialCfg?.idealDist ?? 3.6;
    if (me.meter >= 100 && !me.airborne && ad <= spDist + 1.2 && r < this.diff.special) {
      this.pressed2.add('special');
      return;
    }
    if (foe.busy && ad < 2.6) {
      if (r < this.diff.dash * 0.6 && me.dashCooldown <= 0) {
        this.input2[away] = true;
        this.pressed2.add('dash');
        return;
      }
      if (r < this.diff.block) { this.input2.block = true; return; }
    }
    if (ad > 2.05) {
      this.input2[toward] = true;
      if (r < 0.14) this.pressed2.add('jump');
      else if (r < 0.24 && me.dashCooldown <= 0) this.pressed2.add('dash');
    } else if (ad < 0.9 && r < 0.22) {
      this.input2[away] = true;
    } else if (r < this.diff.aggression) {
      this.pressed2.add(r < this.diff.aggression * 0.6 ? 'punch' : 'kick');
    } else if (r < this.diff.aggression + 0.16) {
      this.input2.block = true;
    } else {
      this.input2[toward] = true;
    }
  }

  endRound(winner) {
    if (this.phase === 'roundEnd' || this.phase === 'matchEnd') return;
    winner.wins++;
    if (winner.hp > 0 && !winner.busy) {
      winner.state = 'victory';
      winner.setPose('idle');
    }
    this.phase = 'roundEnd';
    this.phaseT = 0;
    this.slowmo = 0.26;
    this.slowmoT = 1.15;
    this.camZoomBoost = -1.25;
    this.vfx.setDarken(0.95);
    const timeOut = winner.hp > 0 && this.timer <= 0;
    this.cb.onAnnounce(timeOut ? 'TEMPS !' : 'K.O. !', 'gold');
    this.cb.onEvent('ko');
    this.pushHud();
  }

  nextRoundOrEnd() {
    const winner = this.p1.wins >= 2 ? this.p1 : this.p2.wins >= 2 ? this.p2 : null;
    if (winner) {
      this.phase = 'matchEnd';
      this.cb.onEnd(winner === this.p1 ? this.opts.p1 : this.opts.p2, winner === this.p1, this.stats);
      return;
    }
    this.round++;
    this.p1.reset();
    this.p2.reset();
    this.timer = this.opts.roundTime;
    this.specialFX.forEach(s => s.mesh && this.scene.remove(s.mesh));
    this.specialFX = [];
    this.phase = 'intro';
    this.phaseT = 0;
    this.cb.onAnnounce('MANCHE ' + this.round, 'gold');
    this.cb.onEvent('round');
    this.pushHud();
  }

  pushHud() {
    this.cb.onHud({
      hp1: this.p1.hp / this.p1.maxHp,
      hp2: this.p2.hp / this.p2.maxHp,
      meter1: this.p1.meter,
      meter2: this.p2.meter,
      wins1: this.p1.wins,
      wins2: this.p2.wins,
      timer: Math.ceil(this.timer),
      combo1: this.p1.comboCount,
      combo1Frac: this.p1.comboExpire / 1.45,
      combo2: this.p2.comboCount,
      combo2Frac: this.p2.comboExpire / 1.45,
    });
  }

  stepSim(dt) {
  }

  loop(now) {
    if (this.destroyed) return;
    requestAnimationFrame(this.loop);
    let dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    if (this.paused) { this.renderer.render(this.scene, this.camera); return; }

    // Phase 1 : simulation à pas fixe 60 ticks/s, rendu indépendant.
    let scale = 1;
    if (this.hitstop > 0) { this.hitstop -= dt; scale = 0.04; }
    if (this.slowmoT > 0) { this.slowmoT -= dt; scale *= this.slowmo; if (this.slowmoT <= 0) this.slowmo = 1; }
    const ticks = this.clock.advance(dt * scale);
    for (let i = 0; i < ticks; i++) this.stepSim(TICK);
    // Phase 7 : qualité adaptative + mode éco (rendu 30 FPS, simulation inchangée)
    const lvl = this.quality.sample(dt);
    if (lvl !== this._qLvl) { this._qLvl = lvl;
      this.renderer.setPixelRatio(this.quality.ratio(devicePixelRatio, matchMedia('(pointer: coarse)').matches)); }
    this.frameCount++;
    if (this.eco && this.frameCount % 2 === 1) return;

    // Poussière ambiante de l'arène
    const N = 220, pos = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 24;
      pos[i * 3 + 1] = Math.random() * 6.8;
      pos[i * 3 + 2] = -6 + Math.random() * 8;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.dust = new THREE.Points(geo, new THREE.PointsMaterial({
      color: theme.dustColor ?? 0xffd9a0,
      size: 0.06, transparent: true, opacity: 0.55, depthWrite: false,
    }));
    this.scene.add(this.dust);
  }

  press(action, player = 1) {
    if (player === 2) this.pressed2.add(action);
    else this.pressed1.add(action);
  }
  setHeld(action, on, player = 1) {
    const inp = player === 2 ? this.input2 : this.input1;
    if (action in inp) inp[action] = on;
  }
  setPaused(p) { this.paused = p; this.last = performance.now(); }

  resize() {
    const w = this.canvas.clientWidth || innerWidth;
    const h = this.canvas.clientHeight || innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camZ = this.camera.aspect < 1 ? 13.0 : this.camera.aspect < 1.5 ? 10.2 : 8.5;
    this.camera.updateProjectionMatrix();
  }

  destroy() {
    this.destroyed = true;
    this.scene.traverse(o => {
      o.geometry?.dispose?.();
      if (o.material) { o.material.map?.dispose?.(); o.material.dispose?.(); }
    });
    this.renderer.dispose();
  }

  worldToScreen(wx, wy) {
    const w = this.canvas.clientWidth || innerWidth;
    const h = this.canvas.clientHeight || innerHeight;
    this.projVec.set(wx, wy, 0.3).project(this.camera);
    return {
      x: (this.projVec.x * 0.5 + 0.5) * w,
      y: (-this.projVec.y * 0.5 + 0.5) * h,
    };
  }

  spawnText(wx, wy, text, kind = 'normal') {
    if (!this.cb.onFloatText) return;
    const p = this.worldToScreen(wx, wy);
    this.cb.onFloatText(p.x, p.y, text, kind);
  }

  startAttack(f, foe, kind) {
    if (this.phase !== 'fight') return;
    if (kind === 'special') {
      if (f.meter < 100 || f.airborne) return;
      f.meter = 0;
      if (f === this.p1) this.stats.specials++;
      this.cb.onSpecial(f.def);
      this.cb.onEvent('special', f.def.id);
      this.slowmo = 0.28;
      this.slowmoT = 0.42;
      this.camZoomBoost = -1.1;
      f.state = 'special';
      f.stateT = 0;
      f.attack = ATTACKS.special;
      f.attackKind = 'special';
      f.hasHit = false;
      f.setPose('special', this.vfx, f.def.color);
      return;
    }

    // Combo automatique : punch -> punch2 -> finisher
    let actual = kind;
    if (f.airborne) {
      actual = 'airKick';
    } else if (kind === 'punch' && f.comboWindow > 0 && f.comboStep === 1) {
      actual = 'punch2';
    } else if ((kind === 'kick' || kind === 'punch') && f.comboWindow > 0 && f.comboStep >= 2) {
      actual = 'finisher';
    }

    f.state = actual;
    f.stateT = 0;
    f.attack = ATTACKS[actual];
    f.attackKind = actual;
    f.hasHit = false;
    const pose = (actual === 'punch2') ? 'punch' : (actual === 'finisher' || actual === 'airKick') ? 'kick' : actual;
    f.setPose(pose, this.vfx, f.def.color);
    this.cb.onEvent('whoosh');

    if (!f.airborne) {
      f.vx = f.facing * (actual === 'finisher' ? 2.4 : actual === 'kick' ? 1.4 : 0.9);
    } else {
      f.vx = f.facing * 3.8;
      f.vy = Math.min(f.vy, -2.5);
    }

    // Ruban 3D d'arc de frappe dès l'amorce
    const rY = f.airborne ? f.y + 1.5 : 1.95;
    const rCol = ATTACKS[actual].color;
    const rRad = actual === 'finisher' ? 1.55 : actual === 'kick' ? 1.4 : 1.15;
    this.vfx.slashRibbon(f.x + f.facing * 0.45, rY, f.facing, rCol, rRad, actual === 'finisher' ? 0.34 : 0.24, -1.0, 1.15, 0.22);
  }

  startDash(f, dir) {
    if (f.busy || f.airborne || f.dashCooldown > 0 || this.phase !== 'fight') return;
    f.state = 'dash';
    f.stateT = 0;
    f.dashDir = dir;
    f.invulnT = 0.20;
    f.dashCooldown = 0.55;
    f.vx = dir * 10.5;
    f.setPose(dir === f.facing ? 'walk' : 'block', this.vfx, 0x9fd8ff);
    this.vfx.burst(f.x, 0.2, 0xe8c38e, 10, 2.8, 5.0);
    this.cb.onEvent('dash');
  }

  applyHit(att, def, kind) {
    if (def.invulnT > 0) {
      this.spawnText(def.x, def.y + 2.4, 'ESQUIVE !', 'parry');
      return;
    }

    const atk = ATTACKS[kind] || ATTACKS.punch;
    const blocked = def.blocking && !def.airborne && def.state !== 'hurt';

    // Parade parfaite (fenêtre 0.18s)
    if (blocked && (this.time - def.blockStartT) <= 0.18) {
      def.meter = Math.min(100, def.meter + 18);
      def.critReady = true;
      att.stunT = 0.48;
      att.vx = -att.facing * 2.8;
      this.hitstop = 0.11;
      this.shake = Math.max(this.shake, 0.3);
      def.chromatic = 0.018;
      this.vfx.ring(def.x + def.facing * 0.4, 1.9, 0x7be0ff, 0.25, 2.6, 0.32);
      this.vfx.burst(def.x + def.facing * 0.4, 1.9, 0x9be8ff, 26, 5.2, 4.0);
      this.spawnText(def.x, 2.6, 'PARADE !', 'parry');
      this.cb.onEvent('parry');
      if (def === this.p1) this.stats.parries++;
      this.pushHud();
      return;
    }

    const res = resolveHit({ move: MOVES[kind] || MOVES.punch,
      attacker: { power: att.def.power * (att === this.p2 ? this.diff.dmgMul : 1) },
      defender: def, blocked, comboCount: att.comboCount });
    let dmg = res.dmg;
    let isCrit = false;
    if (!blocked && att.critReady) {
      dmg *= 1.35;
      att.critReady = false;
      isCrit = true;
    }

    const roundDmg = Math.max(1, Math.round(dmg));
    def.hp = Math.max(0, def.hp - dmg);
    att.meter = Math.min(100, att.meter + atk.meter);
    def.meter = Math.min(100, def.meter + dmg * 0.55);
    def.vx = att.facing * atk.push * (blocked ? 0.55 : 1);
    def.flash = blocked ? 0.05 : 0.11;
    if (isCrit || kind === 'finisher') def.chromatic = 0.022;

    const hx = (att.x + def.x) / 2, hy = 2.0 + def.y;
    this.vfx.burst(hx, hy, blocked ? 0x9fd8ff : isCrit ? 0xff4e4e : atk.color, blocked ? 14 : 24, blocked ? 3.2 : 4.8);
    if (!blocked) this.vfx.ring(hx, hy, isCrit ? 0xff5a4e : atk.color, 0.18, 1.7, 0.22);

    this.shake = Math.max(this.shake, blocked ? 0.1 : isCrit ? 0.42 : atk.shake);
    this.hitstop = blocked ? 0.03 : isCrit ? 0.1 : atk.hitstop;
    this.cb.onEvent(blocked ? 'block' : isCrit ? 'crit' : kind);

    if (blocked) {
      def.stunT = Math.max(def.stunT, res.blockstun);
      this.spawnText(def.x, def.y + 2.3, 'GARDE', 'block');
    } else {
      // Progression combo
      att.comboStep = kind === 'punch' ? 1 : kind === 'punch2' ? 2 : 0;
      att.comboWindow = kind === 'finisher' ? 0 : 0.48;
      att.comboCount++;
      att.comboExpire = 1.45;
      if (att === this.p1 && att.comboCount > this.stats.maxCombo) this.stats.maxCombo = att.comboCount;
      if (att.comboCount >= 2) this.cb.onEvent('combo', att.comboCount);

      this.spawnText(def.x, def.y + 2.4, isCrit ? `-${roundDmg} CRITIQUE!` : `-${roundDmg}`, isCrit ? 'crit' : 'normal');
      def.state = def.hp <= 0 ? 'ko' : 'hurt';
      def.stateT = 0;
      def.stunT = Math.max(def.stunT, res.hitstun);
      def.juggleCount = res.juggle;
      if (res.launch && def.hp > 0) { def.vy = res.launch; def.airborne = true; }
      if (res.counter) this.spawnText(def.x, def.y + 2.9, 'COUNTER !', 'crit');
      if (res.whiffPunish) this.spawnText(def.x, def.y + 2.9, 'PUNITION !', 'crit');
      def.setPose(def.hp <= 0 ? 'ko' : 'hurt', this.vfx, 0xff5a4e);
      if (def.hp <= 0) {
        def.vy = 5.2;
        def.vx = att.facing * 5.8;
        def.airborne = true;
        this.endRound(att);
      }
    }
    this.pushHud();
  }

  applySpecialHit(att, def, cfg) {
    if (def.invulnT > 0) {
      this.spawnText(def.x, def.y + 2.4, 'ESQUIVE !', 'parry');
      return;
    }
    const blocked = def.blocking && !def.airborne && def.state !== 'hurt';
    let dmg = cfg.dmg * att.def.power * (att === this.p2 ? this.diff.dmgMul : 1);
    if (blocked) dmg *= (cfg.pierce ?? 0.2);

    const roundDmg = Math.max(1, Math.round(dmg));
    def.hp = Math.max(0, def.hp - dmg);
    def.vx = att.facing * cfg.push * (blocked ? 0.6 : 1);
    if (cfg.launch && !blocked) {
      def.vy = cfg.launch;
      def.airborne = true;
    }
    def.flash = 0.14;
    def.chromatic = 0.028;

    const hx = (att.x + def.x) / 2, hy = 1.9 + def.y;
    this.vfx.burst(hx, hy, att.def.color, 36, 6.4);
    this.vfx.ring(hx, hy, att.def.color, 0.3, 2.8, 0.32);
    this.shake = Math.max(this.shake, 0.48);
    this.hitstop = 0.09;
    this.cb.onEvent(blocked ? 'block' : 'kick');

    if (!blocked) {
      att.comboCount++;
      att.comboExpire = 1.45;
      if (att === this.p1 && att.comboCount > this.stats.maxCombo) this.stats.maxCombo = att.comboCount;
      this.spawnText(def.x, def.y + 2.5, `-${roundDmg} !`, 'crit');
      def.state = def.hp <= 0 ? 'ko' : 'hurt';
      def.stateT = 0;
      def.setPose(def.hp <= 0 ? 'ko' : 'hurt', this.vfx, att.def.color);
      if (def.hp <= 0) {
        def.vy = 5.8;
        def.vx = att.facing * 6.4;
        def.airborne = true;
        this.endRound(att);
      }
    } else {
      this.spawnText(def.x, def.y + 2.3, `-${roundDmg} PERCÉ`, 'block');
    }
    this.pushHud();
  }

  stepFighter(f, foe, input, pressed, dt) {
    f.stateT += dt;
    f.flash = Math.max(0, f.flash - dt);
    f.chromatic = Math.max(0, f.chromatic - dt * 0.16);
    f.invulnT = Math.max(0, f.invulnT - dt);
    f.dashCooldown = Math.max(0, f.dashCooldown - dt);
    f.comboWindow = Math.max(0, f.comboWindow - dt);
    f.stunT = Math.max(0, f.stunT - dt);
    if (f.comboExpire > 0) {
      f.comboExpire -= dt;
      if (f.comboExpire <= 0) f.comboCount = 0;
    }

    // Buffer d'entrée 0.22s pour combos ultra fluides sur mobile
    for (const act of ['special', 'kick', 'punch', 'dash']) {
      if (pressed.has(act)) { f.inputBuffer.push(act); break; }
    }
    f.inputBuffer.step();
    f.buffer = f.inputBuffer.peek();
    if (f.buffer && (f.state === 'idle' || f.state === 'walk' || f.hasHit)) f.inputBuffer.consume(f.buffer);

    const dist = foe.x - f.x;
    if (!f.busy && this.phase === 'fight') f.facing = dist >= 0 ? 1 : -1;
    const wasBlocking = f.blocking;
    f.blocking = false;

    if (f.state === 'ko') {
      f.vx *= (1 - dt * 2.5);
    } else if (f.state === 'victory') {
      f.vx *= 0.85;
    } else if (f.stunT > 0) {
      f.state = 'hurt';
      f.setPose('hurt');
      f.vx *= 0.88;
    } else if (f.state === 'dash') {
      if (Math.random() < 0.55) {
        this.vfx.ghost(f.textures[f.pose], f.x, f.y, f.mesh.scale.x, f.mesh.scale.y, 0x9fd8ff, f.dashDir * 0.22, 0.14, 0.32);
      }
      if (f.stateT >= 0.22) {
        f.state = 'idle';
        f.setPose('idle');
      }
    } else if (f.state === 'hurt') {
      if (f.stateT > 0.32) { f.state = 'idle'; f.setPose('idle'); }
    } else if (['punch', 'punch2', 'kick', 'finisher', 'airKick', 'special'].includes(f.state)) {
      const a = f.attack;
      const total = a.startup + a.active + a.recover;
      if (f.state === 'special' && !f.hasHit && f.stateT >= a.startup) {
        f.hasHit = true;
        launchSpecial(this, f, foe);
      } else if (f.state !== 'special' && !f.hasHit &&
                 f.stateT >= a.startup && f.stateT <= a.startup + a.active) {
        const inRange = attackConnects(f, foe, MOVES[f.state] || MOVES.punch);
        if (inRange) {
          f.hasHit = true;
          this.applyHit(f, foe, f.state);
        }
      }
      // Cancel possible en Spécial ou combo rapide après le coup touché
      if (f.hasHit && f.buffer === 'special' && f.meter >= 100 && !f.airborne && f.state !== 'special') {
        f.buffer = null;
        this.startAttack(f, foe, 'special');
      } else if (f.hasHit && f.stateT >= a.startup + a.active + 0.04 &&
                 (f.buffer === 'punch' || f.buffer === 'kick') && f.comboWindow > 0 && canCancel(f.state, f.buffer === 'kick' ? 'finisher' : 'punch2', f.hasHit)) {
        const nextAct = f.buffer;
        f.buffer = null;
        this.startAttack(f, foe, nextAct);
      } else if (f.stateT >= total) {
        if (!f.hasHit && f.state !== 'special') { f.whiffed = true; setTimeout(() => f.whiffed = false, 450); }
        f.state = 'idle';
        f.setPose(f.airborne ? 'jump' : 'idle');
      }
    } else if (this.phase === 'fight') {
      const back = f.facing > 0 ? input.left : input.right;
      if (f.buffer === 'special' && f.meter >= 100 && !f.airborne) {
        f.buffer = null;
        this.startAttack(f, foe, 'special');
      } else if (f.buffer === 'dash') {
        f.buffer = null;
        const dir = input.left ? -1 : input.right ? 1 : -f.facing;
        this.startDash(f, dir);
      } else if (f.buffer === 'punch' || f.buffer === 'kick') {
        const act = f.buffer;
        f.buffer = null;
        this.startAttack(f, foe, act);
      } else if ((input.block || (back && Math.abs(dist) < 3.4 && foe.busy)) && !f.airborne) {
        f.blocking = true;
        if (!wasBlocking) f.blockStartT = this.time;
        f.state = 'block';
        f.setPose('block');
        f.vx = 0;
      } else {
        if (f.state === 'block') f.state = 'idle';
        let move = 0;
        if (input.left) move -= 1;
        if (input.right) move += 1;
        f.vx = move * f.def.speed;
        if (pressed.has('jump') && !f.airborne) {
          f.vy = 9.0;
          f.airborne = true;
          f.setPose('jump', this.vfx);
          this.vfx.burst(f.x, 0.12, 0xe0b476, 8, 2.0, 5.0);
          if (f === this.p1) this.cb.onEvent('jump');
        }
        if (!f.airborne) {
          f.setPose(move !== 0 ? 'walk' : 'idle');
          if (move !== 0) {
            f.stepDustT -= dt;
            if (f.stepDustT <= 0) {
              f.stepDustT = 0.22;
              this.vfx.burst(f.x - move * 0.25, 0.08, 0xd9a86a, 4, 1.3, 4.0);
            }
          }
        }
        f.state = move !== 0 ? 'walk' : 'idle';
      }
    }

    // Physique verticale & rebond K.O.
    if (f.airborne || f.y > 0) {
      f.vy += WORLD.gravity * dt;
      f.y += f.vy * dt;
      if (f.y <= 0) {
        f.y = 0;
        if (f.state === 'ko' && !f.koBounced && Math.abs(f.vy) > 2.2) {
          f.koBounced = true;
          f.vy = Math.abs(f.vy) * 0.34;
          this.vfx.burst(f.x, 0.15, 0xd9a86a, 18, 3.6);
          this.vfx.ring(f.x, 0.06, 0xf5c542, 0.2, 2.2, 0.28, true);
          this.shake = Math.max(this.shake, 0.32);
        } else {
          f.vy = 0;
          f.airborne = false;
          f.landSquash = 1;
          this.vfx.burst(f.x, 0.12, 0xd9a86a, 8, 1.8);
          if (f === this.p1) this.cb.onEvent('land');
          if (!f.busy) f.setPose('idle');
        }
      }
    }

    f.x += f.vx * dt;
    if (!f.busy && !f.airborne && f.state !== 'walk') f.vx *= 0.8;
    f.x = Math.max(WORLD.minX, Math.min(WORLD.maxX, f.x));

    // Séparation des corps
    const gap = foe.x - f.x;
    if (Math.abs(gap) < 0.95 && Math.abs(foe.y - f.y) < 1.6) {
      const push = (0.95 - Math.abs(gap)) / 2 * Math.sign(gap || 1);
      f.x -= push;
      foe.x += push;
    }
    f.sync(this.time, dt);
  }

  stepAI(dt) {
    this.aiT -= dt;
    const me = this.p2, foe = this.p1, dist = foe.x - me.x, ad = Math.abs(dist);
    if (this.aiT > 0 || this.phase !== 'fight') return;
    this.aiT = this.diff.react * (0.7 + Math.random() * 0.55);
    this.input2 = { left: false, right: false, jump: false, block: false };
    const toward = dist > 0 ? 'right' : 'left';
    const away = dist > 0 ? 'left' : 'right';
    const r = Math.random();

    const brain = decide({ dist, me, foe, profile: this.diff });
    if (brain.punish) { this.pressed2.add(brain.action); return; }
    const spDist = me.def.specialCfg?.idealDist ?? 3.6;
    if (me.meter >= 100 && !me.airborne && ad <= spDist + 1.2 && r < this.diff.special) {
      this.pressed2.add('special');
      return;
    }
    if (foe.busy && ad < 2.6) {
      if (r < this.diff.dash * 0.6 && me.dashCooldown <= 0) {
        this.input2[away] = true;
        this.pressed2.add('dash');
        return;
      }
      if (r < this.diff.block) { this.input2.block = true; return; }
    }
    if (ad > 2.05) {
      this.input2[toward] = true;
      if (r < 0.14) this.pressed2.add('jump');
      else if (r < 0.24 && me.dashCooldown <= 0) this.pressed2.add('dash');
    } else if (ad < 0.9 && r < 0.22) {
      this.input2[away] = true;
    } else if (r < this.diff.aggression) {
      this.pressed2.add(r < this.diff.aggression * 0.6 ? 'punch' : 'kick');
    } else if (r < this.diff.aggression + 0.16) {
      this.input2.block = true;
    } else {
      this.input2[toward] = true;
    }
  }

  endRound(winner) {
    if (this.phase === 'roundEnd' || this.phase === 'matchEnd') return;
    winner.wins++;
    if (winner.hp > 0 && !winner.busy) {
      winner.state = 'victory';
      winner.setPose('idle');
    }
    this.phase = 'roundEnd';
    this.phaseT = 0;
    this.slowmo = 0.26;
    this.slowmoT = 1.15;
    this.camZoomBoost = -1.25;
    this.vfx.setDarken(0.95);
    const timeOut = winner.hp > 0 && this.timer <= 0;
    this.cb.onAnnounce(timeOut ? 'TEMPS !' : 'K.O. !', 'gold');
    this.cb.onEvent('ko');
    this.pushHud();
  }

  nextRoundOrEnd() {
    const winner = this.p1.wins >= 2 ? this.p1 : this.p2.wins >= 2 ? this.p2 : null;
    if (winner) {
      this.phase = 'matchEnd';
      this.cb.onEnd(winner === this.p1 ? this.opts.p1 : this.opts.p2, winner === this.p1, this.stats);
      return;
    }
    this.round++;
    this.p1.reset();
    this.p2.reset();
    this.timer = this.opts.roundTime;
    this.specialFX.forEach(s => s.mesh && this.scene.remove(s.mesh));
    this.specialFX = [];
    this.phase = 'intro';
    this.phaseT = 0;
    this.cb.onAnnounce('MANCHE ' + this.round, 'gold');
    this.cb.onEvent('round');
    this.pushHud();
  }

  pushHud() {
    this.cb.onHud({
      hp1: this.p1.hp / this.p1.maxHp,
      hp2: this.p2.hp / this.p2.maxHp,
      meter1: this.p1.meter,
      meter2: this.p2.meter,
      wins1: this.p1.wins,
      wins2: this.p2.wins,
      timer: Math.ceil(this.timer),
      combo1: this.p1.comboCount,
      combo1Frac: this.p1.comboExpire / 1.45,
      combo2: this.p2.comboCount,
      combo2Frac: this.p2.comboExpire / 1.45,
    });
  }

  loop(now) {
    if (this.destroyed) return;
    requestAnimationFrame(this.loop);
    let dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    if (this.paused) { this.renderer.render(this.scene, this.camera); return; }

    // Hitstop : fige le combat mais laisse les secousses et la caméra respirer
    let simDt = dt;
    if (this.hitstop > 0) {
      this.hitstop -= dt;
      simDt = dt * 0.04;
    }
    if (this.slowmoT > 0) {
      this.slowmoT -= dt;
      simDt *= this.slowmo;
      if (this.slowmoT <= 0) this.slowmo = 1;
    }

    this.time += simDt;
    this.phaseT += simDt;

    if (this.phase === 'intro' && this.phaseT > 1.2) {
      this.phase = 'fight';
      this.phaseT = 0;
      this.cb.onAnnounce('COMBATTEZ !', 'fire');
      this.cb.onEvent('fight');
    } else if (this.phase === 'roundEnd' && this.phaseT > 2.2) {
      this.nextRoundOrEnd();
    }

    if (this.phase === 'fight') {
      this.timer -= simDt;
      if (this.timer <= 0) {
        this.timer = 0;
        this.endRound(this.p1.hp >= this.p2.hp ? this.p1 : this.p2);
      }
      this.pushHud();
    }

    if (this.mode !== '2p') this.stepAI(simDt);
    this.stepFighter(this.p1, this.p2, this.input1, this.pressed1, simDt);
    this.stepFighter(this.p2, this.p1, this.input2, this.pressed2, simDt);
    this.pressed1.clear();
    this.pressed2.clear();

    stepSpecials(this, simDt);
    this.vfx.step(simDt, this.time);
    this.cb.onTick?.(dt);

    // Poussière ambiante
    this.dust.rotation.y = Math.sin(this.time * 0.06) * 0.05;
    this.dust.position.y = Math.sin(this.time * 0.45) * 0.14;

    // Caméra dynamique + zoom punchy sur spécial / K.O.
    const midX = (this.p1.x + this.p2.x) / 2;
    const spread = Math.abs(this.p2.x - this.p1.x);
    this.shake = Math.max(0, this.shake - dt * 1.9);
    this.camZoomBoost += (0 - this.camZoomBoost) * Math.min(1, dt * 4.5);
    const shX = (Math.random() - 0.5) * this.shake * 0.55;
    const shY = (Math.random() - 0.5) * this.shake * 0.38;

    const cam = cameraTarget(this.p1, this.p2, this.camera.aspect, this.reducedMotion);
    const shakeAmp = this.reducedMotion ? 0.25 : 1;
    this.camera.position.x += ((cam.x + shX * shakeAmp) - this.camera.position.x) * 0.09;
    this.camera.position.y += ((cam.y + shY * shakeAmp) - this.camera.position.y) * 0.1;
    this.camera.position.z += ((cam.z + this.camZoomBoost) - this.camera.position.z) * 0.07;
    this.camera.lookAt(cam.lookX, cam.lookY, 0);
    if (this.far) this.far.position.x = midX * 0.08;

    this.renderer.render(this.scene, this.camera);
  }
}
