import { MOVES, totalFrames } from '../data/moves.js';
export class MoveDatabase {
  static get(id){ const m = MOVES[id]; if (!m) throw new Error(`Coup inconnu: ${id}`); return m; }
  static all(){ return Object.values(MOVES); }
  static total(move){ return totalFrames(move); }
  // Phase d'un coup à l'elapsed donné (ticks écoulés depuis le déclenchement).
  static phaseAt(move, elapsed){
    if (elapsed < move.startupFrames) return 'startup';
    if (elapsed < move.startupFrames + move.activeFrames) return 'active';
    if (elapsed < totalFrames(move)) return 'recovery';
    return 'done';
  }
}
