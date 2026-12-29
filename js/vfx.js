// Gestionnaire VFX 3D optimisé mobile (pools fixes, zéro allocation par frame).
// Particules multicolores douces, rubans d'énergie 3D courbes, ondes de choc,
// images-fantômes de vitesse et shader d'atmosphère des arènes.

import * as THREE from 'three';

function makeRadialTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 2, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.35, 'rgba(255,255,255,0.85)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const ARENA_VERT = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const ARENA_FRAG = `
  uniform sampler2D uMap;
  uniform float uTime;
  uniform float uHeat;
  uniform float uSunDir;
  uniform float uDarken;
  uniform vec3 uSunColor;
  varying vec2 vUv;

  void main() {
    // Ondulation de chaleur subtile dans la moitié basse du décor
    float heatMask = smoothstep(0.55, 0.05, vUv.y) * uHeat;
    vec2 uv = vUv;
    uv.x += sin(vUv.y * 28.0 - uTime * 3.8) * 0.0022 * heatMask;
    uv.y += cos(vUv.x * 22.0 + uTime * 2.6) * 0.0014 * heatMask;

    vec4 col = texture2D(uMap, clamp(uv, 0.002, 0.998));

    // Rayons solaires diagonaux doux et mobiles
    float diag = vUv.x * uSunDir + vUv.y * 0.85;
    float ray1 = pow(max(0.0, sin(diag * 7.5 - uTime * 0.35)), 5.0);
    float ray2 = pow(max(0.0, sin(diag * 13.0 + uTime * 0.22)), 6.0);
    float rayMask = smoothstep(0.15, 0.95, vUv.y);
    col.rgb += uSunColor * (ray1 * 0.09 + ray2 * 0.05) * rayMask;

    // Vignette douce sur les bords
    vec2 d = vUv - 0.5;
    float vig = 1.0 - dot(d, d) * 0.42;
    col.rgb *= vig;

    // Assombrissement dramatique lors d'un spécial ou K.O.
    col.rgb *= (1.0 - uDarken * 0.62);

    gl_FragColor = vec4(col.rgb, 1.0);
  }
`;

const GHOST_VERT = `
  uniform float uTilt;
  varying vec2 vUv;
  void main() {
    vUv = uv;
    vec3 p = position;
    p.x += p.y * uTilt;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }
`;

const GHOST_FRAG = `
  uniform sampler2D uMap;
  uniform vec3 uColor;
  uniform float uOpacity;
  varying vec2 vUv;
  void main() {
    vec4 tex = texture2D(uMap, vUv);
    if (tex.a < 0.05) discard;
    vec3 rgb = mix(tex.rgb, uColor, 0.72);
    gl_FragColor = vec4(rgb, tex.a * uOpacity);
  }
`;

export class VFXManager {
  constructor(scene) {
    this.scene = scene;
    this.tmpColor = new THREE.Color();
    this.darken = 0;
    this.arenaMat = null;

    this._initParticles();
    this._initRings();
    this._initRibbons();
    this._initGhosts();
  }

  buildArenaBackdrop(bgTex, theme) {
    this.arenaMat = new THREE.ShaderMaterial({
      uniforms: {
        uMap: { value: bgTex },
        uTime: { value: 0 },
        uHeat: { value: theme.heat ?? 0.65 },
        uSunDir: { value: theme.sunDir ?? 0.6 },
        uDarken: { value: 0 },
        uSunColor: { value: new THREE.Color(theme.sunColor ?? 0xffcf70) },
      },
      vertexShader: ARENA_VERT,
      fragmentShader: ARENA_FRAG,
      depthWrite: false,
    });
    const bg = new THREE.Mesh(new THREE.PlaneGeometry(54, 30.4), this.arenaMat);
    bg.position.set(0, 5.2, -13.5);
    bg.renderOrder = 0;
    this.scene.add(bg);
    return bg;
  }

  _initParticles() {
    this.pMax = 280;
    this.pIdx = 0;
    this.pPos = new Float32Array(this.pMax * 3);
    this.pVel = new Float32Array(this.pMax * 3);
    this.pCol = new Float32Array(this.pMax * 3);
    this.pLife = new Float32Array(this.pMax);
    this.pMaxLife = new Float32Array(this.pMax);

    for (let i = 0; i < this.pMax; i++) this.pPos[i * 3 + 1] = -60;

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pPos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(this.pCol, 3));

    this.points = new THREE.Points(geo, new THREE.PointsMaterial({
      size: 0.28,
      map: makeRadialTexture(),
      vertexColors: true,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }));
    this.points.renderOrder = 22;
    this.points.frustumCulled = false;
    this.scene.add(this.points);
  }

  burst(x, y, colorHex, n = 20, speed = 4.2, grav = 9.0, z = 0.4) {
    this.tmpColor.set(colorHex);
    for (let k = 0; k < n; k++) {
      const i = this.pIdx = (this.pIdx + 1) % this.pMax;
      const a = Math.random() * Math.PI * 2;
      const s = speed * (0.3 + Math.random() * 0.9);
      this.pPos[i * 3] = x + (Math.random() - 0.5) * 0.22;
      this.pPos[i * 3 + 1] = y + (Math.random() - 0.5) * 0.22;
      this.pPos[i * 3 + 2] = z + (Math.random() - 0.5) * 0.25;
      this.pVel[i * 3] = Math.cos(a) * s;
      this.pVel[i * 3 + 1] = Math.sin(a) * s + (grav > 0 ? 1.5 : 0);
      this.pVel[i * 3 + 2] = grav; // réutilise slot z pour la gravité par particule
      const bright = 0.8 + Math.random() * 0.4;
      this.pCol[i * 3] = this.tmpColor.r * bright;
      this.pCol[i * 3 + 1] = this.tmpColor.g * bright;
      this.pCol[i * 3 + 2] = this.tmpColor.b * bright;
      const life = 0.35 + Math.random() * 0.38;
      this.pLife[i] = life;
      this.pMaxLife[i] = life;
    }
  }

  _initRings() {
    this.rings = [];
    const geo = new THREE.RingGeometry(0.74, 1.0, 28);
    for (let i = 0; i < 12; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xffffff, transparent: true, opacity: 0,
        side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.visible = false;
      mesh.renderOrder = 18;
      this.scene.add(mesh);
      this.rings.push({ mesh, life: 0, maxLife: 0.3, s0: 0.2, s1: 2.2 });
    }
    this.ringIdx = 0;
  }

  ring(x, y, colorHex, s0 = 0.2, s1 = 2.0, dur = 0.28, ground = false) {
    const r = this.rings[this.ringIdx];
    this.ringIdx = (this.ringIdx + 1) % this.rings.length;
    r.mesh.position.set(x, y, ground ? 0.05 : 0.45);
    r.mesh.rotation.set(ground ? -Math.PI / 2 : 0, 0, Math.random() * Math.PI);
    r.mesh.material.color.set(colorHex);
    r.mesh.material.opacity = 0.9;
    r.mesh.scale.setScalar(s0);
    r.mesh.visible = true;
    r.s0 = s0; r.s1 = s1; r.life = dur; r.maxLife = dur;
  }

  _initRibbons() {
    this.ribbons = [];
    const SEGS = 14;
    for (let i = 0; i < 8; i++) {
      const verts = new Float32Array((SEGS + 1) * 2 * 3);
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(verts, 3));
      const idx = [];
      for (let s = 0; s < SEGS; s++) {
        const a = s * 2, b = a + 1, c = a + 2, d = a + 3;
        idx.push(a, b, c, b, d, c);
      }
      geo.setIndex(idx);
      const mat = new THREE.MeshBasicMaterial({
        color: 0xffd260, transparent: true, opacity: 0,
        side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.visible = false;
      mesh.frustumCulled = false;
      mesh.renderOrder = 19;
      this.scene.add(mesh);
      this.ribbons.push({
        mesh, verts, segs: SEGS, life: 0, maxLife: 0.22,
        x: 0, y: 0, radius: 1.2, width: 0.26, a0: 0, a1: Math.PI, dir: 1,
      });
    }
    this.ribbonIdx = 0;
  }

  // Ruban d'arc de frappe 3D effilé
  slashRibbon(x, y, dir, colorHex, radius = 1.25, width = 0.28, a0 = -0.9, a1 = 1.15, dur = 0.2) {
    const rb = this.ribbons[this.ribbonIdx];
    this.ribbonIdx = (this.ribbonIdx + 1) % this.ribbons.length;
    rb.x = x; rb.y = y; rb.dir = dir;
    rb.radius = radius; rb.width = width;
    rb.a0 = a0; rb.a1 = a1;
    rb.life = dur; rb.maxLife = dur;
    rb.mesh.material.color.set(colorHex);
    rb.mesh.material.opacity = 0.92;
    rb.mesh.visible = true;
    this._updateRibbonGeo(rb, 1);
  }

  _updateRibbonGeo(rb, prog) {
    const { segs, verts, x, y, radius, width, a0, a1, dir } = rb;
    const sweep = a0 + (a1 - a0) * Math.min(1, (1 - prog) * 2.2 + 0.35);
    for (let s = 0; s <= segs; s++) {
      const t = s / segs;
      const ang = a0 + (sweep - a0) * t;
      const taper = Math.sin(t * Math.PI) * width * prog;
      const rIn = radius - taper * 0.5;
      const rOut = radius + taper * 0.5;
      const cx = Math.cos(ang) * dir;
      const sy = Math.sin(ang);
      const i6 = s * 6;
      verts[i6]     = x + cx * rIn;
      verts[i6 + 1] = y + sy * rIn;
      verts[i6 + 2] = 0.45;
      verts[i6 + 3] = x + cx * rOut;
      verts[i6 + 4] = y + sy * rOut;
      verts[i6 + 5] = 0.52;
    }
    rb.mesh.geometry.attributes.position.needsUpdate = true;
  }

  _initGhosts() {
    this.ghosts = [];
    const geo = new THREE.PlaneGeometry(1, 1);
    geo.translate(0, 0.5, 0);
    for (let i = 0; i < 14; i++) {
      const mat = new THREE.ShaderMaterial({
        uniforms: {
          uMap: { value: null },
          uColor: { value: new THREE.Color(0xf5c542) },
          uOpacity: { value: 0 },
          uTilt: { value: 0 },
        },
        vertexShader: GHOST_VERT,
        fragmentShader: GHOST_FRAG,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.visible = false;
      mesh.renderOrder = 8;
      this.scene.add(mesh);
      this.ghosts.push({ mesh, mat, life: 0, maxLife: 0.2, startOpacity: 0.5 });
    }
    this.ghostIdx = 0;
  }

  ghost(tex, x, y, sx, sy, colorHex, tilt = 0, dur = 0.18, opacity = 0.52) {
    if (!tex) return;
    const g = this.ghosts[this.ghostIdx];
    this.ghostIdx = (this.ghostIdx + 1) % this.ghosts.length;
    g.mat.uniforms.uMap.value = tex;
    g.mat.uniforms.uColor.value.set(colorHex);
    g.mat.uniforms.uOpacity.value = opacity;
    g.mat.uniforms.uTilt.value = tilt;
    g.mesh.position.set(x, y, -0.06);
    g.mesh.scale.set(sx, sy, 1);
    g.mesh.visible = true;
    g.life = dur;
    g.maxLife = dur;
    g.startOpacity = opacity;
  }

  setDarken(v) {
    this.darken = Math.max(this.darken, v);
  }

  step(dt, time) {
    if (this.arenaMat) {
      this.arenaMat.uniforms.uTime.value = time;
      this.darken = Math.max(0, this.darken - dt * 1.4);
      this.arenaMat.uniforms.uDarken.value = this.darken;
    }

    // Particules
    for (let i = 0; i < this.pMax; i++) {
      if (this.pLife[i] <= 0) { this.pPos[i * 3 + 1] = -60; continue; }
      this.pLife[i] -= dt;
      const g = this.pVel[i * 3 + 2];
      this.pVel[i * 3 + 1] -= g * dt;
      this.pVel[i * 3] *= (1 - dt * 1.2);
      this.pPos[i * 3] += this.pVel[i * 3] * dt;
      this.pPos[i * 3 + 1] += this.pVel[i * 3 + 1] * dt;
      const fade = Math.max(0, this.pLife[i] / this.pMaxLife[i]);
      if (fade < 0.35) {
        const s = 0.88;
        this.pCol[i * 3] *= s; this.pCol[i * 3 + 1] *= s; this.pCol[i * 3 + 2] *= s;
      }
    }
    this.points.geometry.attributes.position.needsUpdate = true;
    this.points.geometry.attributes.color.needsUpdate = true;

    // Anneaux
    for (const r of this.rings) {
      if (!r.mesh.visible) continue;
      r.life -= dt;
      if (r.life <= 0) { r.mesh.visible = false; continue; }
      const p = 1 - r.life / r.maxLife;
      const eased = 1 - Math.pow(1 - p, 2);
      r.mesh.scale.setScalar(r.s0 + (r.s1 - r.s0) * eased);
      r.mesh.material.opacity = (1 - p) * 0.85;
    }

    // Rubans 3D
    for (const rb of this.ribbons) {
      if (!rb.mesh.visible) continue;
      rb.life -= dt;
      if (rb.life <= 0) { rb.mesh.visible = false; continue; }
      const p = rb.life / rb.maxLife;
      rb.mesh.material.opacity = p * 0.92;
      this._updateRibbonGeo(rb, p);
    }

    // Images-fantômes
    for (const g of this.ghosts) {
      if (!g.mesh.visible) continue;
      g.life -= dt;
      if (g.life <= 0) { g.mesh.visible = false; continue; }
      g.mat.uniforms.uOpacity.value = (g.life / g.maxLife) * g.startOpacity;
    }
  }
}
