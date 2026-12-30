// Phase 3 — catalogue de clips, keyframes interpolés en continu (60 pos/s).
export const CLIPS={
 idle:{loop:1.6,keys:[{t:0,pose:{torso:0,head:0,armF:-.15,foreF:-.5,armB:.1,foreB:-.4,pagne:0,legF:.05,legB:-.05,bob:0}},
  {t:.8,pose:{torso:.04,head:-.03,armF:-.22,foreF:-.58,armB:.16,foreB:-.48,pagne:.05,legF:.07,legB:-.07,bob:.035}},
  {t:1.6,pose:{torso:0,head:0,armF:-.15,foreF:-.5,armB:.1,foreB:-.4,pagne:0,legF:.05,legB:-.05,bob:0}}]},
 walk:{loop:.55,keys:[{t:0,pose:{legF:.5,legB:-.5,armF:-.4,armB:.35,pagne:.12,bob:.02,torso:.06,head:0,foreF:-.5,foreB:-.4}},
  {t:.27,pose:{legF:-.1,legB:.1,armF:-.1,armB:.05,pagne:-.05,bob:.07,torso:.08,head:0,foreF:-.5,foreB:-.4}},
  {t:.55,pose:{legF:-.5,legB:.5,armF:.25,armB:-.3,pagne:-.12,bob:.02,torso:.06,head:0,foreF:-.5,foreB:-.4}}]},
 // Poing : anticipation nette (recul épaule/torse, bras armé), extension complète
 // épaule+avant-bras alignés et allongés loin devant, maintien à l'impact, retour élastique.
 punch:{loop:0,keys:[{t:0,ease:'in',pose:{armF:-.15,foreF:-.5,torso:0,bob:0,head:0,armB:.1,foreB:-.4,pagne:0,legF:.05,legB:-.05,lunge:0,armStretch:1,legStretch:1}},
  {t:.055,ease:'out',pose:{armF:.85,foreF:-1.65,torso:-.32,bob:-.07,head:.08,armB:.5,foreB:-.75,pagne:-.14,legF:.16,legB:-.18,lunge:-.14,armStretch:.92,legStretch:1}}, // anticipation
  {t:.12,ease:'hold',pose:{armF:-.5,foreF:-.9,torso:.45,bob:.02,head:-.1,armB:-.6,foreB:-.08,pagne:.3,legF:.3,legB:-.42,lunge:.4,armStretch:1.5,legStretch:1}}, // extension maximale
  {t:.18,ease:'elastic',pose:{armF:-.54,foreF:-.94,torso:.48,bob:.02,head:-.1,armB:-.62,foreB:-.06,pagne:.34,legF:.32,legB:-.44,lunge:.44,armStretch:1.54,legStretch:1}}, // maintien impact
  {t:.27,ease:'elastic',pose:{armF:-.28,foreF:-.82,torso:.16,bob:-.01,head:-.02,armB:-.1,foreB:-.3,pagne:.1,legF:.14,legB:-.2,lunge:.12,armStretch:1.12,legStretch:1}}, // recul élastique
  {t:.4,pose:{armF:-.15,foreF:-.5,torso:0,bob:0,head:0,armB:.1,foreB:-.4,pagne:0,legF:.05,legB:-.05,lunge:0,armStretch:1,legStretch:1}}]},
 // Genou/pied : flexion + montée du genou haut, puis extension complète de la jambe
 // loin devant, hanche pivotée, torse en contre-balance, pagne qui suit, retour contrôlé.
 kick:{loop:0,keys:[{t:0,ease:'in',pose:{legF:.05,torso:0,armF:-.15,foreF:-.5,armB:.1,foreB:-.4,pagne:0,head:0,legB:-.05,bob:0,lunge:0,armStretch:1,legStretch:1}},
  {t:.12,ease:'out',pose:{legF:1.0,torso:-.3,armF:.55,foreF:-.85,armB:.55,foreB:-.65,pagne:-.2,head:.06,legB:-.12,bob:-.06,lunge:-.12,armStretch:1,legStretch:.94}}, // genou monté haut, flexion
  {t:.24,ease:'hold',pose:{legF:1.38,torso:-.46,armF:-.85,foreF:-.25,armB:-.75,foreB:-.12,pagne:.48,head:.12,legB:-.3,bob:.04,lunge:.32,armStretch:1,legStretch:1.24}}, // extension maximale
  {t:.31,ease:'elastic',pose:{legF:1.42,torso:-.5,armF:-.9,foreF:-.22,armB:-.8,foreB:-.1,pagne:.54,head:.13,legB:-.32,bob:.04,lunge:.36,armStretch:1,legStretch:1.27}}, // maintien impact
  {t:.44,ease:'elastic',pose:{legF:.55,torso:-.14,armF:.05,foreF:-.55,armB:.2,foreB:-.45,pagne:.14,head:.02,legB:-.14,bob:-.02,lunge:.1,armStretch:1,legStretch:1.05}}, // retour contrôlé
  {t:.6,pose:{legF:.05,torso:0,armF:-.15,foreF:-.5,armB:.1,foreB:-.4,pagne:0,head:0,legB:-.05,bob:0,lunge:0,armStretch:1,legStretch:1}}]},
 // Spécial Flèche du Lion, synchronisé frame data (startup 22f=.37s, active 6f, recovery 25f) :
 // préparation recul + arc armé + charge qui monte, tir en extension complète avec flash/traînée,
 // maintien, récupération élastique et retour en garde.
 special:{loop:0,keys:[{t:0,ease:'in',pose:{armF:-.15,foreF:-.5,torso:0,bob:0,head:0,armB:.1,foreB:-.4,pagne:0,legF:.05,legB:-.05,lunge:0,armStretch:1,legStretch:1,bow:0,charge:0,release:0}},
  {t:.18,ease:'in',pose:{armF:.7,foreF:-1.5,torso:-.34,bob:-.08,head:.1,armB:.65,foreB:-.9,pagne:-.16,legF:.2,legB:-.24,lunge:-.2,armStretch:.94,legStretch:1,bow:-.55,charge:.55,release:0}}, // recul, arc armé
  {t:.36,ease:'out',pose:{armF:.95,foreF:-1.8,torso:-.44,bob:-.1,head:.12,armB:.85,foreB:-1.1,pagne:-.22,legF:.26,legB:-.3,lunge:-.26,armStretch:.9,legStretch:1,bow:-.85,charge:1,release:0}}, // charge maximale
  {t:.44,ease:'hold',pose:{armF:-.55,foreF:-.95,torso:.52,bob:.03,head:-.12,armB:-.7,foreB:-.1,pagne:.4,legF:.34,legB:-.46,lunge:.46,armStretch:1.55,legStretch:1,bow:.5,charge:.25,release:1}}, // tir, extension complète
  {t:.52,ease:'elastic',pose:{armF:-.58,foreF:-.98,torso:.55,bob:.03,head:-.12,armB:-.72,foreB:-.08,pagne:.44,legF:.36,legB:-.48,lunge:.48,armStretch:1.58,legStretch:1,bow:.55,charge:0,release:.55}}, // impact, maintien
  {t:.68,ease:'elastic',pose:{armF:-.3,foreF:-.85,torso:.18,bob:-.02,head:-.03,armB:-.15,foreB:-.32,pagne:.12,legF:.16,legB:-.22,lunge:.14,armStretch:1.14,legStretch:1,bow:.15,charge:0,release:0}}, // récupération
  {t:.9,pose:{armF:-.15,foreF:-.5,torso:0,bob:0,head:0,armB:.1,foreB:-.4,pagne:0,legF:.05,legB:-.05,lunge:0,armStretch:1,legStretch:1,bow:0,charge:0,release:0}}]},
 hurt:{loop:0,keys:[{t:0,pose:{torso:-.35,head:-.25,armF:.4,armB:.45,foreF:-.2,foreB:-.2,pagne:-.1,legF:.1,legB:-.15,bob:-.03}},
  {t:.32,pose:{torso:0,head:0,armF:-.15,armB:.1,foreF:-.5,foreB:-.4,pagne:0,legF:.05,legB:-.05,bob:0}}]},
 block:{loop:1,keys:[{t:0,pose:{armF:-.9,foreF:-1.2,armB:-.7,foreB:-1.1,torso:.12,head:.06,pagne:.04,legF:.14,legB:-.14,bob:-.02}},
  {t:1,pose:{armF:-.9,foreF:-1.2,armB:-.7,foreB:-1.1,torso:.12,head:.06,pagne:.04,legF:.14,legB:-.14,bob:-.02}}]},
};
// Easings par segment : anticipation lente, frappe rapide, maintien, retour élastique.
const EASE={
 smooth:t=>t*t*(3-2*t),
 in:t=>t*t,                                   // anticipation : démarre doucement, charge
 out:t=>1-Math.pow(1-t,4),                    // frappe : explosion immédiate puis arrivée
 hold:t=>t,                                   // maintien bref à l'impact
 elastic:t=>1+2.2*Math.pow(t-1,3)+1.2*Math.pow(t-1,2), // easeOutBack : retour élastique avec dépassement
};
const DEFAULTS={lunge:0,armStretch:1,legStretch:1,bob:0,bow:0,charge:0,release:0};
export function sampleClip(name,time){
 const c=CLIPS[name]||CLIPS.idle; let t=c.loop?time%c.loop:Math.min(time,c.keys[c.keys.length-1].t);
 let a=c.keys[0],b=c.keys[c.keys.length-1];
 for(let i=0;i<c.keys.length-1;i++) if(t>=c.keys[i].t&&t<=c.keys[i+1].t){a=c.keys[i];b=c.keys[i+1];break;}
 const raw=Math.min(1,Math.max(0,(t-a.t)/Math.max(1e-6,b.t-a.t)));
 const k=(EASE[a.ease]||EASE.smooth)(raw);
 const out={...DEFAULTS};
 for(const j of new Set([...Object.keys(a.pose),...Object.keys(b.pose)])){
  const va=a.pose[j]??DEFAULTS[j]??0, vb=b.pose[j]??DEFAULTS[j]??va;
  out[j]=va+(vb-va)*k;
 }
 return out;
}
