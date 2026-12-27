import {tune,names} from './merchant.js';
export const kept=10,plain=['t','view','limbs','yaw','low','stretch','sat','vd','last','lastPress','beat','air','face','pose','turnTo','open','goal','falls','stumbles','worst','stood','tuck','leap','lying','rising','butt','knees','slack','energy','paid','glance','front','sink','over','turning','lain','askew'],f=v=>v.toFixed(2);
export const photo=(b,n)=>{ const S=b.strands,T=b.tree; return JSON.stringify({n,tune,body:Object.fromEntries(plain.map(k=>[k,b[k]])),tree:T.save(),V:Array.from(T.V),W:Array.from(T.W),warm:[...b.warm],strands:S.all.filter(s=>s.awake>0).map(s=>({id:s.id,awake:s.awake,p:Array.from(S.p.slice(s.first*3,(s.first+s.n)*3)),v:Array.from(S.v.slice(s.first*3,(s.first+s.n)*3)),pull:S.segs.slice(s.seg,s.seg+s.n-1).map(q=>q.pull||0)}))}); };
export const show=(b,text)=>{
  const s=JSON.parse(text),S=b.strands,T=b.tree; Object.assign(tune,s.tune); for (const k of plain){ delete b[k]; } Object.assign(b,s.body); for (const l of b.limbs){ if (l.leaving){ l.leaving=S.all[l.leaving.id]; } } T.load(s.tree); T.V.set(s.V); T.W.set(s.W); b.warm=new Map(s.warm); S.p.set(S.start); S.v.fill(0); for (const q of S.all){ q.awake=0; } for (const q of S.segs){ q.pull=0; }
  for (const q of s.strands){ const a=S.all[q.id]; a.awake=q.awake; S.p.set(q.p,a.first*3); S.v.set(q.v,a.first*3); q.pull.forEach((v,i)=>{ S.segs[a.seg+i].pull=v; }); } b.sense(); S.live=S.all.filter(q=>q.awake>0); b.look(b.touch,1/120); b.events=[]; return s.n;
};
export class Record{
  constructor(b,map){ this.b=b; this.map=map; this.n=0; this.restart(); }
  restart(){ this.pages=[]; this.page(); }
  page(){ const p=this.pages,busy=p.reduce((a,q)=>a+q.acts.length,0); while (p.length>kept && (p.length>60 || busy-p[0].acts.length>600)){ p.shift(); } const s=photo(this.b,this.n); show(this.b,s); p.push({photo:s,acts:[]}); this.seen={...this.b.view}; }
  add(...a){ this.pages.at(-1).acts.push([this.n,...a]); }
  look(){ const v=this.b.view; if (v.yaw!==this.seen.yaw || v.pitch!==this.seen.pitch){ this.add('look',v.yaw,v.pitch); this.seen={...v}; } }
  act(kind,i){ this.look(); this.add(kind,i); this.b[kind](i); }
  step(dt){ this.look(); this.b.step(dt); this.n++; this.seen={...this.b.view}; if (this.n%120===0){ this.page(); } }
  async text(){
    const b=this.b,acts=this.pages.flatMap(p=>p.acts),data=JSON.stringify({map:this.map,start:this.pages[0].photo,acts,end:photo(b,this.n)}),bytes=new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer());
    return ['mountain merchant 2 state, map '+this.map,`body ${b.c.map(f)}, hips yaw ${f(b.turnTo)}, view yaw ${f(b.view.yaw)} pitch ${f(b.view.pitch)}, low ${f(b.low)}${b.sat?', sitting':''}`,
      ...b.limbs.map(l=>`${names[l.i]} ${l.state}${l.mat&&l.state==='planted'?' on '+l.mat:''} at ${l.at.map(f)}`),'keys '+acts.filter(a=>a[1]==='press' || a[1]==='release').slice(-12).map(([n,k,i])=>`${f((n-this.n)/120)} ${k} ${names[i]}`).join(', '),'begin',btoa(Array.from(bytes,c=>String.fromCharCode(c)).join('')),'end'].join('\n');
  }
}
export const read=async text=>{ const bytes=Uint8Array.from(atob(text.match(/begin\s+([A-Za-z0-9+/=\s]+?)\s+end/)[1].replace(/\s/g,'')),c=>c.charCodeAt(0)); return JSON.parse(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text()); };
export const replay=(b,{start,acts,end},each=()=>{})=>{ let n=show(b,start),i=0; const last=JSON.parse(end).n; for (;;){ while (acts[i]?.[0]===n){ const [,k,x,y]=acts[i++]; if (k==='look'){ b.view={yaw:x,pitch:y}; } else { b[k](x); } } if (n===last){ return; } b.step(1/120); n++; if (n%120===0){ show(b,photo(b,n)); } each(n); } };
