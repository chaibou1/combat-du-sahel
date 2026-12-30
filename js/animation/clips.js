// Phase 3 — catalogue de clips, keyframes interpolés en continu (60 pos/s).
export const CLIPS={
 idle:{loop:1.6,keys:[{t:0,pose:{torso:0,head:0,armF:-.15,foreF:-.5,armB:.1,foreB:-.4,pagne:0,legF:.05,legB:-.05,bob:0}},
  {t:.8,pose:{torso:.04,head:-.03,armF:-.22,foreF:-.58,armB:.16,foreB:-.48,pagne:.05,legF:.07,legB:-.07,bob:.035}},
  {t:1.6,pose:{torso:0,head:0,armF:-.15,foreF:-.5,armB:.1,foreB:-.4,pagne:0,legF:.05,legB:-.05,bob:0}}]},
 walk:{loop:.55,keys:[{t:0,pose:{legF:.5,legB:-.5,armF:-.4,armB:.35,pagne:.12,bob:.02,torso:.06,head:0,foreF:-.5,foreB:-.4}},
  {t:.27,pose:{legF:-.1,legB:.1,armF:-.1,armB:.05,pagne:-.05,bob:.07,torso:.08,head:0,foreF:-.5,foreB:-.4}},
  {t:.55,pose:{legF:-.5,legB:.5,armF:.25,armB:-.3,pagne:-.12,bob:.02,torso:.06,head:0,foreF:-.5,foreB:-.4}}]},
 punch:{loop:0,keys:[{t:0,pose:{armF:-.15,foreF:-.5,torso:0,bob:0,head:0,armB:.1,foreB:-.4,pagne:0,legF:.05,legB:-.05}},
  {t:.07,pose:{armF:.55,foreF:-1.15,torso:-.18,bob:-.04,head:.05,armB:.3,foreB:-.6,pagne:-.08,legF:.12,legB:-.12}}, // anticipation
  {t:.16,pose:{armF:-1.45,foreF:-.05,torso:.32,bob:.01,head:-.04,armB:-.35,foreB:-.2,pagne:.16,legF:.2,legB:-.25}}, // frappe, transfert de poids
  {t:.42,pose:{armF:-.15,foreF:-.5,torso:0,bob:0,head:0,armB:.1,foreB:-.4,pagne:0,legF:.05,legB:-.05}}]},
 kick:{loop:0,keys:[{t:0,pose:{legF:.05,torso:0,armF:-.15,foreF:-.5,armB:.1,foreB:-.4,pagne:0,head:0,legB:-.05,bob:0}},
  {t:.13,pose:{legF:.65,torso:-.22,armF:.3,foreF:-.7,armB:.35,foreB:-.5,pagne:-.14,head:.04,legB:-.1,bob:-.05}},
  {t:.27,pose:{legF:-1.5,torso:.38,armF:-.7,foreF:-.3,armB:-.5,foreB:-.2,pagne:.3,head:-.05,legB:.15,bob:.03}},
  {t:.56,pose:{legF:.05,torso:0,armF:-.15,foreF:-.5,armB:.1,foreB:-.4,pagne:0,head:0,legB:-.05,bob:0}}]},
 hurt:{loop:0,keys:[{t:0,pose:{torso:-.35,head:-.25,armF:.4,armB:.45,foreF:-.2,foreB:-.2,pagne:-.1,legF:.1,legB:-.15,bob:-.03}},
  {t:.32,pose:{torso:0,head:0,armF:-.15,armB:.1,foreF:-.5,foreB:-.4,pagne:0,legF:.05,legB:-.05,bob:0}}]},
 block:{loop:1,keys:[{t:0,pose:{armF:-.9,foreF:-1.2,armB:-.7,foreB:-1.1,torso:.12,head:.06,pagne:.04,legF:.14,legB:-.14,bob:-.02}},
  {t:1,pose:{armF:-.9,foreF:-1.2,armB:-.7,foreB:-1.1,torso:.12,head:.06,pagne:.04,legF:.14,legB:-.14,bob:-.02}}]},
};
const smooth=t=>t*t*(3-2*t);
export function sampleClip(name,time){
 const c=CLIPS[name]||CLIPS.idle; let t=c.loop?time%c.loop:Math.min(time,c.keys[c.keys.length-1].t);
 let a=c.keys[0],b=c.keys[c.keys.length-1];
 for(let i=0;i<c.keys.length-1;i++) if(t>=c.keys[i].t&&t<=c.keys[i+1].t){a=c.keys[i];b=c.keys[i+1];break;}
 const k=smooth(Math.min(1,Math.max(0,(t-a.t)/Math.max(1e-6,b.t-a.t))));
 const out={}; for(const j of Object.keys(a.pose)) out[j]=a.pose[j]+((b.pose[j]??a.pose[j])-a.pose[j])*k;
 return out;
}
