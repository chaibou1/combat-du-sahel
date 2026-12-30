// Phase 2 — routes de combos et fenêtres de cancel.
export const COMBO_ROUTES={punch:['punch2','kick','special'],punch2:['finisher','special'],
 kick:['finisher','special'],finisher:['special'],airKick:[]};
export const canCancel=(from,to,hasHit)=>!!hasHit&&(COMBO_ROUTES[from]||[]).includes(to);
export const comboScale=n=>Math.max(.45,1-Math.max(0,n-1)*.09); // dégâts décroissants, pas d'infini
