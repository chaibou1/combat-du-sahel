// Phase 2 — frame data : chaque coup décrit en frames à 60 ticks/s.
export const MOVES={
 punch:{dmg:6,range:1.65,startup:4,active:7,recovery:11,push:1.5,meter:9,hitstop:3,shake:.16,color:0xffd260,height:'mid',hitstun:14,blockstun:9,hitbox:{w:.85,h:.55,y:2.15}},
 punch2:{dmg:7,range:1.75,startup:4,active:7,recovery:13,push:1.8,meter:10,hitstop:3,shake:.22,color:0xffaa3b,height:'mid',hitstun:16,blockstun:10,hitbox:{w:.9,h:.55,y:2.2}},
 kick:{dmg:10,range:2.05,startup:8,active:8,recovery:18,push:2.7,meter:12,hitstop:4,shake:.28,color:0xff8c42,height:'low',hitstun:20,blockstun:13,hitbox:{w:1.15,h:.6,y:1.15}},
 finisher:{dmg:13,range:2.2,startup:8,active:8,recovery:22,push:4.4,meter:16,hitstop:6,shake:.42,color:0xff5a4e,height:'mid',hitstun:26,blockstun:16,hitbox:{w:1.25,h:.8,y:1.9}},
 airKick:{dmg:9,range:1.9,startup:5,active:11,recovery:10,push:2.2,meter:11,hitstop:4,shake:.25,color:0xffe066,height:'high',hitstun:18,blockstun:11,hitbox:{w:1.05,h:.6,y:1.4}},
 special:{dmg:20,range:99,startup:22,active:6,recovery:25,push:4.5,meter:0,hitstop:7,shake:.52,color:0xf5c542,height:'mid',hitstun:30,blockstun:18,hitbox:{w:2,h:1.4,y:1.9}},
};
export const moveTotal=m=>m.startup+m.active+m.recovery;
export const movePhase=(m,frame)=>frame<m.startup?'startup':frame<m.startup+m.active?'active':frame<moveTotal(m)?'recovery':'done';
// Vue secondes pour le moteur existant (façade de compatibilité).
export const attacksInSeconds=()=>Object.fromEntries(Object.entries(MOVES).map(([k,m])=>[k,
 {...m,startup:m.startup/60,active:m.active/60,recover:m.recovery/60,hitstop:m.hitstop/60}]));
