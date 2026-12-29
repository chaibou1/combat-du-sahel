// Les 8 coups spéciaux uniques — visuels 3D procéduraux et mécaniques fidèles au lore.
import * as THREE from 'three';

function addGlowMat(color, opacity = 0.95) {
  return new THREE.MeshBasicMaterial({
    color, transparent: true, opacity,
    blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
  });
}

function buildVisual(kind, color, dir) {
  const group = new THREE.Group();
  if (kind === 'projectile') {
    // Soundiata : Flèche du Lion de Kirina
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.35, 8), addGlowMat(color, 0.95));
    shaft.rotation.z = Math.PI / 2;
    const head = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.55, 8), addGlowMat(0xfff2b0, 1.0));
    head.rotation.z = -dir * Math.PI / 2;
    head.position.x = dir * 0.78;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.035, 8, 20), addGlowMat(color, 0.7));
    ring.rotation.y = Math.PI / 2;
    group.add(shaft, head, ring);
  } else if (kind === 'shockwave') {
    // Soumaoro : Balafon Maudit (onde sonore + barres spectrales)
    const torus = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.07, 10, 24), addGlowMat(color, 0.95));
    group.add(torus);
    for (let i = -2; i <= 2; i++) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.55 + (2 - Math.abs(i)) * 0.22, 0.08), addGlowMat(0xebbcff, 0.85));
      bar.position.set(i * 0.2, 0, 0);
      group.add(bar);
    }
  } else if (kind === 'wave') {
    // Sonni Ali : Colère du Niger (crête de vague)
    const wave = new THREE.Mesh(new THREE.ConeGeometry(0.85, 1.75, 10), addGlowMat(color, 0.85));
    wave.rotation.z = -dir * 0.35;
    const foam = new THREE.Mesh(new THREE.SphereGeometry(0.55, 14, 10), addGlowMat(0xb8fff8, 0.7));
    foam.position.set(dir * 0.22, 0.45, 0);
    group.add(wave, foam);
  } else if (kind === 'slash') {
    // Askia Mohammed : Sabre de Gao (grand croissant doré)
    const arc = new THREE.Mesh(new THREE.RingGeometry(0.75, 1.25, 24, 1, -Math.PI * 0.45, Math.PI * 0.9), addGlowMat(color, 0.95));
    if (dir < 0) arc.scale.x = -1;
    const core = new THREE.Mesh(new THREE.RingGeometry(0.92, 1.1, 24, 1, -Math.PI * 0.4, Math.PI * 0.8), addGlowMat(0xffffff, 0.9));
    if (dir < 0) core.scale.x = -1;
    group.add(arc, core);
  } else if (kind === 'beam') {
    // Momo Traoré : Lance de Sikasso (trait-éclair)
    const beam = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.2, 0.2), addGlowMat(color, 0.95));
    const core = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.08, 0.08), addGlowMat(0xffffff, 1.0));
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.8, 8), addGlowMat(0xffc2b8, 1.0));
    tip.rotation.z = -dir * Math.PI / 2;
    tip.position.x = dir * 2.4;
    group.add(beam, core, tip);
  }
  group.renderOrder = 16;
  return group;
}

export function launchSpecial(fight, f, foe) {
  const cfg = f.def.specialCfg;
  const color = f.def.color;
  const dir = f.facing;
  fight.vfx.setDarken(0.9);
  fight.vfx.ring(f.x, 1.8, color, 0.3, 3.0, 0.38);
  fight.vfx.burst(f.x, 1.9, color, 28, 5.2, 3.0);

  if (cfg.kind === 'projectile') {
    // Soundiata : flèche traversante rapide
    const mesh = buildVisual('projectile', color, dir);
    mesh.position.set(f.x + dir * 1.1, 2.0, 0.35);
    fight.scene.add(mesh);
    fight.specialFX.push({
      kind: 'projectile', mesh, owner: f, foe, cfg,
      vx: dir * 13.5, vy: 0, life: 1.4, hitOnce: false,
    });
  } else if (cfg.kind === 'dive') {
    // Fakoli : bond puis plongeon diagonal en serres
    f.vy = 7.4;
    f.airborne = true;
    f.vx = dir * 7.8;
    fight.vfx.slashRibbon(f.x, 2.2, dir, color, 1.5, 0.34, -1.2, 1.0, 0.32);
    fight.specialFX.push({
      kind: 'dive', owner: f, foe, cfg, life: 0.9, hitOnce: false,
    });
  } else if (cfg.kind === 'whirl') {
    // Nana Triban : tourbillon 3 hits en avançant
    f.vx = dir * 6.4;
    fight.specialFX.push({
      kind: 'whirl', owner: f, foe, cfg, life: 0.72, hitsLeft: 3, tick: 0,
    });
  } else if (cfg.kind === 'shockwave') {
    // Soumaoro : 2 ondes sonores de balafon
    for (let w = 0; w < 2; w++) {
      const mesh = buildVisual('shockwave', color, dir);
      mesh.position.set(f.x + dir * 0.7, 1.65, 0.35);
      mesh.visible = w === 0;
      fight.scene.add(mesh);
      fight.specialFX.push({
        kind: 'shockwave', mesh, owner: f, foe, cfg,
        vx: dir * (7.5 + w * 1.4), delay: w * 0.24, life: 1.35, hitOnce: false,
      });
    }
  } else if (cfg.kind === 'wave') {
    // Sonni Ali : vague du Niger qui soulève l'ennemi
    const mesh = buildVisual('wave', color, dir);
    mesh.position.set(f.x + dir * 1.0, 0.9, 0.35);
    fight.scene.add(mesh);
    fight.specialFX.push({
      kind: 'wave', mesh, owner: f, foe, cfg,
      vx: dir * 10.2, life: 1.4, hitOnce: false,
    });
  } else if (cfg.kind === 'slash') {
    // Askia Mohammed : fente + grand croissant solaire
    f.vx = dir * 5.2;
    const mesh = buildVisual('slash', color, dir);
    mesh.position.set(f.x + dir * 1.25, 1.9, 0.4);
    fight.scene.add(mesh);
    fight.vfx.slashRibbon(f.x + dir * 0.6, 1.9, dir, color, 1.85, 0.42, -1.4, 1.4, 0.3);
    fight.specialFX.push({
      kind: 'slash', mesh, owner: f, foe, cfg,
      vx: dir * 10.5, life: 0.75, hitOnce: false,
    });
  } else if (cfg.kind === 'charge') {
    // Samory : charge furieuse en buffle de flammes
    f.vx = dir * 11.2;
    fight.specialFX.push({
      kind: 'charge', owner: f, foe, cfg, life: 0.56, hitOnce: false, ghostT: 0,
    });
  } else if (cfg.kind === 'beam') {
    // Momo Traoré : lance-éclair quasi instantanée
    const mesh = buildVisual('beam', color, dir);
    mesh.position.set(f.x + dir * 3.1, 1.95, 0.4);
    fight.scene.add(mesh);
    fight.vfx.slashRibbon(f.x + dir * 1.2, 1.95, dir, color, 2.2, 0.25, -0.35, 0.35, 0.25);
    fight.specialFX.push({
      kind: 'beam', mesh, owner: f, foe, cfg, life: 0.42, hitOnce: false,
    });
  }
}

export function stepSpecials(fight, dt) {
  for (let i = fight.specialFX.length - 1; i >= 0; i--) {
    const s = fight.specialFX[i];
    if (s.delay && s.delay > 0) {
      s.delay -= dt;
      if (s.delay <= 0 && s.mesh) s.mesh.visible = true;
      continue;
    }
    s.life -= dt;
    const f = s.owner, foe = s.foe, dir = f.facing;

    if (s.kind === 'projectile' || s.kind === 'shockwave' || s.kind === 'wave' || s.kind === 'slash') {
      s.mesh.position.x += s.vx * dt;
      if (s.kind === 'shockwave') {
        s.mesh.scale.setScalar(1 + (1.35 - s.life) * 0.9);
      } else if (s.kind === 'wave') {
        s.mesh.position.y = 0.85 + Math.sin(fight.time * 22) * 0.14;
      }
      fight.vfx.burst(s.mesh.position.x, s.mesh.position.y, f.def.color, 2, 1.4, 2.0);
      const hitDist = s.kind === 'slash' ? 1.15 : 0.9;
      if (!s.hitOnce && Math.abs(s.mesh.position.x - foe.x) < hitDist && Math.abs(foe.y - 0.6) < 2.2) {
        s.hitOnce = true;
        fight.applySpecialHit(f, foe, s.cfg);
        if (s.kind === 'projectile') s.life = 0;
      }
    } else if (s.kind === 'beam') {
      const p = Math.max(0, s.life / 0.42);
      s.mesh.scale.y = 0.6 + p * 1.1;
      const dx = (foe.x - f.x) * dir;
      if (!s.hitOnce && dx > -0.3 && dx < 6.2 && Math.abs(foe.y - f.y) < 1.9) {
        s.hitOnce = true;
        fight.applySpecialHit(f, foe, s.cfg);
      }
    } else if (s.kind === 'dive') {
      f.vx = dir * 8.2;
      fight.vfx.burst(f.x, f.y + 1.4, f.def.color, 2, 2.0, 2.0);
      if (!s.hitOnce && Math.abs(foe.x - f.x) < 1.45 && Math.abs(foe.y - f.y) < 1.7) {
        s.hitOnce = true;
        fight.vfx.slashRibbon(f.x, f.y + 1.4, dir, f.def.color, 1.6, 0.36, -1.3, 1.1, 0.24);
        fight.applySpecialHit(f, foe, s.cfg);
      }
      if (f.y <= 0.02 && s.life < 0.72) {
        fight.vfx.ring(f.x, 0.08, f.def.color, 0.3, 2.5, 0.3, true);
        s.life = 0;
      }
    } else if (s.kind === 'whirl') {
      f.vx = dir * 5.4;
      s.tick -= dt;
      if (s.tick <= 0 && s.hitsLeft > 0) {
        s.tick = 0.19;
        s.hitsLeft--;
        fight.vfx.slashRibbon(f.x, 1.85, (s.hitsLeft % 2 ? 1 : -1) * dir, f.def.color, 1.55, 0.28, -2.2, 2.2, 0.2);
        fight.vfx.ghost(f.textures[f.pose], f.x, f.y, f.mesh.scale.x, f.mesh.scale.y, f.def.color, dir * 0.2, 0.16, 0.45);
        if (Math.abs(foe.x - f.x) < 1.95 && Math.abs(foe.y - f.y) < 1.9) {
          fight.applySpecialHit(f, foe, s.cfg);
        }
      }
    } else if (s.kind === 'charge') {
      f.vx = dir * 11.2;
      s.ghostT -= dt;
      fight.vfx.burst(f.x - dir * 0.4, 1.4 + Math.random() * 1.1, f.def.color, 3, 2.8, -1.5);
      if (s.ghostT <= 0) {
        s.ghostT = 0.06;
        fight.vfx.ghost(f.textures[f.pose], f.x, f.y, f.mesh.scale.x, f.mesh.scale.y, f.def.color, dir * 0.28, 0.2, 0.55);
      }
      if (!s.hitOnce && Math.abs(foe.x - f.x) < 1.45 && Math.abs(foe.y - f.y) < 1.8) {
        s.hitOnce = true;
        fight.applySpecialHit(f, foe, s.cfg);
        s.life = Math.min(s.life, 0.12);
      }
    }

    if (s.life <= 0 || (s.mesh && Math.abs(s.mesh.position.x) > 10)) {
      if (s.mesh) fight.scene.remove(s.mesh);
      fight.specialFX.splice(i, 1);
    }
  }
}
