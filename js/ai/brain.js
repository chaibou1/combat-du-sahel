// Phase 5 — profils IA, décisions distance/vie/jauge/punition, sans lire les entrées futures.
export const PROFILES={
 defensif:{react:.34,aggression:.38,block:.68,dash:.2,special:.55,dmgMul:1},
 agressif:{react:.24,aggression:.82,block:.3,dash:.34,special:.75,dmgMul:1},
 technique:{react:.28,aggression:.6,block:.5,dash:.42,special:.7,dmgMul:1},
 punisseur:{react:.22,aggression:.55,block:.58,dash:.3,special:.8,dmgMul:1.05},
 boss:{react:.15,aggression:.86,block:.7,dash:.45,special:.95,dmgMul:1.15}};
export function decide({dist,me,foe,profile,rng=Math.random}){
 const ad=Math.abs(dist),r=rng(),p=profile;
 if(me.meter>=100&&ad<4.6&&r<p.special)return{action:'special'};
 if(foe.whiffed&&ad<2.4)return{action:r<.6?'kick':'punch',punish:true};
 if(foe.busy&&ad<2.6){if(r<p.block)return{held:'block'};if(r<p.block+p.dash*.5)return{action:'dash',away:true};}
 if(me.hp<30&&ad<2&&r<.35)return{held:'away'};
 if(ad>2.05)return{held:'toward',action:r<.13?'jump':r<.23?'dash':null};
 if(r<p.aggression)return{action:r<p.aggression*.6?'punch':'kick'};
 if(r<p.aggression+.16)return{held:'block'};
 return{held:'toward'};
}
