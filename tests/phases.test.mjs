import test from 'node:test'; import assert from 'node:assert';
import {FixedClock,TICK} from '../js/core/clock.js';
import {StateMachine} from '../js/core/state-machine.js';
import {InputBuffer} from '../js/core/input-buffer.js';
import {MOVES,movePhase,moveTotal} from '../js/combat/moves.js';
import {attackConnects,hurtbox,hitbox} from '../js/combat/hitboxes.js';
import {resolveHit,guardStops} from '../js/combat/damage.js';
import {canCancel,comboScale} from '../js/combat/combo.js';
import {sampleClip,CLIPS} from '../js/animation/clips.js';
import {Animator} from '../js/animation/animator.js';
import {RIG_PIECES} from '../js/animation/rig.js';
import {decide,PROFILES} from '../js/ai/brain.js';
import {stepBody,WORLD} from '../js/physics/movement.js';
import {separate} from '../js/physics/collision.js';
import {cameraTarget,pixelRatio,QualityGovernor} from '../js/render/camera.js';
import {IDENTITY} from '../js/combat/characters.js';

test('P1 pas fixe: même ticks à 30/60/120 FPS',()=>{for(const fps of[30,60,120]){
 const c=new FixedClock();let n=0;for(let i=0;i<fps;i++)n+=c.advance(1/fps);assert.equal(n,60);}});
test('P1 états: transitions valides seulement',()=>{const s=new StateMachine();
 assert.ok(s.go('punch'));assert.ok(s.go('punch2'));assert.ok(!s.go('walk'));});
test('P1 input buffer expire et consomme',()=>{const b=new InputBuffer(13);b.push('punch');
 for(let i=0;i<14;i++)b.step();assert.equal(b.consume('punch'),null);
 b.push('kick');assert.equal(b.consume('kick'),'kick');});
test('P2 frame data: startup avant active',()=>{const m=MOVES.punch;
 assert.equal(movePhase(m,0),'startup');assert.equal(movePhase(m,m.startup),'active');
 assert.equal(movePhase(m,moveTotal(m)),'done');});
test('P2 hitbox touche par volume, pas distance globale',()=>{
 const a={x:0,y:0,facing:1},d={x:1.2,y:0};
 assert.ok(attackConnects(a,d,MOVES.punch));
 assert.ok(!attackConnects(a,{x:1.2,y:3},MOVES.punch)); // au-dessus: pas de touche
 assert.ok(!attackConnects({x:0,y:0,facing:-1},d,MOVES.punch));});
test('P2 garde haute/basse, parry, counter, chip',()=>{
 assert.ok(guardStops(MOVES.kick,'low'));assert.ok(!guardStops(MOVES.kick,'high'));
 const base={move:MOVES.punch,attacker:{power:1},defender:{}};
 assert.ok(resolveHit({...base,blocked:true}).dmg<resolveHit(base).dmg);
 assert.ok(resolveHit({...base,parry:true}).parried);
 const c=resolveHit({move:MOVES.punch,attacker:{power:1},defender:{stateT:0,attack:{startup:.1}}});
 assert.ok(c.counter&&c.dmg>MOVES.punch.dmg);});
test('P2 combos/cancels et scaling anti-infini',()=>{assert.ok(canCancel('punch','punch2',true));
 assert.ok(!canCancel('punch','punch2',false));assert.ok(comboScale(9)<comboScale(1));assert.ok(comboScale(99)>=.45);});
test('P3 rig: ~10 pièces hiérarchisées',()=>{assert.equal(RIG_PIECES.length,10);
 const names=new Set(RIG_PIECES.map(p=>p.name));
 for(const p of RIG_PIECES)assert.ok(p.parent==='hips'||names.has(p.parent),p.name);});
test('P3 clips interpolés en continu',()=>{const a=sampleClip('punch',.1),b=sampleClip('punch',.13);
 assert.notEqual(a.armF,b.armF);const an=new Animator();an.play('kick');
 const p=an.step(TICK);assert.ok('legF' in p);assert.ok(CLIPS.idle&&CLIPS.walk&&CLIPS.hurt&&CLIPS.block);});
test('P4 identités des 8 combattants',()=>{assert.equal(Object.keys(IDENTITY).length,8);
 assert.ok(IDENTITY.soundiata.rig);});
test('P5 IA punit un whiff, profils distincts',()=>{
 const d=decide({dist:1.5,me:{meter:0,hp:80},foe:{whiffed:true,busy:false},profile:PROFILES.punisseur,rng:()=>0});
 assert.ok(d.punish);assert.ok(PROFILES.boss.react<PROFILES.defensif.react);});
test('P6 caméra suit le milieu et zoome sur écart',()=>{
 const near=cameraTarget({x:-1},{x:1},16/9),far=cameraTarget({x:-4},{x:4},16/9);
 assert.ok(far.z>near.z);assert.equal(cameraTarget({x:2},{x:4},16/9).lookX,3*.52);});
test('P7 pixel ratio adaptatif et gouverneur qualité',()=>{
 assert.equal(pixelRatio({dpr:3,touch:true}),1.75);assert.equal(pixelRatio({dpr:3,eco:true}),1);
 const g=new QualityGovernor();for(let i=0;i<60;i++)g.sample(1/30);assert.equal(g.level,1);});
test('physique: gravité, sol, limites, pushbox',()=>{const f={x:99,y:1,vy:0,vx:5,airborne:true};
 for(let i=0;i<120;i++)stepBody(f,TICK);assert.equal(f.y,0);assert.ok(f.x<=WORLD.maxX);
 const a={x:0,y:0},b={x:.4,y:0};assert.ok(separate(a,b));assert.ok(Math.abs(b.x-a.x)>=.95);});
test('déterminisme: même séquence = même résultat',()=>{
 const run=()=>{const b=new InputBuffer();const out=[];
  for(let i=0;i<180;i++){if(i%37===0)b.push('punch');b.step();out.push(b.peek()||'-');}return out.join('');};
 assert.equal(run(),run());});
