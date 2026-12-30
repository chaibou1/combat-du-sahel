// Phase 1/2 — commandes tamponnées horodatées en ticks.
export class InputBuffer{
 constructor(windowTicks=13){this.window=windowTicks;this.queue=[];this.tick=0;}
 push(action){this.queue.push({action,tick:this.tick});}
 step(){this.tick++;this.queue=this.queue.filter(q=>this.tick-q.tick<=this.window);}
 peek(){return this.queue[0]?.action??null;}
 consume(action){const i=this.queue.findIndex(q=>!action||q.action===action);
   if(i<0)return null;return this.queue.splice(i,1)[0].action;}
 clear(){this.queue.length=0;}
}
