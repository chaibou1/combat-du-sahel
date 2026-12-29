// Garde : tenir arrière (ou le bouton garde) au sol, hors attaque/stun.
export class GuardSystem {
  static isBlocking(defender, input){
    if (!defender.grounded) return false;
    if (!['idle','walk','crouch','block','blockstun'].includes(defender.fsm.state)) return false;
    const holdingBack = defender.facing > 0 ? input.left : input.right;
    return Boolean(input.block || holdingBack);
  }
}
