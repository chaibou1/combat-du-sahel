import * as THREE from 'three';
import { FighterView } from './FighterView.js';
import { CameraRig } from './CameraRig.js';
import { VFXManager } from './VFXManager.js';
import { HitboxSystem } from '../combat/HitboxSystem.js';
// Rendu uniquement : scène Kirina légère, lumières, ombres simples, debug hitboxes.
export class ThreeScene {
  constructor(canvas, { debug = false } = {}){
    this.debug = debug;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5)); // DPR plafonné (audit §6)
    this.renderer.shadowMap.enabled = true; this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xf2a65a);
    this.scene.fog = new THREE.Fog(0xf2a65a, 18, 42);
    this.rig = new CameraRig(16 / 9);
    this.views = [new FighterView(), new FighterView()];
    for (const v of this.views) this.scene.add(v.group);
    this.vfx = new VFXManager(this.scene);
    this.buildArena(); this.buildLights();
    if (debug) this.buildDebug();
    this.resize();
  }
  buildLights(){
    this.scene.add(new THREE.HemisphereLight(0xffe0b3, 0x6b4a2f, 1.15));
    const sun = new THREE.DirectionalLight(0xffc98a, 2.2);
    sun.position.set(-6, 9, 7); sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 8, bottom: -2 });
    this.scene.add(sun);
  }
  mat(color, rough = 0.95){ return new THREE.MeshStandardMaterial({ color, roughness: rough }); }
  box(w, h, d, color, x, y, z){ const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), this.mat(color)); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; this.scene.add(m); return m; }
  buildArena(){
    const ground = new THREE.Mesh(new THREE.CircleGeometry(16, 40), this.mat(0x9a6a3f));
    ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; this.scene.add(ground);
    const ring = new THREE.Mesh(new THREE.RingGeometry(3.4, 3.65, 48), new THREE.MeshBasicMaterial({ color: 0x5b3418 }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.01; this.scene.add(ring);
    // Cases en banco
    for (const [x, z, s] of [[-7.5,-6,1.2],[-4.6,-7,1],[4.8,-7,1.1],[7.6,-6,1.25],[0,-8.5,1.35]]){
      const hut = new THREE.Mesh(new THREE.CylinderGeometry(1.15*s, 1.3*s, 1.7*s, 10), this.mat(0xb07a45));
      hut.position.set(x, 0.85*s, z); hut.castShadow = hut.receiveShadow = true; this.scene.add(hut);
      const roof = new THREE.Mesh(new THREE.ConeGeometry(1.55*s, 1.15*s, 10), this.mat(0x7a5228));
      roof.position.set(x, 2.25*s, z); roof.castShadow = true; this.scene.add(roof);
    }
    // Baobabs
    for (const [x, z, s] of [[-6.2,-3.6,1],[6.4,-3.8,1.15]]){
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.55*s, 0.95*s, 3.2*s, 9), this.mat(0x8a6248));
      trunk.position.set(x, 1.6*s, z); trunk.castShadow = true; this.scene.add(trunk);
      for (let i = 0; i < 5; i++){
        const branch = new THREE.Mesh(new THREE.CylinderGeometry(0.1*s, 0.2*s, 1.7*s, 6), this.mat(0x8a6248));
        const a = (i / 5) * Math.PI * 2;
        branch.position.set(x + Math.cos(a)*0.75*s, 3.7*s, z + Math.sin(a)*0.5*s);
        branch.rotation.z = Math.cos(a) * 0.85; branch.rotation.x = Math.sin(a) * 0.5; branch.castShadow = true; this.scene.add(branch);
        const crown = new THREE.Mesh(new THREE.SphereGeometry(0.85*s, 10, 8), this.mat(0x5d7a35));
        crown.position.set(x + Math.cos(a)*1.35*s, 4.35*s, z + Math.sin(a)*0.8*s); crown.scale.y = 0.55; crown.castShadow = true; this.scene.add(crown);
      }
    }
    // Bannières bogolan
    this.banners = [];
    for (const x of [-5.4, 5.4]){
      this.box(0.09, 3.6, 0.09, 0x4a2f18, x, 1.8, -2.6);
      const cloth = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 1.7, 6, 8), new THREE.MeshStandardMaterial({ color: x < 0 ? 0xa8231a : 0x3d1458, side: THREE.DoubleSide, roughness: 0.9 }));
      cloth.position.set(x + (x < 0 ? 0.52 : -0.52), 2.65, -2.6); cloth.castShadow = true;
      this.scene.add(cloth); this.banners.push(cloth);
    }
    // Soleil couchant
    const sunDisc = new THREE.Mesh(new THREE.CircleGeometry(2.4, 32), new THREE.MeshBasicMaterial({ color: 0xffdf9e, fog: false }));
    sunDisc.position.set(-7, 5.2, -22); this.scene.add(sunDisc);
  }
  buildDebug(){
    this.debugBoxes = [0, 1].map(() => {
      const hurt = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(0.7, 1.9, 0.5)), new THREE.LineBasicMaterial({ color: 0x33ff88 }));
      const hit = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1.5, 0.5)), new THREE.LineBasicMaterial({ color: 0xff3344 }));
      this.scene.add(hurt, hit); return { hurt, hit };
    });
  }
  async loadFighters(characters){
    await Promise.all(this.views.map((v, i) => v.load(characters[i].model)));
  }
  resize(){
    const w = window.innerWidth, h = window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.rig.camera.aspect = w / h; this.rig.camera.updateProjectionMatrix();
  }
  render(sim, alpha, dt, time){
    const [a, b] = sim.fighters;
    this.views[0].sync(a, alpha, dt); this.views[1].sync(b, alpha, dt);
    this.rig.update(a, b, alpha, this.rig.camera.aspect);
    for (const [i, cloth] of this.banners.entries()) cloth.rotation.y = Math.sin(time * 1.6 + i * 2) * 0.16;
    this.vfx.update();
    if (this.debug) sim.fighters.forEach((f, i) => {
      const { hurt, hit } = this.debugBoxes[i];
      hurt.position.set(f.x, f.y + 0.95, 0);
      const hb = HitboxSystem.hitboxOf(f);
      hit.visible = Boolean(hb);
      if (hb){ hit.scale.x = hb.maxX - hb.minX; hit.position.set((hb.minX + hb.maxX) / 2, f.y + 1.15, 0); }
    });
    this.renderer.render(this.scene, this.rig.camera);
  }
}
