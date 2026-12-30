// Phase 2 — hitbox/hurtbox : volumes, plus seulement une distance globale.
export const hurtbox=f=>({x:f.x-.42,y:f.y+(f.crouch?0:.25),w:.84,h:f.crouch?1.7:2.9});
export function hitbox(f,move){const hb=move.hitbox;const cx=f.x+f.facing*(.35+hb.w/2);
 return {x:cx-hb.w/2,y:f.y+hb.y-hb.h/2,w:hb.w,h:hb.h};}
export const overlap=(a,b)=>a.x<b.x+b.w&&a.x+a.w>b.x&&a.y<b.y+b.h&&a.y+a.h>b.y;
export const attackConnects=(att,def,move)=>overlap(hitbox(att,move),hurtbox(def));
