import {add,sub,mul,mad,dot,cross,len,dist,norm,lerp,clamp,mix,smooth,limit,onPlane,up,forward,right,cos,sin,acos,exp,atan2} from './vec.js';
import {Tree,links,caps,selfPairs,limbs as chains,part,size,quat,dofs} from './tree.js';
import {Touch,pair} from './contact.js';
import {System} from './system.js';
export const tune={pack:16,forgiveness:1,sweep:3.2,energy:1500,step:40,time:0.8,fade:0.5,calm:1},names=['left hand','right hand','left foot','right foot'];
const rub={stone:1.1,slab:1.05,grass:0.95,dirt:1,scree:0.85,wet:0.85,bark:0.95,wood:0.95,body:0.15},ground={stone:[1300,1200],slab:[900,800],wall:[900,800],wet:[700,600],grass:[700,500],dirt:[700,500],scree:[600,400],bark:[1500,1400],wood:[1350,1300]},cord={rope:1100,tuft:900},clutch=1400,palm=[[0.03,0.035],[0.03,-0.035],[-0.045,0]],strap=[[0,0.035],[0,-0.035]],skin=0.002,rise=0.16,beatOf=0.04;
const down=[0,-1,0],tilt=quat.exp(-0.9,0,0),firm={bark:1,wood:0.9,rope:1,tuft:0.75,stone:0.85,slab:0.45,wet:0.4,grass:0.35,dirt:0.35,scree:0.4,wall:0.4};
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
    this.yaw=yaw; this.low=seat?0.8:0; this.sat=seat; this.vd=[0,0,0]; this.vc=[0,0,0]; this.last=-9; this.lastPress=-9; this.group=0; this.air=0; this.energy=tune.energy; this.paid=0; this.warm.clear(); T.place(); this.strands.wake(T.pos,new Set());
    const sunk=()=>T.ends.some((_,i)=>i%3===0&&this.soup.inside(T.ends[i],T.ends[i+1],T.ends[i+2]));
    for (let k=0;k<90;k++){ this.look(this.touch,0); const deep=sunk(); if (this.touch.min>0.0015 && !deep){ break; } if (deep){ T.pos[1]+=0.01; T.place(); continue; } T.pos[1]+=Math.max(0.004,0.002-this.touch.min); T.place(); } this.sense(); this.goal=T.pos.slice();
  }
  get pelvis(){ return this.tree.joint(0); }
  get eye(){ return this.tree.at(part.head,[0,0.155,-0.116]); }
  gaze(){ const {yaw,pitch}=this.view,c=cos(pitch),d=[-sin(yaw)*c,sin(pitch),-cos(yaw)*c],h=this.tree.dir(part.head,[0,0,-1]),a=acos(clamp(dot(d,h),-1,1)); return a<0.5?d:mad(mul(h,cos(0.5)),norm(onPlane(d,h)),sin(0.5)); }
  sense(){ this.parting(); const m=this.tree.centre(); this.c=m.c; this.v=m.v; this.m=m.m; for (const l of this.limbs){ l.at=this.tree.at(l.end,l.hand?[0,-size.palm,0]:[0,-size.ankle,-0.05]); } }
  held(){ return new Set(this.limbs.filter(l=>l.grip?.k!==undefined).map(l=>this.strands.segs[l.grip.k].strand)); }
  parting(){
    const S=this.strands,E=this.tree.ends; for (const l of this.limbs){ if (l.grip?.k!==undefined){ l.leaving=S.segs[l.grip.k].strand; continue; } const s=l.leaving; if (!s){ continue; } let gap=1; for (let k=s.seg;k<s.seg+s.n-1;k++){ const q=S.segs[k],a=S.at(q.a),b=S.at(q.b); caps.forEach((c,i)=>{ if (c.link===l.end||c.link===l.mid){ gap=Math.min(gap,pair(...a,...b,...E.slice(i*6,i*6+6))-q.r-c.r); } }); } if (gap>0.003){ l.leaving=null; } }
  }
  look(touch,h){
    const {tree:T,soup}=this,E=T.ends,fast=this.reach??=new Float64Array(caps.length),mid=this.mids??=new Float64Array(caps.length*4),box=this.box??=new Float64Array(6); touch.clear(); box.fill(1e9,0,3); box.fill(-1e9,3,6);
    for (let i=0;i<caps.length;i++){
      const e=i*6,m=i*4,x=E[e+3]-E[e],y=E[e+4]-E[e+1],z=E[e+5]-E[e+2],f=fast[i]=0.012+T.rush(i)*h*1.3,r=caps[i].r+Math.sqrt(x*x+y*y+z*z)/2+f; mid[m]=(E[e]+E[e+3])/2; mid[m+1]=(E[e+1]+E[e+4])/2; mid[m+2]=(E[e+2]+E[e+5])/2; mid[m+3]=r;
      for (let a=0;a<3;a++){ box[a]=Math.min(box[a],mid[m+a]-r); box[a+3]=Math.max(box[a+3],mid[m+a]+r); } touch.world(soup,i,E,e,caps[i].r,f,0);
    }
    for (let k=0;k<selfPairs.length;k++){ const a=selfPairs[k][0],b=selfPairs[k][1],p=a*4,q=b*4; if ((mid[p]-mid[q])**2+(mid[p+1]-mid[q+1])**2+(mid[p+2]-mid[q+2])**2>(mid[p+3]+mid[q+3])**2){ continue; } touch.both(a,E,a*6,caps[a].r,b,E,b*6,caps[b].r,fast[a]+fast[b],1); }
    touch.mark(); this.cords(touch);
  }
  again(touch){ touch.back(); this.cords(touch); }
  cords(touch){
    const {soup,strands:S,reach:fast,mids:mid,box,limbs}=this,E=this.tree.ends,Q=S.E; S.ends(); for (const s of S.live){ if (s.kind==='grass'){ continue; }
      const rope=s.kind==='rope',near=dist(this.c||this.tree.pos,s.mid)<s.reach+1.3,held=limbs.some(l=>l.leaving===s); for (let k=s.seg;k<s.seg+s.n-1;k++){
        const q=S.segs[k],r=q.r,o=k*6; touch.soft=rope?r*0.5:0; if (q.i>0 && rope){ touch.world(soup,k,Q,o,r,0.015,2); } if (!near){ continue; } const ax=Q[o],ay=Q[o+1],az=Q[o+2],bx=Q[o+3],by=Q[o+4],bz=Q[o+5],w=r+0.02;
        if (Math.min(ax,bx)-w>box[3]||Math.max(ax,bx)+w<box[0]||Math.min(ay,by)-w>box[4]||Math.max(ay,by)+w<box[1]||Math.min(az,bz)-w>box[5]||Math.max(az,bz)+w<box[2]){ continue; } const x=(ax+bx)/2,y=(ay+by)/2,z=(az+bz)/2,far=Math.sqrt((bx-ax)**2+(by-ay)**2+(bz-az)**2)/2+w;
        for (let i=0;i<caps.length;i++){ const m=i*4; if ((mid[m]-x)**2+(mid[m+1]-y)**2+(mid[m+2]-z)**2>(mid[m+3]+far)**2 || held&&limbs.some(l=>l.leaving===s&&(caps[i].link===l.end||caps[i].link===l.mid))){ continue; } touch.both(k,Q,o,r,i,E,i*6,caps[i].r,fast[i]+0.02,3); }
      } }
  }
  step(dt){
    this.t+=dt; this.think(dt); const {tree:T}=this; let v=0; for (let i=0;i<caps.length;i++){ v=Math.max(v,T.rush(i)); }
    const n=clamp(Math.ceil(v*dt/0.022),1,5); for (let i=0;i<n;i++){ this.advance(dt/n); } this.slide();
  }
  advance(h){
    const {tree:T,sys,strands:S,touch}=this; this.strands.wake(T.pos,this.held()); sys.begin(h); this.muscles(h); const list=this.contacts(h); this.joints(h); this.grips(h); this.dig(h); this.balance(h); S.rows(sys); this.brush(h);
    const before=this.v,had=T.kinetic(),u=sys.solve(90,60*(this.slack||0)**2); for (const c of list){ const r=c.row,p=sys.push[r]; if (p!==0){ this.warm.set(c.key,c.kind===2?[p,0,0]:[p,sys.push[r+1],sys.push[r+2]]); } } S.settle(sys); this.felt(list,h);
    const home=T.save(); let vmax=0; S.store(); T.carry(u); this.pay(u,had,h); for (let i=0;i<caps.length;i++){ vmax=Math.max(vmax,T.rush(i)); }
    let k=Math.min(1,0.024/(vmax*h+1e-9)); S.carry();
    for (let tries=0;;tries++){
      T.move(u,h*k); S.move(h*k); this.look(this.next,h); this.aside(h); if (this.stay()){ this.again(this.next); this.aside(h); } if (this.next.min>1e-5){ break; } T.load(home); S.restore(); this.why=this.next.worst;
      if (tries>5){ this.look(this.next,h); k=0; T.carry(u.fill(0)); break; } k*=0.45;
    }
    this.part=k; if (k===0){ this.warm.clear(); for (const l of this.limbs){ if (l.grip){ l.grip.push=null; } } } this.slack=clamp((this.slack||0)+(k<0.05?0.15:-0.03),0,0.97); this.lost=(this.lost||0)+(1-k)*h; [this.touch,this.next]=[this.next,this.touch]; this.sense(); const hit=len(sub(this.v,before)); this.worst=Math.max(this.worst,hit>1.2?hit:0); this.hit=hit;
  }
  pay(u,had,h){
    const T=this.tree,{U,live}=this.strands,k=T.kinetic(),lift=T.centre().v[1]*this.m*9.81*h,own=had*(1-tune.calm*h),spent=k+lift-own;
    if (spent>this.energy){ const s=(Math.sqrt(lift*lift+4*k*(own+this.energy))-lift)/(2*k); for (let i=0;i<dofs;i++){ u[i]*=s; } for (const q of live){ for (let j=q.first*3;j<(q.first+q.n)*3;j++){ U[j]*=s; } } T.carry(u); }
    this.energy=(this.energy-clamp(spent,0,this.energy))*(this.t<this.paid?1:exp(-h/tune.fade));
  }
  aside(h){ const S=this.strands,N=this.next; for (let k=0;k<4 && N.min<1e-5 && N.worst[0]===3;k++){ for (let i=0;i<N.n;i++){ const c=N.list[i]; if (c.kind!==3||c.d+N.soft>2e-4){ continue; } const q=S.segs[c.cap],a=S.m[q.a]?1-c.s:0,b=S.m[q.b]?c.s:0,far=(4e-4-N.soft-c.d)/(a*a+b*b+1e-3); [c.nx,c.ny,c.nz].forEach((n,j)=>{ S.p[q.a*3+j]+=n*far*a; S.p[q.b*3+j]+=n*far*b; }); } this.again(N); } }
  stay(){ const S=this.strands,keep=S.keep,a=this.touch.low,b=this.next.low; let any=false; for (const s of S.live){ if (s.kind!=='rope'){ continue; } for (let k=s.seg;k<s.seg+s.n-1;k++){ const q=S.segs[k]; if (b[k]>=-q.r*0.5 || b[k]>=a[k]-1e-7){ continue; } any=true; for (const i of [q.a,q.b]){ for (let j=i*3;j<i*3+3;j++){ S.p[j]=keep[j]; S.U[j]=0; } } } } return any; }
  pick(list,n){
    const out=[],cords=[],run=[]; for (let i=0;i<n;){
      const c=list[i],k=c.kind,most=k===2?2:5; run.length=0; for (;i<n && list[i].kind===k && list[i].cap===c.cap && list[i].other===c.other;i++){ const q=list[i]; let j=run.length; while (j && (run[j-1].d>q.d || run[j-1].d===q.d && run[j-1].key>q.key)){ run[j]=run[j-1]; j--; } run[j]=q; }
      for (let j=0;j<run.length;j++){ const q=run[j],side=(q.s>0.5?1:0)+(q.so>0.5?2:0); let same=0; q.side=side; for (let m=0;m<j && same<most;m++){ const p=run[m]; if (p.side===side){ same+=p.nx*q.nx+p.ny*q.ny+p.nz*q.nz>0.985?most:1; } } if (same>=most){ q.side=-1; } else { (k===2?cords:out).push(q); } }
    }
    out.sort((a,b)=>a.d-b.d||a.key-b.key); for (const c of cords){ out.push(c); } return out;
  }
  contacts(h){
    const {tree:T,sys,touch,soup,strands:S,warm}=this,out=this.pick(touch.list,touch.n),feet=new Set(this.limbs.filter(l=>!l.hand||l.grip&&!l.grip.to).map(l=>l.end)),glide=new Set(this.limbs.filter(l=>l.swing).flatMap(l=>[l.root,l.mid,...l.swing.u<0.75||l.swing.u<1.2&&dist(l.at,l.swing.to.p)>0.08?[l.end]:[]])); let n=0;
    for (const c of out){
      if (sys.full()){ break; } n++; const {kind:k,nx,ny,nz}=c,w=warm.get(c.key),want=c.d<skin?Math.min(0.25,(skin-c.d)/h*0.2):-(c.d-skin)/h,give=0.002*clamp(c.d/skin,0,1);
      if (k===2){ c.row=sys.light(want,0,1e9,0.01+give,w?w[0]:0); this.pull(c.row,c,nx,ny,nz); continue; }
      const l=k?0:caps[c.cap].link,mu=k===1||k===0&&glide.has(l)?0.1:k===3?0.3:(rub[soup.mat[c.mat]]??0.8)*(feet.has(l)?1:0.7),level=Math.abs(ny)<0.8,m=1/Math.sqrt(level?nx*nx+nz*nz:ny*ny+nz*nz),x=level?nz*m:0,y=level?0:nz*m,z=level?-nx*m:-ny*m;
      const r=c.row=sys.add(want,0,1e9,give,-1,mu,w?w[0]*0.9:0); this.pull(r,c,nx,ny,nz); const go=k||feet.has(l)||glide.has(l)?[0,0,0]:this.shuffling(l,[c.px,c.py,c.pz]),side=[ny*z-nz*y,nz*x-nx*z,nx*y-ny*x]; this.pull(sys.add(dot(go,[x,y,z]),0,1e9,0,r,mu,w?w[1]*0.9:0),c,x,y,z); this.pull(sys.add(dot(go,side),0,1e9,0,r,mu,w?w[2]*0.9:0),c,...side);
    }
    out.length=n; warm.clear(); return out;
  }
  pull(r,c,x,y,z){
    const {tree:T,sys,strands:S}=this,o=r*dofs,k=c.kind; if (k<2){ T.linear(sys.J,o,caps[c.cap].link,c.px,c.py,c.pz,x,y,z,1); } else { const q=S.segs[c.cap],s=c.s,e=1-s; sys.node(r,q.a,x*e,y*e,z*e); sys.node(r,q.b,x*s,y*s,z*s); }
    if (k===1||k===3){ T.linear(sys.J,o,caps[c.other].link,c.px,c.py,c.pz,x,y,z,-1); }
  }
  joints(h){
    const {tree:T,sys}=this,soft=0.01+4*(this.slack||0),stop=gap=>sys.add(-gap/h*(gap<0?0.2:1),0,1e9,soft)*dofs,both=(i,p,gap,x,y,z,k)=>{ const o=stop(gap); T.angular(sys.J,o,i,x,y,z,k); T.angular(sys.J,o,p,x,y,z,-k); };
    for (let i=0;i<links.length;i++){
      const l=links[i],p=l.parent; if (l.hinge){ const a=T.angle[i]-l.range[0],b=l.range[1]-T.angle[i]; if (a<0.3){ sys.J[stop(a)+l.dof]=1; } if (b<0.3){ sys.J[stop(b)+l.dof]=-1; } continue; } if (!l.ball){ continue; }
      const v=T.dir(i,up); for (const c of l.cones){ const d=T.dir(i,c.of),a=T.dir(p,c.dir),x=d[1]*a[2]-d[2]*a[1],y=d[2]*a[0]-d[0]*a[2],z=d[0]*a[1]-d[1]*a[0],s=Math.sqrt(x*x+y*y+z*z),gap=atan2(s,dot(a,d))-c.angle; if (gap<0.3){ const k=-1/(s||1); both(i,p,gap,x*k,y*k,z*k,1); } }
      const axis=T.about(i),{w,k:bent,low,high}=T.twist(i),a=w-low,b=high-w,fold=bent>0&&bent<1?mul(cross(v,T.dir(p,up)),-1/0.7):[0,0,0]; if (a<0.3){ both(i,p,a,...mad(axis,fold,-l.more[0]),1); } if (b<0.3){ both(i,p,b,...mad(axis,fold,-l.more[1]),-1); }
    }
  }
  dig(h){ const {tree:T,sys}=this; for (const l of this.limbs){ if (l.hand||!l.work||!l.touch||l.state!=='planted'){ continue; } const F=350*(rub[l.mat]??0.8)*h,x=norm(onPlane(l.fwd,l.n)); for (const n of [x,cross(l.n,x)]){ T.linear(sys.J,sys.add(0,-F,F,0.002)*dofs,l.end,...l.at,...n,1); } } }
  spot(g){ return g.k!==undefined?this.strands.on(g.k,g.t):g.p; }
  feel(p,n){
    const x=norm(Math.abs(n[1])<0.9?cross(up,n):cross([1,0,0],n)),y=cross(n,x),out=[n]; for (const [far,deep] of [[0.06,0.05],[0.04,0.1]]){ for (let k=0;k<8;k++){ const w=k*Math.PI/4,h=this.soup.nearest(mad(mad(mad(p,x,far*cos(w)),y,far*sin(w)),n,-deep),0.09); if (h){ out.push(h.n); } } } return out;
  }
  bound(o,n,d){ const g=ground[o.mat]||ground.stone; return g[dot(d,n)<-0.5?1:0]+900*Math.max(0,...o.feel.map(m=>dot(m,d))); }
  strength(o,n){ if (o.k!==undefined){ return (cord[o.mat]||cord.rope)/1400; } return Math.min(1,(ground[o.mat]||ground.stone)[0]/1400*(0.45+0.55*smooth(0,0.4,Math.max(n[1],...o.feel.map(m=>m[1]*0.4))))); }
  slide(){
    const S=this.strands; for (const l of this.limbs){ const g=l.grip; if (!g||g.offer){ continue; } const p=this.tree.at(l.end,g.local),e=sub(p,this.spot(g)),far=len(e);
      if (g.k===undefined){ const h=this.soup.nearest(p,0.06); if (!h){ this.drop(l); continue; } if (!g.to){ g.p=h.p; l.n=norm(lerp(l.n,h.n,0.1)); g.f=norm(onPlane(g.f,l.n)); } if (dist(g.p,g.felt)>0.03){ g.feel=null; l.mat=h.mat; } continue; }
      const s=S.segs[g.k],a=sub(S.at(s.b),S.at(s.a)),L=len(a),x=dot(e,a)/L; if (far>0.15){ this.drop(l); continue; } if (Math.abs(x)<0.015 || !g.full){ continue; } g.t+=(x-Math.sign(x)*0.012)/L; const step=Math.sign(x),next=S.segs[g.k+step]; if (g.t>=0&&g.t<=1){ continue; } if (next?.strand===s.strand){ g.k+=step; g.t=step>0?0:1; } else if (s.strand.ends[step>0?1:0]){ g.t=clamp(g.t,0,1); } else { this.drop(l); }
    }
  }
  grips(h){
    const {tree:T,sys,strands:S}=this; for (const l of this.limbs){ const g=l.grip; if (!g){ continue; }
      const p=T.at(l.end,g.local),F=clutch*h,tied=g.k!==undefined,give=0.0015+(this.slack||0)*0.05,x=mul(l.n,l.side),y=mul(g.f,-1),z=cross(x,y),was=g.push,free=!tied&&!g.to&&!g.offer,pads=(tied?strap:palm).map(([dy,dz])=>{ const at=T.at(l.end,[g.local[0],g.local[1]+dy,g.local[2]+dz]); return {dy,dz,at,h:free?this.soup.nearest(at,0.05):null}; }).filter(c=>!free||c.h),m=pads.length; g.rows=[]; g.lines=[]; if (!g.feel){ g.felt=g.p; g.feel=this.feel(g.p,l.n); g.mat=l.mat; }
      for (const {dy,dz,at,h:rock} of pads){
        const s=tied?S.along(g.k,g.t,dz,T.dir(l.end,[0,0,1])):null,axis=tied?norm(sub(S.at(S.segs[s.k].b),S.at(S.segs[s.k].a))):null,one=tied?norm(onPlane(Math.abs(dot(l.n,axis))<0.9?l.n:g.f,axis)):l.n,two=axis||norm(onPlane(g.f,l.n)),e=sub(tied?S.on(s.k,s.t):rock?mad(at,l.n,Math.min(0,dot(sub(rock.p,at),l.n))):mad(mad(this.spot(g),y,dy),z,dz),at);
        for (const [a,n] of [one,two,cross(one,two)].entries()){ const hi=g.offer?300*h:tied?a===1?(cord[S.segs[g.k].strand.mat]||cord.rope)*h:F:a===0?0:this.bound(g,l.n,n)*h,lo=tied||g.offer?hi:this.bound(g,l.n,mul(n,-1))*h,r=sys.add(clamp(dot(e,n)/h*0.2,-0.5,0.5),-lo/m,hi/m,give*m,-1,0,(was?.[g.rows.length]||0)*0.9); T.linear(sys.J,r*dofs,l.end,...at,...n,1); if (tied){ const q=S.segs[s.k]; sys.node(r,q.a,...mul(n,s.t-1)); sys.node(r,q.b,...mul(n,-s.t)); } g.rows.push(r); g.lines.push(n); }
      }
      if (g.k===undefined || S.segs[g.k].strand.kind!=='rope'){ continue; } const s=S.segs[g.k].strand,len0=s.length[S.segs[g.k].i]+g.t*S.segs[g.k].l; for (const [on,node,L] of [[s.ends[0],s.first,len0],[s.ends[1],s.first+s.n-1,s.length.at(-1)-len0]]){ if (!on){ continue; } const a=S.at(node),d=sub(p,a),m=len(d); if (m<L-0.25 || m<0.05){ continue; } const r=sys.add(-Math.max((L-m)/h,-0.4),0,F,0.002+(this.slack||0)*0.05); T.linear(sys.J,r*dofs,l.end,...p,...mul(d,-1/m),1); }
    }
  }
  felt(list,h){
    const push=this.sys.push; for (const l of this.limbs){ l.load=0; l.up=[0,0,0]; if (l.grip){ l.grip.push=l.grip.rows.map(r=>push[r]); l.grip.full=l.grip.rows.some(r=>push[r]>this.sys.hi[r]*0.98&&push[r]>0||push[r]<this.sys.lo[r]*0.98&&push[r]<0); l.grip.pull=l.grip.push.reduce((v,f,i)=>mad(v,l.grip.lines[i],f),[0,0,0]); l.load=len(l.grip.pull)/h; } } this.butt=0; this.knees=0; this.lain=0; const T=this.tree;
    for (const c of list){ if (c.kind!==0){ continue; } const i=caps[c.cap].link,f=push[c.row]/h; if (!f){ continue; } const l=this.limbs.find(l=>l.end===i); if (l){ if (!l.hand){ l.load+=f; l.up=mad(l.up,[c.nx,c.ny,c.nz],f); l.mat=this.soup.mat[c.mat]; } } else if (i===0||links[i].name==='thigh'){ this.butt+=f; } else if (links[i].name==='shin'){ this.knees+=f; } else { this.lain+=f; } }
    for (const l of this.limbs){ l.touch=l.hand?l.load>25:false; } for (const c of list){ if (c.kind===0 && c.d<0.004){ const l=this.limbs.find(l=>!l.hand&&l.end===caps[c.cap].link); if (l && c.ny>-0.2){ l.touch=true; l.mat=this.soup.mat[c.mat]; if (!l.load){ l.up=mad(l.up,[c.nx,c.ny,c.nz],1.01); } } } }
    for (const l of this.limbs){ l.firm=mix(l.firm||0,l.touch?1:0,0.2); if (!l.hand && len(l.up)>1){ l.n=norm(lerp(l.n,norm(l.up),0.15)); } }
  }
  brush(h){
    const {strands:S,sys,tree:T,box}=this,E=T.ends,P=S.p; for (const s of S.live){ if (s.kind!=='grass'){ continue; } for (let k=s.first+1;k<s.first+s.n;k++){
      if (sys.full()){ return; } const x=P[k*3],y=P[k*3+1],z=P[k*3+2]; if (x<box[0]-0.02||y<box[1]-0.02||z<box[2]-0.02||x>box[3]+0.02||y>box[4]+0.02||z>box[5]+0.02){ continue; }
      for (let i=0;i<caps.length;i++){
        const c=caps[i],e=i*6,a=E[e],b=E[e+1],d=E[e+2],ux=E[e+3]-a,uy=E[e+4]-b,uz=E[e+5]-d,t=clamp(((x-a)*ux+(y-b)*uy+(z-d)*uz)/(ux*ux+uy*uy+uz*uz),0,1),qx=a+ux*t,qy=b+uy*t,qz=d+uz*t,m=Math.sqrt((x-qx)**2+(y-qy)**2+(z-qz)**2); if (m>c.r+0.02 || m<1e-6){ continue; }
        const nx=(x-qx)/m,ny=(y-qy)/m,nz=(z-qz)/m,v=T.speed(c.link,[qx,qy,qz]),r=sys.light(v[0]*nx+v[1]*ny+v[2]*nz+(c.r+0.02-m)/h*0.2,0,1e9); sys.node(r,k,nx,ny,nz); break;
      }
    } }
  }
  relative(link,base,p,n,weight,want){ const {tree:T,sys}=this; weight*=1-(this.slack||0); T.linear(sys.row,0,link,...p,...n,1); if (base>=0){ T.linear(sys.row,0,base,...p,...n,-1); } sys.task(weight,want); }
  turned(link,base,n,weight,want){ const {tree:T,sys}=this; weight*=1-(this.slack||0); T.angular(sys.row,0,link,...n,1); if (base>=0){ T.angular(sys.row,0,base,...n,-1); } sys.task(weight,want); }
  toward(link,q){ return quat.log(quat.mul(q,quat.back(this.tree.world[link]))); }
  goalOf(l){ return l.aim||(!l.hand&&l.work!==false&&l.state==='planted'&&l.firm<0.3&&l.spot&&dist(this.tree.joint(l.root),l.spot.p)<0.92?{p:l.spot.p,v:[0,0,0],q:l.spot.q}:null); }
  fold(l,aim){ const T=this.tree,up=links[l.mid].at[1],low=links[l.end].at[1],end=sub(aim.p,sub(l.at,T.joint(l.end))),d=clamp(dist(T.joint(l.root),end),0.12,-up-low-0.004),c=(d*d-up*up-low*low)/(2*up*low); return Math.max(0.12,acos(clamp(c,-1,1))); }
  elbow(l,r,p,dir){ const a=links[l.mid].at[1],b=links[l.end].at[1],e=sub(p,r),h=clamp(len(e),0.08,-a-b-0.01),x=(h*h+a*a-b*b)/(2*h),n=norm(e); return mad(mad(r,n,x),norm(onPlane(dir,n)),Math.sqrt(Math.max(0,a*a-x*x))); }
  supports(){ return this.limbs.filter(l=>l.hand?l.grip:l.state==='planted'&&l.firm>0.3&&!(l.drag>0.5)); }
  muscles(h){
    const {tree:T,sys}=this,all=this.supports(),P=this.pelvis,total=all.reduce((a,l)=>a+(l.hand?0.5:1),0)||1,keep=this.keep=1,strength=(1-this.rest)*(1-this.lax),axes=[[1,0,0],[0,1,0],[0,0,1]];
    const B=T.joint(part.chest),twist=limit(mul(this.toward(part.chest,this.bust),1/0.14*keep),5),w=this.m*h/beatOf,turn=limit(mul(this.toward(0,this.face),1/0.14*keep),5);
    for (const l of all){ const k=(l.hand?0.5:1)/total; for (let a=0;a<3;a++){ this.relative(l.hand?part.chest:0,l.end,l.hand?B:P,axes[a],w*k*strength,(l.hand?this.vc:this.vd)[a]+(a===1?9.81*beatOf:0)); this.turned(l.hand?part.chest:0,l.end,axes[a],(1-this.lax)*k*keep*9*h/0.03,(l.hand?twist:turn)[a]); } }
    this.push=turn; const busy=new Set(this.limbs.filter(l=>l.hand&&(l.aim||l.grip&&(l.grip.k===undefined||l.load>150))).map(l=>l.end)); 
    const calm=(this.rest===1&&this.still?1:0)*(1-this.lax); links.forEach((l,i)=>{
      const k=l.rest; if (!k){ return; } if (i===part.pack){ for (let a=0;a<3;a++){ sys.hold(l.dof+a,mix(0.03,0.03,this.borne),mix(clamp(-quat.turn(T.world[l.parent],quat.log(T.rel[i]))[a]/0.2,-4,4),0,this.borne)); } return; } const lax=Math.max(this.lax,this.limbs.find(o=>o.root===i||o.mid===i||o.end===i)?.lax||0),loose=(i===part.head?1:mix(1,0.03,lax))*(this.air>0.25||this.sat&&i>3?0.4:1)*(1-(this.slack||0)),want=this.pose[i],most=mix(7,1,lax);
      if (l.hinge){ sys.hold(l.dof,Math.max(0.3*k*loose,calm),clamp((want-T.angle[i])/mix(0.12,0.5,lax),-most,most)); return; }
      const e=quat.turn(T.world[l.parent],quat.log(quat.mul(want,quat.back(T.rel[i])))),q=Math.max(k*(i<3?1.3:i<4?0.2:busy.has(i)?0.03:0.12)*loose,i===part.head?0:calm); for (let a=0;a<3;a++){ if (this.lax&&(i===1||i===2)){ const r=sys.add(clamp(e[a]/0.3,-3,3),-40*this.lax*h,40*this.lax*h,0.02); T.angular(sys.J,r*dofs,i,...axes[a],1); T.angular(sys.J,r*dofs,l.parent,...axes[a],-1); } sys.hold(l.dof+a,q,i===part.head?clamp(e[a]/0.06,-12,12):clamp(e[a]/mix(0.12,0.5,lax),-most,most)); }
    });
    for (const l of this.limbs){
      const base=l.hand?part.chest:0,aim=this.goalOf(l); if (aim){ const p=l.at,want=limit(add(mul(sub(aim.p,p),1/0.045),aim.v),l.hand?4:6),v=T.speed(base,p); for (let a=0;a<3;a++){ if (l.aim){ const F=(l.hand?260:420)*h,r=sys.add(want[a]-v[a],-F,F,0.02); T.linear(sys.J,r*dofs,l.end,...p,...axes[a],1); T.linear(sys.J,r*dofs,base,...p,...axes[a],-1); } else { this.relative(l.end,base,p,axes[a],1,want[a]-v[a]); } } }
      if (aim?.bend){ const p=T.joint(l.mid),want=limit(mul(sub(this.elbow(l,T.joint(l.root),add(aim.p,sub(T.joint(l.end),l.at)),aim.bend),p),1/0.08),5),v=T.speed(base,p); for (let a=0;a<3;a++){ this.relative(l.mid,base,p,axes[a],0.6,want[a]-v[a]); } }
      if (l.grip?.bend){ const j=T.joint(l.mid),want=limit(mul(sub(this.elbow(l,T.joint(l.root),T.joint(l.end),l.grip.bend),j),1/0.15),2),v=T.speed(base,j); for (let a=0;a<3;a++){ this.relative(l.mid,base,j,axes[a],0.2,want[a]-v[a]); } }
      const face=aim?.q; if (face){ const e=limit(mul(this.toward(l.end,face),1/0.1),9),v=T.spin(l.mid),k=l.hand?0.06:0.3*(1-0.9*this.borne); for (let a=0;a<3;a++){ this.turned(l.end,l.mid,axes[a],k,e[a]-v[a]); } }
    }
  }
  balance(h){
    const {tree:T,sys}=this,all=this.supports(); const k=(1-(this.slack||0))*tune.forgiveness*h*this.sure*(1-this.rest*(1-this.tall)*(1-this.lax)),hold=mix(2000,60,this.lax),axes=[[1,0,0],[0,1,0],[0,0,1]];
    for (let a=0;a<3;a++){ const r=sys.add(this.push[a],-hold*k*this.keep,hold*k*this.keep,0.01); T.angular(sys.J,r*dofs,0,...axes[a],1); const F=(all.length?a===1?600:1500:0)*(1-this.lax),q=sys.add(this.vd[a],-F*k*this.keep,F*k*this.keep,0.002); T.linear(sys.J,q*dofs,0,...this.pelvis,...axes[a],1); const c=this.byHand*0.5,s=sys.add(this.vc[a],-F*c*k*this.keep,F*c*k*this.keep,0.002); T.linear(sys.J,s*dofs,part.chest,...T.joint(part.chest),...axes[a],1); }
  }
}
