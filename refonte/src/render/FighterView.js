import * as THREE from 'three';
import { GLTFLoader } from '../../vendor/GLTFLoader.js';
import { AnimationController } from '../animation/AnimationController.js';
// Vue 3D d'un combattant : GLB skinné + clips, aucun calcul de règles ici.
export class FighterView {
  constructor(){ this.group = new THREE.Group(); this.ready = false; }
  async load(url){
    const gltf = await new GLTFLoader().loadAsync(url);
    this.model = gltf.scene;
    this.model.traverse(o => { if (o.isMesh){ o.castShadow = true; o.frustumCulled = false; } });
    // Modèle Blender authored à ~2,05 m : échelle fixe (Box3 est faux sur mesh skinné en bind pose)
    this.model.scale.setScalar(0.93);
    this.group.add(this.model);
    const mixer = new THREE.AnimationMixer(this.model);
    const clips = {};
    for (const clip of gltf.animations) clips[clip.name] = mixer.clipAction(clip);
    this.anim = new AnimationController(mixer, clips);
    this.anim.play('idle', { fade: 0 });
    this.ready = true;
    return this;
  }
  sync(fighter, alpha, dt){
    if (!this.ready) return;
    const x = fighter.prevX + (fighter.x - fighter.prevX) * alpha;
    const y = fighter.prevY + (fighter.y - fighter.prevY) * alpha;
    this.group.position.set(x, y, 0);
    // Le modèle glTF est de profil vers +X ; retournement PI quand il regarde à gauche.
    this.group.rotation.y = fighter.facing > 0 ? 0 : Math.PI;
    const s = fighter.fsm.state;
    if (s === 'attack') this.anim.play(fighter.currentMove?.id === 'kick' ? 'kick' : 'punch', { fade: 0.05, timeScale: fighter.currentMove?.id === 'special' ? 0.8 : 1.15 });
    else if (s === 'walk') this.anim.play('walk', { timeScale: 1.1 });
    else this.anim.play('idle');
    // Réactions sans clip dédié (set limité tranche verticale) : inclinaison/chute procédurales sobres.
    const targetTilt = s === 'hitstun' ? -0.28 * fighter.facing : s === 'blockstun' || s === 'block' ? -0.1 * fighter.facing : 0;
    this.model.rotation.z += (targetTilt - this.model.rotation.z) * 0.35;
    const targetFall = s === 'ko' ? -Math.PI / 2 * fighter.facing : 0;
    this.group.rotation.z += (targetFall - this.group.rotation.z) * 0.12;
    this.anim.update(dt);
  }
}
