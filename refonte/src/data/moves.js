// Coups définis en frames de simulation (60 ticks/s) — audit §5.1. Valeurs de départ à équilibrer.
export const MOVES = {
  punch:   { id:'punch',   name:'Poing',        startupFrames:10, activeFrames:3, recoveryFrames:18, damage:8,  hitstunFrames:20, blockstunFrames:12, pushback:0.55, range:1.35, height:'mid',  meterGain:6,  cancelWindow:[14,20] },
  kick:    { id:'kick',    name:'Pied',         startupFrames:14, activeFrames:4, recoveryFrames:24, damage:12, hitstunFrames:26, blockstunFrames:16, pushback:0.9,  range:1.65, height:'mid',  meterGain:9,  cancelWindow:null },
  special: { id:'special', name:'Coup spécial', startupFrames:18, activeFrames:6, recoveryFrames:34, damage:20, hitstunFrames:36, blockstunFrames:22, pushback:1.4,  range:2.3,  height:'mid',  meterGain:0,  meterCost:100, cancelWindow:null },
};
export const totalFrames = m => m.startupFrames + m.activeFrames + m.recoveryFrames;
