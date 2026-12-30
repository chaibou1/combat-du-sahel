// Phase 6/7 — cadrage caméra + qualité adaptative.
export function cameraTarget(p1,p2,aspect,reduced=false){
 const mid=(p1.x+p2.x)/2,spread=Math.abs(p2.x-p1.x);
 const base=aspect<1?13:aspect<1.5?10.2:8.5;
 return{x:mid*.45,y:2.12,z:base+(reduced?0:spread*.22),lookX:mid*.52,lookY:1.78};}
export function pixelRatio({dpr=1,touch=false,eco=false}={}){
 return Math.min(dpr,eco?1:touch?1.75:2);}
export class QualityGovernor{ // baisse la résolution si FPS bas, remonte si marge
 constructor(){this.level=0;this.acc=0;this.n=0;}
 sample(dt){this.acc+=dt;this.n++;if(this.n<60)return this.level;
  const fps=this.n/this.acc;this.acc=0;this.n=0;
  if(fps<45&&this.level<2)this.level++;else if(fps>58&&this.level>0)this.level--;
  return this.level;}
 ratio(dpr,touch){return pixelRatio({dpr,touch,eco:this.level>=2})*(this.level===1?.8:1);}
}
