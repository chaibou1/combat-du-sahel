// Phase 3 — RIG ARTICULÉ 2,5D : illustration découpée en ~10 pièces sur squelette invisible.
// Chaque pièce = sous-rectangle UV de la même illustration, pivot à l'articulation.
export const RIG_PIECES=[ // rect [x0,y0,x1,y1] depuis le haut, pivot [px,py] dans la pièce, parent
 {name:'bow',rect:[.29,.02,.47,.44],pivot:[.55,.95],parent:'torso',z:1},
 {name:'legB',rect:[.16,.56,.52,1],pivot:[.62,.08],parent:'hips',z:2},
 {name:'armB',rect:[.33,.22,.60,.50],pivot:[.45,.1],parent:'torso',z:3},
 {name:'foreB',rect:[.48,.32,.66,.48],pivot:[.25,.15],parent:'armB',z:4},
 {name:'torso',rect:[.36,.19,.74,.52],pivot:[.5,.92],parent:'hips',z:5},
 {name:'head',rect:[.50,.01,.80,.23],pivot:[.45,.95],parent:'torso',z:6},
 {name:'pagne',rect:[.24,.44,.80,.74],pivot:[.5,.05],parent:'hips',z:7},
 {name:'legF',rect:[.50,.56,.84,1],pivot:[.4,.08],parent:'hips',z:8},
 {name:'armF',rect:[.62,.26,.86,.44],pivot:[.3,.1],parent:'torso',z:9},
 {name:'foreF',rect:[.72,.16,.90,.40],pivot:[.3,.85],parent:'armF',z:10},
];
export class Rig2D{
 constructor(THREE,texture,width,height){
  this.group=new THREE.Group();this.joints={};this.W=width;this.H=height;
  const hips=new THREE.Group();hips.position.set(0,height*.46,0);this.group.add(hips);this.joints.hips=hips;
  // parents d'abord
  const order=[...RIG_PIECES].sort((a,b)=>a.z-b.z);
  for(const p of order){
   const [x0,y0,x1,y1]=p.rect, w=(x1-x0)*width, h=(y1-y0)*height;
   const tex=texture.clone();tex.needsUpdate=true;
   tex.repeat.set(x1-x0,y1-y0);tex.offset.set(x0,1-y1);
   const geo=new THREE.PlaneGeometry(w,h);geo.translate(w*(.5-p.pivot[0]),h*(p.pivot[1]-.5),0);
   const mesh=new THREE.Mesh(geo,new THREE.MeshBasicMaterial({map:tex,transparent:true,alphaTest:.04,depthWrite:false}));
   mesh.renderOrder=10+p.z;
   const joint=new THREE.Group();
   // position du pivot dans l'espace personnage (origine sol, centre x)
   joint.position.set(((x0+(x1-x0)*p.pivot[0])-.5)*width,(1-(y0+(y1-y0)*p.pivot[1]))*height,0);
   joint.add(mesh);this.joints[p.name]=joint;this.joints[p.name+'Mesh']=mesh;
  }
  // hiérarchie : repositionner en relatif au parent
  const world={hips:new THREE.Vector3(0,height*.46,0)};
  for(const p of order){world[p.name]=this.joints[p.name].position.clone();}
  for(const p of order){const j=this.joints[p.name];j.position.sub(world[p.parent]);this.joints[p.parent].add(j);}
 }
 setPose(pose,x,y,facing,flash=0){
  this.group.position.set(x,y+(pose.bob||0),0);this.group.scale.x=facing;
  const J=this.joints;
  if(J.torso)J.torso.rotation.z=-(pose.torso||0);
  if(J.head)J.head.rotation.z=-(pose.head||0);
  if(J.armF)J.armF.rotation.z=pose.armF||0;
  if(J.foreF)J.foreF.rotation.z=pose.foreF||0;
  if(J.armB)J.armB.rotation.z=pose.armB||0;
  if(J.foreB)J.foreB.rotation.z=pose.foreB||0;
  if(J.legF)J.legF.rotation.z=pose.legF||0;
  if(J.legB)J.legB.rotation.z=pose.legB||0;
  if(J.pagne)J.pagne.rotation.z=-(pose.pagne||0);
  if(J.bow)J.bow.rotation.z=(pose.pagne||0)*.6;
  for(const p of RIG_PIECES){const m=J[p.name+'Mesh'];if(m)m.material.color.setScalar(1+flash*2);}
 }
 dispose(){this.group.traverse(o=>{o.geometry?.dispose?.();o.material?.map?.dispose?.();o.material?.dispose?.();});}
}
