// Rounds, timer, victoire, KO — transitions explicites (audit §3).
export const MatchPhase = { INTRO:'intro', FIGHT:'fight', ROUND_END:'roundEnd', MATCH_END:'matchEnd' };
export class MatchState {
  constructor({ roundTicks = 60 * 60, winsNeeded = 2, introTicks = 90, roundEndTicks = 180 } = {}) {
    this.roundTicks = roundTicks; this.winsNeeded = winsNeeded;
    this.introTicks = introTicks; this.roundEndTicks = roundEndTicks;
    this.wins = [0, 0]; this.round = 1; this.phase = MatchPhase.INTRO;
    this.phaseTick = 0; this.timerTicks = roundTicks; this.roundWinner = null; this.matchWinner = null; this.endReason = null;
  }
  get timerSeconds(){ return Math.max(0, Math.ceil(this.timerTicks / 60)); }
  startRound(){ this.phase = MatchPhase.INTRO; this.phaseTick = 0; this.timerTicks = this.roundTicks; this.roundWinner = null; this.endReason = null; }
  endRound(winner, reason){ // winner: 0 | 1 | null (égalité)
    if (this.phase !== MatchPhase.FIGHT) return false;
    this.phase = MatchPhase.ROUND_END; this.phaseTick = 0; this.roundWinner = winner; this.endReason = reason;
    if (winner !== null) this.wins[winner]++;
    if (winner !== null && this.wins[winner] >= this.winsNeeded) this.matchWinner = winner;
    return true;
  }
  // Avance les phases hors combat. Retourne 'fight' quand le combat (re)commence, 'matchEnd', ou null.
  tickPhase(){
    this.phaseTick++;
    if (this.phase === MatchPhase.INTRO && this.phaseTick >= this.introTicks){ this.phase = MatchPhase.FIGHT; this.phaseTick = 0; return 'fight'; }
    if (this.phase === MatchPhase.ROUND_END && this.phaseTick >= this.roundEndTicks){
      if (this.matchWinner !== null){ this.phase = MatchPhase.MATCH_END; return 'matchEnd'; }
      this.round++; this.startRound(); return 'nextRound';
    }
    return null;
  }
  tickTimer(){ if (this.phase === MatchPhase.FIGHT && this.timerTicks > 0) this.timerTicks--; return this.timerTicks; }
  resetMatch(){ this.wins = [0,0]; this.round = 1; this.matchWinner = null; this.startRound(); }
}
