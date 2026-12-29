import * as THREE from 'three';
// Particules d'impact en pool (audit §6 : object pooling, pas d'allocation par hit).
export class VFXManager {
  constructor(scene, size = 240){
    this.positions = new Float32Array(size * 3); this.velocities = new Float32Array(size * 3); this.life = new Float32Array(size);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    this.points = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xffd166, size: 0.09, transparent: true, opacity: 0.95, depthWrite: false }));
    this.points.frustumCulled = false; scene.add(this.points); this.cursor = 0; this.size = size;
    for (let i = 0; i < size; i++) this.positions[i * 3 + 1] = -10;
  }
  burst(x, y, count = 22, color = 0xffd166){
    this.points.material.color.setHex(color);
    for (let n = 0; n < count; n++){
      const i = this.cursor = (this.cursor + 1) % this.size;
      this.positions.set([x, y, 0.2], i * 3);
      const a = Math.random() * Math.PI * 2, sp = 0.02 + Math.random() * 0.07;
      this.velocities.set([Math.cos(a) * sp, Math.sin(a) * sp + 0.02, 0], i * 3);
      this.life[i] = 22 + Math.random() * 14;
    }
  }
  update(){
    for (let i = 0; i < this.size; i++){
      if (this.life[i] <= 0) continue;
      this.life[i]--;
      this.positions[i*3] += this.velocities[i*3];
      this.positions[i*3+1] += this.velocities[i*3+1]; this.velocities[i*3+1] -= 0.004;
      if (this.life[i] <= 0) this.positions[i*3+1] = -10;
    }
    this.points.geometry.attributes.position.needsUpdate = true;
  }
}
