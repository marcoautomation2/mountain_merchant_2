import {add,sub,mul,mad,dot,cross,len,dist,norm,lerp,flat,clamp,mix,smooth,limit,onPlane,up,forward,right,yawOf,wrap} from './vec.js';
import {Tree,links,caps,selfPairs,limbs as chains,part,size,quat,dofs} from './tree.js';
import {Touch,pair} from './contact.js';
import {System} from './system.js';
export const tune={pack:16,forgiveness:1,sweep:3.2,energy:1500,step:40,time:0.8,fade:0.5,calm:1},names=['left hand','right hand','left foot','right foot'];
const rub={stone:1.1,slab:1.05,grass:0.95,dirt:1,scree:0.85,wet:0.85,bark:0.95,wood:0.95,body:0.15},skin=0.002,rise=0.16,beatOf=0.04;
const firm={bark:1,wood:0.9,rope:1,tuft:0.75,stone:0.85,slab:0.45,wet:0.4,grass:0.35,dirt:0.35,scree:0.4,wall:0.4};
const sole=[[-0.022,0.07],[0.022,0.07],[-0.02,-0.17],[0.02,-0.17]],tree=(yaw,pitch=0,roll=0)=>quat.mul(quat.mul(quat.exp(0,yaw,0),quat.exp(pitch,0,0)),quat.exp(0,0,roll));
export class Body{
  constructor(soup,strands,p,yaw,seat=false,people=[]){
    Object.assign(this,{soup,strands,people,offers:[],events:[],t:0,view:{yaw,pitch:-0.1},falls:0,worst:0});
    this.tree=new Tree(); this.sys=new System(this.tree,strands); this.touch=new Touch(); this.next=new Touch(); this.warm=new Map(); this.place(p,yaw,seat);
  }
  place(p,yaw,seat=false){
    const T=this.tree; { const o=seat?mad(p,forward(yaw),-0.36):p; T.pos=[o[0],o[1]+(seat?0.6:1.06),o[2]]; } T.rel=links.map(()=>[1,0,0,0]); T.angle.fill(0.12); T.rel[0]=tree(yaw); for (const c of chains.slice(0,2)){ T.rel[c[0]]=quat.exp(seat?0.75:0.1,0,c[0]===4?-0.3:0.3); if (seat){ T.angle[c[1]]=0.9; } } T.V.fill(0); T.W.fill(0); this.view={yaw,pitch:-0.1};
    this.limbs=chains.map((c,i)=>({i,hand:i<2,side:i%2?1:-1,root:c[0],mid:c[1],end:c[2],state:i<2?'free':'planted',press:null,load:0,p:[0,0,0],n:up,fwd:forward(yaw),grip:null,q:1}));
    if (seat){ for (const l of this.limbs){ if (!l.hand){ T.rel[l.root]=quat.exp(1.45,0,0); T.angle[l.mid]=1.4; } } } T.mass=links.map((l,i)=>i===part.pack?tune.pack:l.mass);
    this.yaw=yaw; this.low=seat?0.8:0; this.sat=seat; this.vd=[0,0,0]; this.last=-9; this.lastPress=-9; this.group=0; this.air=0; this.energy=tune.energy; this.paid=0; this.warm.clear(); T.place(); this.strands.wake(T.pos,new Set());
    const sunk=()=>T.ends.some((_,i)=>i%3===0&&this.soup.inside(T.ends[i],T.ends[i+1],T.ends[i+2]));
    for (let k=0;k<90;k++){ this.look(this.touch,0); const deep=sunk(); if (this.touch.min>0.0015 && !deep){ break; } if (deep){ T.pos[1]+=0.01; T.place(); continue; } T.pos[1]+=Math.max(0.004,0.002-this.touch.min); T.place(); } this.sense(); this.goal=T.pos.slice();
  }
  get pelvis(){ return this.tree.joint(0); }
  get eye(){ return this.tree.at(part.head,[0,0.155,-0.116]); }
  gaze(){ const {yaw,pitch}=this.view,c=Math.cos(pitch),d=[-Math.sin(yaw)*c,Math.sin(pitch),-Math.cos(yaw)*c],h=this.tree.dir(part.head,[0,0,-1]),a=Math.acos(clamp(dot(d,h),-1,1)); return a<0.5?d:mad(mul(h,Math.cos(0.5)),norm(onPlane(d,h)),Math.sin(0.5)); }
  sense(){ this.parting(); const m=this.tree.centre(); this.c=m.c; this.v=m.v; this.m=m.m; for (const l of this.limbs){ l.at=this.tree.at(l.end,l.hand?[0,-size.palm,0]:[0,-size.ankle,-0.05]); } }
  held(){ return new Set(this.limbs.filter(l=>l.grip?.k!==undefined).map(l=>this.strands.segs[l.grip.k].strand)); }
  parting(){
    const S=this.strands,E=this.tree.ends; for (const l of this.limbs){ if (l.grip?.k!==undefined){ l.leaving=S.segs[l.grip.k].strand; continue; } const s=l.leaving; if (!s){ continue; } let gap=1; for (let k=s.seg;k<s.seg+s.n-1;k++){ const q=S.segs[k],a=S.at(q.a),b=S.at(q.b); caps.forEach((c,i)=>{ if (c.link===l.end||c.link===l.mid){ gap=Math.min(gap,pair(...a,...b,...E.slice(i*6,i*6+6))-q.r-c.r); } }); } if (gap>0.003){ l.leaving=null; } }
  }
  look(touch,h){
    const {tree:T,soup,strands:S}=this,E=T.ends; touch.clear(); const fast=this.reach??=new Float64Array(caps.length);
    for (let i=0;i<caps.length;i++){ const c=caps[i]; let v=0; for (const o of [0,3]){ const q=T.speed(c.link,[E[i*6+o],E[i*6+o+1],E[i*6+o+2]]); v=Math.max(v,Math.hypot(...q)); } fast[i]=0.012+v*h*1.3; touch.world(soup,i,E,i*6,c.r,fast[i],0); }
    for (const [a,b] of selfPairs){ touch.both(a,E,a*6,caps[a].r,b,E,b*6,caps[b].r,fast[a]+fast[b],1); }
    S.ends(); const grips=this.limbs.filter(l=>l.leaving).map(l=>[l.leaving,l]);
    for (const s of S.live){ if (s.kind==='grass'){ continue; } const near=dist(this.c||T.pos,s.mid)<s.reach+1.3,own=grips.filter(g=>g[0]===s).map(g=>g[1]); for (let k=s.seg;k<s.seg+s.n-1;k++){ const q=S.segs[k]; touch.soft=s.kind==='rope'?q.r*0.5:0; if (q.i>0 && s.kind==='rope'){ touch.world(soup,k,S.E,k*6,q.r,0.015,2); } if (!near){ continue; } for (let i=0;i<caps.length;i++){ if (own.some(l=>caps[i].link===l.end||caps[i].link===l.mid)){ continue; } touch.both(k,S.E,k*6,q.r,i,E,i*6,caps[i].r,fast[i]+0.02,3); } } }
  }
  step(dt){
    this.t+=dt; this.think(dt); const {tree:T}=this; let v=0; for (let i=0;i<caps.length;i++){ for (const o of [0,3]){ v=Math.max(v,Math.hypot(...T.speed(caps[i].link,[T.ends[i*6+o],T.ends[i*6+o+1],T.ends[i*6+o+2]]))); } }
    const n=clamp(Math.ceil(v*dt/0.022),1,5); for (let i=0;i<n;i++){ this.advance(dt/n); }
  }
  advance(h){
    const {tree:T,sys,strands:S,touch}=this; this.strands.wake(T.pos,this.held()); sys.begin(h); this.muscles(h); const list=this.contacts(h); this.joints(h); this.grips(h); this.balance(h); S.rows(sys); this.brush(h);
    const before=this.v,had=T.kinetic(),u=sys.solve(90,60*(this.slack||0)**2); for (const c of list){ this.warm.set(c.key,c.kind===2?[sys.push[c.row],0,0]:[sys.push[c.row],sys.push[c.row+1],sys.push[c.row+2]]); } S.settle(sys); this.felt(list,h);
    const home=T.save(),keep=S.p.slice(); let vmax=0; T.carry(u); this.pay(u,had,h); for (let i=0;i<caps.length;i++){ vmax=Math.max(vmax,Math.hypot(...T.speed(caps[i].link,[T.ends[i*6],T.ends[i*6+1],T.ends[i*6+2]])),Math.hypot(...T.speed(caps[i].link,[T.ends[i*6+3],T.ends[i*6+4],T.ends[i*6+5]]))); }
    let k=Math.min(1,0.024/(vmax*h+1e-9)); S.carry();
    for (let tries=0;;tries++){
      T.move(u,h*k); S.move(h*k); this.look(this.next,h); this.aside(h); if (this.stay(keep)){ this.look(this.next,h); this.aside(h); } if (this.next.min>1e-5){ break; } T.load(home); S.p.set(keep); this.why=this.next.worst;
      if (tries>5){ this.look(this.next,h); k=0; T.carry(u.fill(0)); break; } k*=0.45;
    }
    this.part=k; if (k===0){ this.warm.clear(); for (const l of this.limbs){ if (l.grip){ l.grip.push=null; } } } this.slack=clamp((this.slack||0)+(k<0.05?0.15:-0.03),0,0.97); this.lost=(this.lost||0)+(1-k)*h; [this.touch,this.next]=[this.next,this.touch]; this.sense(); const hit=len(sub(this.v,before)); this.worst=Math.max(this.worst,hit>1.2?hit:0); this.hit=hit;
  }
  pay(u,had,h){
    const T=this.tree,{U,live}=this.strands,k=T.kinetic(),lift=T.centre().v[1]*this.m*9.81*h,own=had*(1-tune.calm*h),spent=k+lift-own;
    if (spent>this.energy){ const s=(Math.sqrt(lift*lift+4*k*(own+this.energy))-lift)/(2*k); for (let i=0;i<dofs;i++){ u[i]*=s; } for (const q of live){ for (let j=q.first*3;j<(q.first+q.n)*3;j++){ U[j]*=s; } } T.carry(u); }
    this.energy=(this.energy-clamp(spent,0,this.energy))*(this.t<this.paid?1:Math.exp(-h/tune.fade));
  }
  aside(h){ const S=this.strands,N=this.next; for (let k=0;k<4 && N.min<1e-5 && N.worst[0]===3;k++){ for (let i=0;i<N.n;i++){ const c=N.list[i]; if (c.kind!==3||c.d+N.soft>2e-4){ continue; } const q=S.segs[c.cap],a=S.m[q.a]?1-c.s:0,b=S.m[q.b]?c.s:0,far=(4e-4-N.soft-c.d)/(a*a+b*b+1e-3); [c.nx,c.ny,c.nz].forEach((n,j)=>{ S.p[q.a*3+j]+=n*far*a; S.p[q.b*3+j]+=n*far*b; }); } this.look(N,h); } }
  stay(keep){ const S=this.strands,a=this.touch.low,b=this.next.low; let any=false; for (const s of S.live){ if (s.kind!=='rope'){ continue; } for (let k=s.seg;k<s.seg+s.n-1;k++){ const q=S.segs[k]; if (b[k]>=-q.r*0.5 || b[k]>=a[k]-1e-7){ continue; } any=true; for (const i of [q.a,q.b]){ for (let j=i*3;j<i*3+3;j++){ S.p[j]=keep[j]; S.U[j]=0; } } } } return any; }
  contacts(h){
    const {tree:T,sys,touch,soup,strands:S}=this,out=[],fresh=this.warm; const all=touch.list.slice(0,touch.n).sort((a,b)=>a.d-b.d),count=new Map();
    for (const c of all){
      const who=(c.kind*1000+c.cap)*200+(c.other+1)*4+(c.s>0.5?1:0)+(c.so>0.5?2:0),mine=count.get(who)||[]; if (sys.full() || mine.length>(c.kind===2?1:4) || mine.some(m=>m.nx*c.nx+m.ny*c.ny+m.nz*c.nz>0.985)){ continue; } mine.push(c); count.set(who,mine);
      const mat=typeof c.mat==='number'?soup.mat[c.mat]:c.mat,foot=c.kind===0&&(caps[c.cap].link===12||caps[c.cap].link===15),mu=c.kind===1?0.1:c.kind===3?0.3:(rub[mat]??0.8)*(foot?1:0.95),w=fresh.get(c.key),t1=norm(Math.abs(c.ny)<0.8?[c.nz,0,-c.nx]:[0,c.nz,-c.ny]),t2=[c.ny*t1[2]-c.nz*t1[1],c.nz*t1[0]-c.nx*t1[2],c.nx*t1[1]-c.ny*t1[0]],n=[c.nx,c.ny,c.nz];
      const want=c.d<skin?Math.min(0.25,(skin-c.d)/h*0.2):-(c.d-skin)/h; (c.kind===2?[n]:[n,t1,t2]).forEach((d,k)=>{ const r=sys.add(k?0:want,0,1e9,k?0:0.002*clamp(c.d/skin,0,1),k?c.row:-1,mu,w?w[k]*0.9:0); if (!k){ c.row=r; } this.pull(r,c,d); }); out.push(c);
    }
    fresh.clear(); return out;
  }
  pull(r,c,d){
    const {tree:T,sys,strands:S}=this,o=r*dofs,strand=c.kind>1; if (!strand){ T.linear(sys.J,o,caps[c.cap].link,c.px,c.py,c.pz,...d,1); } else { const q=S.segs[c.cap]; sys.node(r,q.a,...mul(d,1-c.s)); sys.node(r,q.b,...mul(d,c.s)); }
    if (c.kind===1||c.kind===3){ T.linear(sys.J,o,caps[c.other].link,c.px,c.py,c.pz,...d,-1); }
  }
  joints(h){
    const {tree:T,sys}=this,soft=0.01+4*(this.slack||0);
    links.forEach((l,i)=>{
      if (l.hinge){ const a=T.angle[i]; for (const [gap,k] of [[a-l.range[0],1],[l.range[1]-a,-1]]){ if (gap<0.3){ sys.J[sys.add(-gap/h*(gap<0?0.2:1),0,1e9,soft)*dofs+l.dof]=k; } } return; } if (!l.ball){ return; }
      const d=T.dir(i,[0,-1,0]); for (const c of l.cones){ const a=T.dir(l.parent,c.dir),x=cross(d,a),s=len(x),gap=Math.atan2(s,dot(a,d))-c.angle; if (gap<0.3){ const r=sys.add(-gap/h*(gap<0?0.2:1),0,1e9,soft),n=mul(x,-1/(s||1)); T.angular(sys.J,r*dofs,i,...n,1); T.angular(sys.J,r*dofs,l.parent,...n,-1); } }
      const w=this.twist(i),axis=mul(d,-1); for (const [gap,k] of [[w-l.twist[0],1],[l.twist[1]-w,-1]]){ if (gap<0.3){ const r=sys.add(-gap/h*(gap<0?0.2:1),0,1e9,soft); T.angular(sys.J,r*dofs,i,...axis,k); T.angular(sys.J,r*dofs,l.parent,...axis,-k); } }
    });
  }
  twist(i){ const l=links[i],q=l.name==='upper'||l.name==='thigh'?quat.mul(quat.exp(-0.9,0,0),this.tree.rel[i]):this.tree.rel[i]; return wrap(2*Math.atan2(q[2],q[0])); }
  spot(g){ return g.k!==undefined?this.strands.on(g.k,g.t):g.p; }
  grips(h){
    const {tree:T,sys,strands:S}=this; for (const l of this.limbs){ const g=l.grip; if (!g){ continue; }
      const p=T.at(l.end,g.local),q=this.spot(g),e=sub(q,p),F=1500*l.q*h; g.rows=[];
      for (let a=0;a<3;a++){ const d=[0,0,0]; d[a]=1; const r=sys.add(clamp(e[a]/h*0.2,-0.5,0.5),-F,F,0.0015+(this.slack||0)*0.05,-1,0,(g.push?.[a]||0)*0.9); T.linear(sys.J,r*dofs,l.end,...p,...d,1); if (g.k!==undefined){ const s=S.segs[g.k]; sys.node(r,s.a,...mul(d,g.t-1)); sys.node(r,s.b,...mul(d,-g.t)); } g.rows.push(r); }
      const x=mul(l.n,l.side),y=mul(g.f,-1),z=cross(x,y),rope=g.k!==undefined; let e2; if (rope){ const s=S.segs[g.k],a=norm(sub(S.at(s.b),S.at(s.a))),w=T.dir(l.end,[0,0,1]); e2=cross(w,mul(a,dot(w,a)<0?-1:1)); } else { const m=[0,1,2].map(i=>T.dir(l.end,[+(i===0),+(i===1),+(i===2)])); e2=mul(add(add(cross(m[0],x),cross(m[1],y)),cross(m[2],z)),0.5); }
      for (const [d,k] of rope?[[l.n,8],[g.f,8]]:[[g.f,30],[z,30],[l.n,10]]){ const N=k*l.q*h*(rope&&S.segs[g.k].strand.kind==='grass'?0:1); if (!N){ continue; } const r=sys.add(clamp(dot(e2,d)/h*0.15,-5,5),-N,N,0.05+(this.slack||0)*2); T.angular(sys.J,r*dofs,l.end,...d,1); if (rope){ T.angular(sys.J,r*dofs,l.mid,...d,-1); } }
      if (g.k===undefined || S.segs[g.k].strand.kind!=='rope'){ continue; } const s=S.segs[g.k].strand,len0=s.length[S.segs[g.k].i]+g.t*S.segs[g.k].l; for (const [on,node,L] of [[s.ends[0],s.first,len0],[s.ends[1],s.first+s.n-1,s.length.at(-1)-len0]]){ if (!on){ continue; } const a=S.at(node),d=sub(p,a),m=len(d); if (m<L-0.25 || m<0.05){ continue; } const r=sys.add(-Math.max((L-m)/h,-0.4),0,F,0.002+(this.slack||0)*0.05); T.linear(sys.J,r*dofs,l.end,...p,...mul(d,-1/m),1); }
    }
  }
  felt(list,h){
    const push=this.sys.push; for (const l of this.limbs){ l.load=0; l.up=[0,0,0]; if (l.grip){ l.grip.push=l.grip.rows.map(r=>push[r]); l.load=Math.hypot(...l.grip.push)/h; } } this.butt=0; this.knees=0; this.lain=0;
    for (const c of list){ if (c.kind!==0){ continue; } const i=caps[c.cap].link,f=push[c.row]/h; if (!f){ continue; } const l=this.limbs.find(l=>l.end===i); if (l){ if (!l.hand){ l.load+=f; l.up=mad(l.up,[c.nx,c.ny,c.nz],f); l.mat=this.soup.mat[c.mat]; } } else if (i===0||links[i].name==='thigh'){ this.butt+=f; } else if (links[i].name==='shin'){ this.knees+=f; } else { this.lain+=f; } }
    for (const l of this.limbs){ l.firm=mix(l.firm||0,l.load>25?1:0,0.2); if (!l.hand && len(l.up)>1){ l.n=norm(lerp(l.n,norm(l.up),0.15)); } }
  }
  brush(h){
    const {strands:S,sys,tree:T}=this; for (const s of S.live){ if (s.kind!=='grass'){ continue; } for (let k=s.first+1;k<s.first+s.n;k++){ if (sys.full()){ return; } const p=S.at(k); for (let i=0;i<caps.length;i++){ const c=caps[i],a=[T.ends[i*6],T.ends[i*6+1],T.ends[i*6+2]],e=sub([T.ends[i*6+3],T.ends[i*6+4],T.ends[i*6+5]],a),t=clamp(dot(sub(p,a),e)/dot(e,e),0,1),q=mad(a,e,t),d=sub(p,q),m=len(d); if (m>c.r+0.02 || m<1e-6){ continue; } const n=mul(d,1/m),v=T.speed(c.link,q),r=sys.add(dot(v,n)+(c.r+0.02-m)/h*0.2,0,1e9); sys.node(r,k,...n); break; } } }
  }
  relative(link,base,p,n,weight,want){ const {tree:T,sys}=this; weight*=1-(this.slack||0); T.linear(sys.row,0,link,...p,...n,1); if (base>=0){ T.linear(sys.row,0,base,...p,...n,-1); } sys.task(weight,want); }
  turned(link,base,n,weight,want){ const {tree:T,sys}=this; weight*=1-(this.slack||0); T.angular(sys.row,0,link,...n,1); if (base>=0){ T.angular(sys.row,0,base,...n,-1); } sys.task(weight,want); }
  toward(link,q){ return quat.log(quat.mul(q,quat.back(this.tree.world[link]))); }
  goalOf(l){ return l.aim||(!l.hand&&l.state==='planted'&&l.firm<0.3&&l.spot&&dist(this.tree.joint(l.root),l.spot.p)<0.92?{p:l.spot.p,v:[0,0,0],q:l.spot.q}:null); }
  fold(l,aim){ const T=this.tree,up=links[l.mid].at[1],low=links[l.end].at[1],end=sub(aim.p,sub(l.at,T.joint(l.end))),d=clamp(dist(T.joint(l.root),end),0.12,-up-low-0.004),c=(d*d-up*up-low*low)/(2*up*low); return Math.max(0.12,Math.acos(clamp(c,-1,1))); }
  elbow(l,r,p,dir){ const a=links[l.mid].at[1],b=links[l.end].at[1],e=sub(p,r),h=clamp(len(e),0.08,-a-b-0.01),x=(h*h+a*a-b*b)/(2*h),n=norm(e); return mad(mad(r,n,x),norm(onPlane(dir,n)),Math.sqrt(Math.max(0,a*a-x*x))); }
  supports(){ return this.limbs.filter(l=>l.hand?l.grip:l.state==='planted'&&l.firm>0.3); }
  muscles(h){
    const {tree:T,sys}=this,all=this.supports(),P=this.pelvis,total=all.reduce((a,l)=>a+(l.hand?0.5:1),0)||1,keep=this.keep=this.sat?smooth(0.85,0.97,T.dir(0,up)[1]):1,strength=this.sat&&!this.tuck?0:1,axes=[[1,0,0],[0,1,0],[0,0,1]];
    const w=this.m*h/beatOf,turn=limit(mul(this.toward(0,this.face),1/0.14*keep),this.t-this.rising<2?2:5);
    for (const l of all){ const k=(l.hand?0.5:1)/total; for (let a=0;a<3;a++){ this.relative(0,l.end,P,axes[a],w*k*strength,this.vd[a]+(a===1?9.81*beatOf:0)); this.turned(0,l.end,axes[a],k*keep*9*h/0.03,turn[a]); } }
    this.push=turn; const busy=new Set(this.limbs.filter(l=>l.hand&&(l.aim||l.grip)).map(l=>l.end)); this.bent={}; for (const l of this.limbs){ const a=this.goalOf(l); if (a){ this.bent[l.mid]=this.fold(l,a); } }
    links.forEach((l,i)=>{
      const k=l.rest; if (!k){ return; } const loose=(this.air>0.25||this.sat&&i>3?0.4:1)*(1-(this.slack||0)),want=this.bent[i]||this.pose[i];
      if (l.hinge){ sys.hold(l.dof,(this.bent[i]?0.15:0.03)*k*loose,clamp((want-T.angle[i])/0.12,-7,7)); return; }
      const e=quat.turn(T.world[l.parent],quat.log(quat.mul(want,quat.back(T.rel[i])))),q=k*(i<3?1.3:i<4?0.2:busy.has(i)?0.003:0.03)*loose; for (let a=0;a<3;a++){ sys.hold(l.dof+a,q,i===part.head?clamp(e[a]/0.06,-12,12):clamp(e[a]/0.12,-7,7)); }
    });
    for (const l of this.limbs){
      const base=l.hand?part.chest:0,aim=this.goalOf(l); if (aim){ const p=l.at,want=limit(add(mul(sub(aim.p,p),1/0.045),aim.v),l.hand?4:6),v=T.speed(base,p); for (let a=0;a<3;a++){ this.relative(l.end,base,p,axes[a],l.hand?1.4:l.aim?1.5:1,want[a]-v[a]); } }
      if (aim?.bend){ const p=T.joint(l.mid),want=limit(mul(sub(this.elbow(l,T.joint(l.root),add(aim.p,sub(T.joint(l.end),l.at)),aim.bend),p),1/0.08),5),v=T.speed(base,p); for (let a=0;a<3;a++){ this.relative(l.mid,base,p,axes[a],0.6,want[a]-v[a]); } }
      if (l.grip?.bend){ const j=T.joint(l.mid),want=limit(mul(sub(this.elbow(l,T.joint(l.root),T.joint(l.end),l.grip.bend),j),1/0.15),2),v=T.speed(base,j); for (let a=0;a<3;a++){ this.relative(l.mid,base,j,axes[a],0.2,want[a]-v[a]); } }
      const face=aim?.q; if (face){ const e=limit(mul(this.toward(l.end,face),1/0.1),9),v=T.spin(l.mid),k=l.hand?0.04:0.05; for (let a=0;a<3;a++){ this.turned(l.end,l.mid,axes[a],k,e[a]-v[a]); } }
    }
  }
  balance(h){
    const {tree:T,sys}=this,all=this.supports(); const hold=Math.min(1,all.reduce((a,l)=>a+(l.hand?0.7:1)*l.firm*(0.4+0.6*l.q),this.butt+this.knees+this.lain>100?1:0)),k=(1-(this.slack||0))*tune.forgiveness*h*Math.max(hold,this.air<0.35?0.9:0),axes=[[1,0,0],[0,1,0],[0,0,1]];
    const spin=len(this.turning); if (spin){ for (const i of [0,part.chest]){ T.angular(sys.J,sys.add(spin,0,220*k,0.04)*dofs,i,...mul(this.turning,1/spin),1); } }
    for (let a=0;a<3;a++){ const r=sys.add(this.push[a],-320*k*this.keep,320*k*this.keep,0.04); T.angular(sys.J,r*dofs,0,...axes[a],1); if (a===1||!hold){ continue; } const q=sys.add(this.vd[a],-520*k*this.keep,520*k*this.keep,0.004); T.linear(sys.J,q*dofs,0,...this.pelvis,...axes[a],1); }
  }
}
