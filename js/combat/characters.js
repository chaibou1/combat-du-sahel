// Phase 4 — identité de gameplay §6, signatures, équilibrage.
export const IDENTITY={
 soundiata:{style:'Équilibré, puissance et contre-attaques',profile:'punisseur',signatures:['punch>punch2>finisher','parry>kick'],counterMul:1.15,rig:true},
 fakoli:{style:'Technique, vitesse et pression',profile:'agressif',signatures:['punch>punch2','dash>punch'],dashCd:.8},
 'nana-triban':{style:'Mobilité, esquives et enchaînements',profile:'technique',signatures:['dash>kick','punch>kick>finisher'],dashCd:.7},
 soumaoro:{style:'Puissance, intimidation et portée',profile:'boss',signatures:['kick>finisher'],pushMul:1.2},
 'sonni-ali':{style:'Agressivité et attaques rapides',profile:'agressif',signatures:['punch>punch2>special']},
 'askia-mohammed':{style:'Défense, précision et contre',profile:'defensif',signatures:['parry>punch2'],counterMul:1.2},
 samory:{style:'Puissance et maîtrise de la distance',profile:'technique',signatures:['kick>special'],pushMul:1.1},
 'momo-traore':{style:'Portée, mobilité et attaques explosives',profile:'agressif',signatures:['dash>kick>finisher'],dashCd:.85}};
export const identityOf=id=>IDENTITY[id]||{style:'Équilibré',profile:'technique',signatures:[]};
