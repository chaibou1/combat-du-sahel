// Validateur d'assets GLB (audit §8) : clips requis, skin, budget de poids.
import { readFileSync, statSync } from 'node:fs';
const required = ['idle', 'walk', 'punch', 'kick'];
let failed = false;
for (const name of ['soundiata', 'soumaoro']){
  const path = new URL(`../assets/characters/${name}/model.glb`, import.meta.url);
  const buf = readFileSync(path);
  const jsonLen = buf.readUInt32LE(12);
  const gltf = JSON.parse(buf.subarray(20, 20 + jsonLen).toString('utf8'));
  const clips = (gltf.animations ?? []).map(a => a.name);
  const missing = required.filter(c => !clips.includes(c));
  const kb = Math.round(statSync(path).size / 1024);
  const ok = missing.length === 0 && (gltf.skins ?? []).length >= 1 && kb <= 1500;
  console.log(`${ok ? 'OK ' : 'KO '} ${name}: ${kb} Ko, clips [${clips.join(', ')}], skins ${(gltf.skins ?? []).length}${missing.length ? ', manquants: ' + missing.join(',') : ''}`);
  if (!ok) failed = true;
}
process.exit(failed ? 1 : 0);
