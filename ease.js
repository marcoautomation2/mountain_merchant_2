import {add,sub,mul,mad,dot,cross,len,dist,norm,flat,clamp,mix,smooth,limit,onPlane,up,yawOf,wrap} from './vec.js';
import {Tree,links,caps,selfPairs,part,size,quat,dofs as nd} from './tree.js';
import {Touch} from './contact.js';
const palmOut=0.028,reachMost=size.upperArm+size.foreArm+size.palm-0.02;
export const ease={pin:2500,turn:24,clear:4000,limit:600,lift:90,leg:9000,arm:500,balance:260,upright:16,gaze:5,leash:12,haul:400,draw:1200,hug:0.012};
export const turned=(x,y,z)=>{ const [a,b,c]=x,[d,e,f]=y,[g,h,i]=z,t=a+e+i; let q; if (t>0){ const s=Math.sqrt(t+1)*2; q=[s/4,(f-h)/s,(g-c)/s,(b-d)/s]; } else if (a>e&&a>i){ const s=Math.sqrt(1+a-e-i)*2; q=[(f-h)/s,s/4,(d+b)/s,(g+c)/s]; } else if (e>i){ const s=Math.sqrt(1+e-a-i)*2; q=[(g-c)/s,(d+b)/s,s/4,(h+f)/s]; } else { const s=Math.sqrt(1+i-a-e)*2; q=[(b-d)/s,(g+c)/s,(h+f)/s,s/4]; } return quat.unit(q); };
const toward=(a,b)=>{ const x=cross(a,b),s=len(x); return mul(x,s>1e-6?Math.atan2(s,dot(a,b))/s:0); };
const axes=[[1,0,0],[0,1,0],[0,0,1]],damp=new Float64Array(nd).fill(0.6); damp.fill(120,0,3); damp.fill(8,3,6);
const weight=links.map((l,i)=>i===0?0:i<3?6:i===part.head?1.5:l.name==='upper'?0.7:l.name==='fore'?0.35:l.name==='hand'?0.6:l.name==='thigh'?1.1:l.name==='shin'?0.25:l.name==='foot'?1.5:0);
export class Ease{
  constructor(){ this.tree=new Tree(); this.touch=new Touch(); this.A=new Float64Array(nd*nd); this.b=new Float64Array(nd); this.row=new Float64Array(nd); this.u=new Float64Array(nd); }
  follow(T){ this.tree.load(T.save()); }
  put(w,e){ const {A,b,row}=this; for (let i=0;i<nd;i++){ const r=row[i]*w; if (r===0){ continue; } b[i]+=r*e; for (let j=0;j<=i;j++){ A[i*nd+j]+=r*row[j]; } } row.fill(0); }
  point(i,p,n,w,e){ this.tree.linear(this.row,0,i,p[0],p[1],p[2],n[0],n[1],n[2],1); this.put(w,e); }
  pin(i,p,to,w,most=0.12){ const e=limit(sub(to,p),most); for (let a=0;a<3;a++){ this.point(i,p,axes[a],w,e[a]); } }
  spin(i,base,n,w,e){ this.tree.angular(this.row,0,i,n[0],n[1],n[2],1); if (base>=0){ this.tree.angular(this.row,0,base,n[0],n[1],n[2],-1); } this.put(w,e); }
  align(i,base,v,w,most=0.5){ const e=limit(v,most); for (let a=0;a<3;a++){ this.spin(i,base,axes[a],w,e[a]); } }
  push(i,p,f){ const {b,row}=this; this.tree.linear(row,0,i,p[0],p[1],p[2],f[0],f[1],f[2],1); for (let k=0;k<nd;k++){ b[k]+=row[k]; row[k]=0; } }
  span(i,p,q,L,w,both=false){ const d=sub(p,q),m=len(d); if (m>L || both){ this.point(i,p,mul(d,1/m),w,clamp(L-m,-0.12,0.12)); } }
  behind(soup,i,B){ const E=this.tree.ends; let any=false; for (const o of [i*6,i*6+3]){ const q=[E[o],E[o+1],E[o+2]],a=[B[o],B[o+1],B[o+2]],v=sub(q,a),d=len(v),h=d>0.03&&soup.ray(a,mul(v,1/d),d); if (h&&soup.inside(...q)){ any=true; this.touch.add(dot(sub(q,h.p),h.n)-caps[i].r,i,0,-1,0,...h.n,...q,0,0,0); } } return any; }
  tip(l){ return this.tree.at(l.end,l.hand?[-l.side*palmOut,-size.palm,0]:[0,-size.ankle,-0.05]); }
  wish(ask){
    const T=this.tree,C=T.C,M=T.mass,m=M.reduce((a,x)=>a+x,0),c=T.centre().c,{low,lift,pull}=ask,E=ease,P=T.joint(0);
    const top=ask.limbs.filter(h=>h.l.hand&&h.bear),above=pull*(top.length?smooth(0,0.35,Math.min(...top.map(h=>h.p[1]))-T.joint(part.chest)[1]):0),hold=h=>h.l.hand||!h.bear?1:1-above*smooth(0.8,0.9,dist(T.joint(h.l.root),h.p)); for (const h of ask.limbs){
      const {l,p,q,bear,next,near,share=1}=h,held=hold(h),k=(h.k??1)*held,at=this.tip(l); this.pin(l.end,at,p,E.pin*k); if (q){ this.align(l.end,-1,quat.log(quat.mul(q,quat.back(T.world[l.end]))),E.turn*k*(h.firm??1)*(0.1+0.9*share)); }
      if (h.rise>0){ this.push(l.mid,T.joint(l.mid),mul(add(mul(up,0.5),mul(T.dir(0,[l.side,0,0]),1)),40*h.rise)); }
      if (next){ const s=T.joint(l.root); if (l.hand){ this.span(part.chest,s,next,reachMost-0.03,300*near); } else { this.span(0,s,next,0.93,300*near); } }
      if (!l.hand && bear){ const s=T.joint(l.root),tall=s[1]-Math.max(at[1]+0.44,Math.min(at[1]+mix(h.long,0.44,low),...ask.limbs.filter(o=>o.l.hand&&o.bear).map(o=>o.p[1]+0.45))); this.span(0,s,at,h.long,E.leg*share*share*held); if (tall>0){ this.point(0,s,up,E.leg*share*share,-Math.min(tall,0.12)); } } if (bear && l.work && ask.steady<1){ const s=T.joint(l.root),d=flat(sub(at,s)),m=len(d),e=l.work>0?Math.min(0,m-l.work):Math.max(0,m+l.work); if (e){ const v=mul(d,1/m); for (const i of [0,part.chest]){ this.point(i,T.joint(i),v,E.draw*(1-ask.steady)*0.5,clamp(e,-0.12,0.12)); } } } if (l.hand && bear){ this.span(part.chest,T.joint(l.root),at,reachMost,E.leg); }
    }
    if (ask.leash){ const {p,q,k}=ask.leash; this.pin(0,P,p,E.leash*k); this.align(0,-1,quat.log(quat.mul(q,quat.back(T.world[0]))),k*0.25); for (const [i,at] of ask.leash.mids){ const j=T.joint(i),w=smooth(0.06,0.25,dist(j,at)); if (w){ this.pin(i,j,at,900*w); } } } if (ask.seat){ const {p,q}=ask.seat; for (const a of [0,2]){ this.point(0,P,axes[a],600,clamp(p[a]-P[a],-0.12,0.12)); } this.spin(0,-1,up,60,clamp(dot(quat.log(quat.mul(q,quat.back(T.world[0]))),up),-0.5,0.5)); } if (ask.face){ const f=T.dir(0,[0,0,-1]),u=T.dir(0,up); this.spin(0,-1,up,ask.face.w,clamp(wrap(ask.face.yaw-yawOf(mad(f,u,-f[1]))),-0.6,0.6)); }
    for (let i=0;i<links.length&&ask.steady<1;i++){ this.push(i,[C[i*3],C[i*3+1],C[i*3+2]],[0,-E.lift*0.3*(1-ask.steady)*M[i]/m,0]); } this.push(part.chest,T.joint(part.chest),[0,E.lift*lift,0]); if (pull){ const s=T.joint(part.chest),h=ask.limbs.filter(h=>h.l.hand&&h.bear); this.push(part.chest,s,[0,E.lift*pull*2*Math.max(ask.steady,h.length?smooth(0,0.35,Math.min(...h.map(x=>x.p[1]))-s[1]):0),0]); if (h.length){ const to=sub(mul(h.reduce((a,x)=>add(a,flat(x.p)),[0,0,0]),1/h.length),flat(s)),far=len(to),e=mul(to,clamp(far-0.36*(1-smooth(0.12,0.5,s[1]-Math.max(...h.map(x=>x.p[1])))),0,0.12)/(far+1e-6)); for (const a of [0,2]){ const w=E.haul*pull*smooth(-0.05,0.15,s[1]-Math.max(...h.map(x=>x.p[1]))); this.point(part.chest,s,axes[a],w,e[a]); this.point(0,P,axes[a],w*(1-ask.steady),e[a]); } } }
    if (ask.x){ for (const a of [0,2]){ for (let i=0;i<links.length;i++){ T.linear(this.row,0,i,C[i*3],C[i*3+1],C[i*3+2],a?0:1,0,a?1:0,M[i]/m); } this.put(E.balance*ask.steady,clamp(ask.x[a]-c[a],-0.15,0.15)); } }
    if (ask.face0){ const {n,gap}=ask.face0; this.point(part.chest,T.joint(part.head),n,300*ask.steady,gap); }
    if (ask.trunk){ const {a,f,w}=ask.trunk,z=mul(norm(onPlane(f,a)),-1),x=cross(a,z),q=turned(x,a,z); for (const i of [0,part.chest]){ this.align(i,-1,quat.log(quat.mul(q,quat.back(T.world[i]))),E.upright*2*w,0.6); } } for (const [i,w] of [[0,1],[part.chest,0.5]]){ this.align(i,-1,toward(T.dir(i,up),ask.up||up),E.upright*w*ask.upright); } this.align(part.head,-1,add(toward(T.dir(part.head,[0,0,-1]),ask.gaze),mul(ask.gaze,dot(cross(T.dir(part.head,up),up),ask.gaze))),E.gaze);
  }
  round(ask,soup){
    const {tree:T,A,b,touch,u}=this,E=T.ends; A.fill(0); b.fill(0); for (let i=0;i<nd;i++){ A[i*nd+i]=damp[i]; }
    links.forEach((l,i)=>{ const w=weight[i]; if (!w){ return; } const want=ask.pose[i]; if (l.hinge){ A[l.dof*nd+l.dof]+=w; b[l.dof]+=w*clamp(want-T.angle[i],-0.5,0.5); } else { const e=limit(quat.turn(T.world[l.parent],quat.log(quat.mul(want,quat.back(T.rel[i])))),0.5); for (let a=0;a<3;a++){ A[(l.dof+a)*nd+l.dof+a]+=w; b[l.dof+a]+=w*e[a]; } } });
    links.forEach((l,i)=>{
      if (l.hinge){ const a=T.angle[i]; for (const [gap,k] of [[a-l.range[0],1],[l.range[1]-a,-1]]){ if (gap<0.12){ A[l.dof*nd+l.dof]+=ease.limit; b[l.dof]+=ease.limit*k*(0.12-gap); } } return; } if (!l.ball){ return; }
      const v=T.dir(i,up); for (const c of l.cones){ const d=T.dir(i,c.of),a=T.dir(l.parent,c.dir),x=cross(d,a),s=len(x),gap=Math.atan2(s,dot(a,d))-c.angle; if (gap<0.12){ this.spin(i,l.parent,mul(x,-1/(s||1)),ease.limit,Math.min(0.4,0.12-gap)); } }
      const {w,low,high}=T.twist(i); for (const [gap,k] of [[w-low,1],[high-w,-1]]){ if (gap<0.12){ this.spin(i,l.parent,mul(v,k),ease.limit,Math.min(0.4,0.12-gap)); } }
    });
    touch.clear(); for (let i=0;i<caps.length;i++){ if (!ask.touching?.has(caps[i].link)&&!this.behind(soup,i,ask.from.ends)){ touch.world(soup,i,E,i*6,caps[i].r,0.03,0); } }
    for (const [i,j] of selfPairs){ touch.both(i,E,i*6,caps[i].r,j,E,j*6,caps[j].r,0.012,1); }
    for (let k=0;k<touch.n;k++){ const c=touch.list[k],room=c.kind?0.012:ease.hug,e=Math.min(0.06,room-c.d); if (e<=0){ continue; } T.linear(this.row,0,caps[c.cap].link,c.px,c.py,c.pz,c.nx,c.ny,c.nz,1); if (c.kind){ T.linear(this.row,0,caps[c.other].link,c.px,c.py,c.pz,c.nx,c.ny,c.nz,-1); } this.put(ease.clear,e); }
    this.wish(ask);
    for (let j=0;j<nd;j++){ for (let i=j;i<nd;i++){ let s=A[i*nd+j]; for (let k=0;k<j;k++){ s-=A[i*nd+k]*A[j*nd+k]; } A[i*nd+j]=i===j?Math.sqrt(s):s/A[j*nd+j]; } }
    for (let i=0;i<nd;i++){ let s=b[i]; for (let k=0;k<i;k++){ s-=A[i*nd+k]*u[k]; } u[i]=s/A[i*nd+i]; } for (let i=nd-1;i>=0;i--){ let s=u[i]; for (let k=i+1;k<nd;k++){ s-=A[k*nd+i]*u[k]; } u[i]=s/A[i*nd+i]; }
    let far=0; for (let i=0;i<nd;i++){ far=Math.max(far,Math.abs(u[i])/(i<3?0.05:0.25)); } T.move(u,1/Math.max(1,far)); this.moved=far; return far;
  }
}
export const carried=(list,height,m)=>{
  const C=[0,0,0,0,0,0,0,0,0]; for (const s of list){ for (let a=0;a<3;a++){ for (let b=0;b<3;b++){ C[a*3+b]+=(a===b?s.side:0)+(s.along-s.side)*s.n[a]*s.n[b]; } } }
  const [a,b,c,,e,f,,,i]=C,det=a*(e*i-f*f)-b*(b*i-f*c)+c*(b*f-e*c),x=[(c*f-b*i)/det,(a*i-c*c)/det,(b*c-a*f)/det]; let px=0,pz=0; const loads=[];
  for (const s of list){ const k=(s.along-s.side)*dot(s.n,x),g=[s.side*x[0]+k*s.n[0],s.side*x[1]+k*s.n[1],s.side*x[2]+k*s.n[2]]; px+=s.p[0]*g[1]-(s.p[1]-height)*g[0]; pz+=s.p[2]*g[1]-(s.p[1]-height)*g[2]; loads.push(g); } return {x:[px,0,pz],loads};
};
