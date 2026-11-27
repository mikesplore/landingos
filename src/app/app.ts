import { Component, computed, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

type CatchEvent = { id:number; species:string; kg:number; fisher:string; site:string; time:string; status:string; buyerKg:number; iceKg:number; storageKg:number; iceAllocated:number; storageAllocated:number; age:number };
type Resource = { name:string; location:string; available:number; total:number; contact:string };
type Reservation = { trader:string; eventId:number; kg:number; status:string };

@Component({ selector:'app-root', imports:[CommonModule,FormsModule], templateUrl:'./app.html', styleUrl:'./app.css' })
export class App {
  Math = Math;
  analysisText = signal('Mikindani is the priority. Juma Ali’s 120 kg mixed reef fish landing has 80 kg buyer demand, leaving 40 kg unallocated. The catch requires 40 kg ice and 40 kg cold storage; 20 kg of each is available at Mikindani, so the current gaps are 20 kg ice and 20 kg storage. Review the supplier and facility allocations, then offer the remaining 40 kg to a trader. Approve each action to update local demo data.');
  analysisSource = signal('Deterministic fallback');
  constructor(private http: HttpClient){ this.restore(); this.updateFallback(); }
  nav = ['Overview','Landing Events','Catch Inventory','Buyers','Ice Supply','Cold Storage','AI Insights','Impact Reports'];
  page = signal('Overview'); query = signal(''); modal = signal(''); selected = signal<CatchEvent|null>(null);
  events = signal<CatchEvent[]>([
    {id:1001,species:'Mixed reef fish',kg:120,fisher:'Juma Ali',site:'Mikindani Landing Site',time:'10:30 AM',status:'Landing soon',buyerKg:80,iceKg:40,storageKg:40,iceAllocated:0,storageAllocated:0,age:42},
    {id:1002,species:'Yellowfin tuna',kg:86,fisher:'Asha Mwakio',site:'Likoni Ferry Landing',time:'11:15 AM',status:'Landed',buyerKg:65,iceKg:30,storageKg:26,iceAllocated:0,storageAllocated:0,age:24},
    {id:1003,species:'Kingfish',kg:54,fisher:'Hassan Bakari',site:'Vanga Beach',time:'12:00 PM',status:'Coordinating',buyerKg:32,iceKg:20,storageKg:18,iceAllocated:0,storageAllocated:0,age:76},
    {id:1004,species:'Octopus',kg:42,fisher:'Fatuma Juma',site:'Mtwapa Creek',time:'1:20 PM',status:'Landed',buyerKg:42,iceKg:16,storageKg:12,iceAllocated:0,storageAllocated:0,age:19},
  ]);
  ice = signal<Resource[]>([{name:'Coast Ice Works',location:'Likoni',available:118,total:160,contact:'+254 700 410 221'},{name:'Blue Bay Ice Plant',location:'Mikindani',available:20,total:80,contact:'+254 711 290 845'},{name:'Tudor Cold & Ice',location:'Tudor Creek',available:74,total:100,contact:'+254 722 310 662'}]);
  storage = signal<Resource[]>([{name:'Portside Cold Store',location:'Shimanzi',available:96,total:180,contact:'+254 700 555 120'},{name:'Mikindani Fish Hub',location:'Mikindani',available:20,total:60,contact:'+254 733 040 112'},{name:'Blue Coast Chillers',location:'Mtwapa',available:54,total:90,contact:'+254 711 820 331'}]);
  reservations = signal<Reservation[]>([{trader:'Bahari Fresh Traders',eventId:1001,kg:80,status:'Confirmed'},{trader:'Old Town Seafood',eventId:1002,kg:65,status:'Confirmed'},{trader:'Pwani Market Co-op',eventId:1003,kg:32,status:'Pending'}]);
  activity = signal<string[]>(['Bahari Fresh reserved 80 kg of Mixed reef fish','Coast Ice Works updated supply availability','Asha Mwakio registered 86 kg of Yellowfin tuna']);
  filter = signal('All'); species = signal('Mixed reef fish'); fisher = signal(''); site = signal('Mikindani Landing Site'); amount = signal(30); trader = signal('Bahari Fresh Traders');
  private readonly key='landingos-demo-v1';
  readonly active = computed(()=>this.events().filter(e=>e.status!=='Completed').length);
  readonly totalCatch = computed(()=>this.events().reduce((s,e)=>s+e.kg,0));
  readonly unallocated = computed(()=>this.events().reduce((s,e)=>s+Math.max(0,e.kg-this.reserved(e.id)),0));
  readonly buyerAllocated = computed(()=>this.events().reduce((s,e)=>s+this.reserved(e.id),0));
  readonly preservedCatch = computed(()=>this.events().reduce((s,e)=>s+Math.min(e.kg,e.iceAllocated,e.storageAllocated),0));
  readonly estimatedLosses = computed(()=>Math.round(this.preservedCatch()*.18));
  readonly iceAvailable = computed(()=>this.ice().reduce((s,r)=>s+r.available,0));
  readonly storageAvailable = computed(()=>this.storage().reduce((s,r)=>s+r.available,0));
  readonly iceCapacity = computed(()=>this.ice().reduce((s,r)=>s+r.total,0));
  readonly storageCapacity = computed(()=>this.storage().reduce((s,r)=>s+r.total,0));
  readonly iceSupplied = computed(()=>this.events().reduce((s,e)=>s+e.iceAllocated,0));
  readonly iceUsed = computed(()=>this.iceCapacity()-this.iceAvailable());
  readonly storageUsed = computed(()=>this.storageCapacity()-this.storageAvailable());
  readonly urgent = computed(()=>this.events().filter(e=>e.age>60 || this.shortage(e)>0).length);
  readonly filteredEvents = computed(()=>this.events().filter(e=>(this.filter()==='All'||e.status===this.filter()) && `${e.id} ${e.species} ${e.site} ${e.fisher}`.toLowerCase().includes(this.query().toLowerCase())));
  readonly current = computed(()=>this.selected() ?? this.events()[0]);
  readonly insights = computed(()=>this.events().map(e=>({event:e,remaining:Math.max(0,e.kg-this.reserved(e.id)),iceGap:this.resourceGap(e,'ice'),storeGap:this.resourceGap(e,'storage')})));
  reserved(id:number){return this.reservations().filter(r=>r.eventId===id && r.status!=='Cancelled').reduce((s,r)=>s+r.kg,0)}
  private siteLocation(e:CatchEvent){return ['Mikindani','Likoni','Tudor','Mtwapa','Vanga','Shimoni'].find(name=>e.site.toLowerCase().includes(name.toLowerCase()))}
  resourceAvailable(e:CatchEvent,kind:'ice'|'storage'){const resources=kind==='ice'?this.ice():this.storage();const location=this.siteLocation(e);const local=resources.find(r=>location&&r.location.toLowerCase()===location.toLowerCase());return local?.available??resources.reduce((sum,r)=>sum+r.available,0)}
  resourceGap(e:CatchEvent,kind:'ice'|'storage'){return Math.max(0,(kind==='ice'?e.iceKg-e.iceAllocated:e.storageKg-e.storageAllocated)-this.resourceAvailable(e,kind))}
  shortage(e:CatchEvent){return this.resourceGap(e,'ice')+this.resourceGap(e,'storage')}
  remain(e:CatchEvent){return Math.max(0,e.kg-this.reserved(e.id))}
  go(page:string){this.page.set(page);this.query.set('')}
  open(name:string,e?:CatchEvent){if(e)this.selected.set(e);this.modal.set(name)}
  close(){this.modal.set('')}
  addEvent(){const kg=Math.max(1,Number(this.amount())||1);const e:CatchEvent={id:1000+Math.floor(Math.random()*9000),species:this.species(),kg,fisher:this.fisher()||'Demo Fisher',site:this.site(),time:'2:15 PM',status:'Registered',buyerKg:0,iceKg:Math.ceil(kg/3),storageKg:Math.ceil(kg/3),iceAllocated:0,storageAllocated:0,age:0};this.events.update(v=>[e,...v]);this.activity.update(v=>[`${e.fisher} registered ${e.kg} kg of ${e.species}`,...v]);this.save();this.updateFallback();this.close()}
  reserve(e:CatchEvent){const n=Math.min(Math.max(0,Number(this.amount())||0),this.remain(e));if(n<=0)return;this.reservations.update(v=>[...v,{trader:this.trader(),eventId:e.id,kg:n,status:'Confirmed'}]);this.activity.update(v=>[`${this.trader()} reserved ${n} kg of ${e.species}`,...v]);this.save();this.updateFallback();this.close()}
  cancelReservation(r:Reservation){if(r.status==='Cancelled')return;this.reservations.update(rows=>rows.map(x=>x===r?{...x,status:'Cancelled'}:x));this.activity.update(rows=>[`Reservation for ${r.kg} kg of event #${r.eventId} cancelled`,...rows]);this.save();this.updateFallback()}
  setReservationStatus(r:Reservation,status:'Confirmed'|'Cancelled'){if(r.status===status)return;this.reservations.update(rows=>rows.map(x=>x===r?{...x,status}:x));this.activity.update(rows=>[`Reservation for ${r.kg} kg of event #${r.eventId} ${status.toLowerCase()}`,...rows]);this.save();this.updateFallback()}
  allocate(kind:'ice'|'storage',e:CatchEvent){const list=kind==='ice'?this.ice:this.storage;const location=this.siteLocation(e);const already=kind==='ice'?e.iceAllocated:e.storageAllocated;let left=Math.max(0,(kind==='ice'?e.iceKg:e.storageKg)-already);list.update(rows=>{const ordered=[...rows].sort((a,b)=>Number(b.location.toLowerCase()===location?.toLowerCase())-Number(a.location.toLowerCase()===location?.toLowerCase()));const takes=new Map<string,number>();for(const r of ordered){const take=Math.min(r.available,left);takes.set(r.name,take);left-=take}return rows.map(r=>({...r,available:r.available-(takes.get(r.name)||0)}))});const allocated=(kind==='ice'?e.iceKg:e.storageKg)-already-left;this.events.update(rows=>rows.map(x=>x.id===e.id?{...x,[kind==='ice'?'iceAllocated':'storageAllocated']:already+allocated}:x));this.activity.update(v=>[`${kind==='ice'?'Ice':'Cold storage'} allocation simulated for ${e.species} (${allocated} kg)` ,...v]);this.save();this.updateFallback();this.close()}
  status(e:CatchEvent,s:string){this.events.update(v=>v.map(x=>x.id===e.id?{...x,status:s}:x));this.activity.update(v=>[`Event #${e.id} status updated to ${s}`,...v]);this.save();this.updateFallback()}
  runAnalysis(){this.modal.set('analysis');const data={events:this.events(),reservations:this.reservations(),ice:this.ice(),storage:this.storage()};this.http.post<{source:string;summary:string}>('/api/ai-analysis',{data}).subscribe({next:r=>{this.analysisText.set(r.summary);this.analysisSource.set(r.source);this.modal.set('');this.page.set('AI Insights')},error:()=>{this.updateFallback();this.analysisSource.set('Deterministic fallback · Gemini unavailable');this.modal.set('');this.page.set('AI Insights')}})}
  execute(e:CatchEvent,kind:'ice'|'storage'|'buyer'){if(kind==='ice'){this.selected.set(e);this.open('allocate-ice')}else if(kind==='storage'){this.selected.set(e);this.open('allocate-storage')}else{this.selected.set(e);this.trader.set('Pwani Market Co-op');this.amount.set(Math.min(30,this.remain(e)));this.open('reserve')}this.page.set('AI Insights')}
  private updateFallback(){const events=this.events();const priority=events.find(e=>this.shortage(e)>0)||events.find(e=>this.remain(e)>0);if(!priority){this.analysisText.set('All registered catch is currently allocated to buyers, and no event has an outstanding local ice or cold-storage gap. Continue monitoring incoming landings and supplier capacity.');this.analysisSource.set('Live demo data');return}const reserved=this.reserved(priority.id);const unallocated=this.remain(priority);const iceGap=this.resourceGap(priority,'ice');const storeGap=this.resourceGap(priority,'storage');this.analysisText.set(`${priority.site} is the current priority. ${priority.fisher} has ${priority.kg} kg of ${priority.species}; ${reserved} kg is reserved and ${unallocated} kg remains unallocated. Ice requirement: ${priority.iceKg} kg, ${priority.iceAllocated} kg allocated, ${iceGap} kg local gap. Cold storage requirement: ${priority.storageKg} kg, ${priority.storageAllocated} kg reserved, ${storeGap} kg local gap. Review buyer and resource recommendations below before approving actions.`);this.analysisSource.set('Live demo data')}
  reset(){localStorage.removeItem(this.key);location.reload()}
  private save(){localStorage.setItem(this.key,JSON.stringify({events:this.events(),ice:this.ice(),storage:this.storage(),reservations:this.reservations(),activity:this.activity()}))}
  private restore(){try{const d=JSON.parse(localStorage.getItem(this.key)||'{}');if(d.events)this.events.set(d.events.map((e:CatchEvent)=>({...e,iceAllocated:e.iceAllocated||0,storageAllocated:e.storageAllocated||0})));if(d.ice)this.ice.set(d.ice);if(d.storage)this.storage.set(d.storage);if(d.reservations)this.reservations.set(d.reservations);if(d.activity)this.activity.set(d.activity)}catch{localStorage.removeItem(this.key)}}
}
