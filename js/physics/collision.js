// Phase 2 — pushbox : pas de chevauchement des combattants.
export function separate(a,b,minGap=.95){
 const gap=b.x-a.x;
 if(Math.abs(gap)<minGap&&Math.abs(b.y-a.y)<1.6){
  const push=(minGap-Math.abs(gap))/2*Math.sign(gap||1);a.x-=push;b.x+=push;return true;}
 return false;}
