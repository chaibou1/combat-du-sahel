export class EventBus {
  constructor(){ this.map = new Map(); }
  on(type, fn){ (this.map.get(type) ?? this.map.set(type, []).get(type)).push(fn); return () => this.off(type, fn); }
  off(type, fn){ const a = this.map.get(type); if (a) this.map.set(type, a.filter(f => f !== fn)); }
  emit(type, payload){ for (const fn of this.map.get(type) ?? []) fn(payload); }
}
