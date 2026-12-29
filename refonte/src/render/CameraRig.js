import * as THREE from 'three';
// Caméra latérale 3D : suit le milieu, zoome selon l'écart (audit §5.4).
export class CameraRig {
  constructor(aspect){ this.camera = new THREE.PerspectiveCamera(38, aspect, 0.1, 100); this.camera.position.set(0, 2.1, 8.6); this.shake = 0; }
  addShake(amount){ this.shake = Math.min(0.35, this.shake + amount); }
  update(a, b, alpha, aspect){
    const ax = a.prevX + (a.x - a.prevX) * alpha, bx = b.prevX + (b.x - b.prevX) * alpha;
    const mid = (ax + bx) / 2, gap = Math.abs(bx - ax);
    const dist = aspect < 1 ? 12.5 : Math.max(6.4, Math.min(9.2, 5.7 + gap * 0.72));
    this.camera.position.x += (mid - this.camera.position.x) * 0.08;
    this.camera.position.z += (dist - this.camera.position.z) * 0.06;
    this.camera.position.y = 2.05 + (this.shake ? (Math.random() - 0.5) * this.shake : 0);
    this.camera.lookAt(this.camera.position.x, 1.55, 0);
    this.shake *= 0.82;
  }
}
