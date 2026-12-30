// Phase 1/2 — déplacement, saut, limites d'arène.
export const WORLD={minX:-5.6,maxX:5.6,groundY:0,height:3.55,gravity:-23.5};
export function stepBody(f,dt){if(f.airborne||f.y>0){f.vy+=WORLD.gravity*dt;f.y+=f.vy*dt;
  if(f.y<=0){f.y=0;f.vy=0;f.airborne=false;return 'land';}}
 f.x=Math.max(WORLD.minX,Math.min(WORLD.maxX,f.x+f.vx*dt));return null;}
