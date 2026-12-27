import {add,sub,mul,mad,dot,cross,len,dist,norm,lerp,flat,clamp,mix,smooth,limit,onPlane,up,forward,right,yawOf,wrap} from './vec.js';
import {links,caps,part,size,quat,limbs as chains} from './tree.js';
import {Body,tune,names} from './body.js';
import {pair} from './contact.js';
export {tune,names};
const firm={bark:1,wood:0.9,rope:1,tuft:0.8,stone:0.85,slab:0.4,wet:0.4,grass:0.3,dirt:0.3,scree:0.35,wall:0.4},grades=[0,0.45,-0.35,0.95],long=size.thigh+size.shin+size.ankle,reach=size.upperArm+size.foreArm+size.palm;
const turned=(x,y,z)=>{ const [a,b,c]=x,[d,e,f]=y,[g,h,i]=z,t=a+e+i; let q; if (t>0){ const s=Math.sqrt(t+1)*2; q=[s/4,(f-h)/s,(g-c)/s,(b-d)/s]; } else if (a>e&&a>i){ const s=Math.sqrt(1+a-e-i)*2; q=[(f-h)/s,s/4,(d+b)/s,(g+c)/s]; } else if (e>i){ const s=Math.sqrt(1+e-a-i)*2; q=[(g-c)/s,(d+b)/s,s/4,(h+f)/s]; } else { const s=Math.sqrt(1+i-a-e)*2; q=[(b-d)/s,(g+c)/s,(h+f)/s,s/4]; } return quat.unit(q); };
const palmOut=0.028,soleFrame=(n,fwd)=>{ const z=mul(norm(onPlane(fwd,n)),-1); return turned(cross(n,z),n,z); },palmFrame=(side,n,f)=>{ const x=mul(n,side),y=mul(norm(onPlane(f,n)),-1); return turned(x,y,cross(x,y)); };
const spun=(yaw,pitch=0,roll=0)=>quat.mul(quat.mul(quat.exp(0,yaw,0),quat.exp(pitch,0,0)),quat.exp(0,0,roll));
export class Merchant extends Body{
  place(p,yaw,seat){ this.face=spun(yaw); this.pose=links.map(()=>[1,0,0,0]); this.turnTo=yaw; this.tuck=false; this.leap=null; this.sink=0; this.over=null; this.turning=[0,0,0]; this.lying=0; this.lain=0; this.rising=-9; this.askew=0; super.place(p,yaw,seat); this.glance={...this.view}; this.front=yaw; for (const l of this.limbs){ l.cmd=null; l.aim=null; l.swing=null; l.spot=null; } this.stretch=0.96; }
  get rump(){ return this.sat; }
  get feet(){ return this.limbs.slice(2); }
  get hands(){ return this.limbs.slice(0,2); }
  get ahead(){ const T=this.tree,f=T.dir(0,[0,0,-1]); return yawOf(mad(f,T.dir(0,up),-f[1])); }
  watch(yaw,pitch){ const far=this.sat?2.2:1.5,a=wrap(yaw-this.ahead); this.view={yaw:yaw+clamp(a,-far,far)-a,pitch:clamp(pitch,-1.5,1.4)}; return Math.abs(a)<=far; }
  hip(l){ return this.tree.joint(l.root); }
  pair(l){ const o=this.limbs[l.i^1]; return l.press!==null&&o.press!==null&&(l.hand?this.hands.every(h=>h.grip)&&Math.abs(l.press-o.press)<0.35:Math.abs(l.press-o.press)<0.15)?o:null; }
  press(i){ const l=this.limbs[i]; this.beat=clamp(this.t-this.lastPress,0.2,1.2); this.lastPress=this.t; l.press=this.t; this.fund(1); }
  cancel(){ for (const l of this.limbs){ l.press=null; } }
  release(i){
    const l=this.limbs[i]; if (l.press===null){ return; } this.fund(1); const mate=this.pair(l); if (mate){ this.together(l,mate,this.t-Math.max(l.press,mate.press)); l.press=mate.press=null; return; }
    const k=this.ghost(l),slow=this.t-this.last>0.7; this.last=this.t; const tap=this.t-l.press<0.14; l.press=null;
    if (l.hand && tap){ this.drop(l); return; } if (k){ l.cmd={to:k,pace:slow?0.62:1,t:this.t}; }
  }
  together(l,o,held){
    if (l.hand){ this.tuck=held>0.2; if (held<=0.2){ this.drop(l); this.drop(o); } return; } if (held>0.2 && !this.sat){ if (this.low>0.9 || this.low>0.6 && this.butt>200){ this.fall(true); } return; }
    const afoot=this.supports().some(s=>!s.hand),down=!afoot&&this.butt+this.lain>100; if (!this.sat && down){ this.hands.forEach(l=>this.drop(l)); } if (this.sat || down){ this.rise(); return; } if (afoot){ const q=this.target(),d=sub(flat(q.p),flat(this.pelvis)),far=len(d); this.leap={t:this.low>0.3?this.t-0.15:this.t,v:add(mul(norm(d),clamp(far*0.9,0.4,1.9)),[0,2.5+this.low+(q.near?clamp(q.p[1]-this.pelvis[1]+1,-0.4,0.6):0),0])}; this.low=Math.min(this.low,0.35); }
  }
  fall(squat){ this.sat=true; this.low=0.8; this.leap=null; for (const l of this.feet){ this.drop(l); l.state='planted'; l.spot=null; } if (squat){ this.feet.forEach(l=>this.settle(l,0.65)); } }
  fund(k){ this.energy=Math.max(this.energy,k*tune.energy); this.paid=Math.max(this.paid,this.t+k*tune.time); }
  rise(){ this.fund(4); this.sat=false; this.low=0; this.rising=this.t; for (const l of this.feet){ l.landed=0; } }
  strained(l){ const T=this.tree,f=T.dir(l.end,[0,0,-1]),a=-l.side*wrap(yawOf(f)-yawOf(T.dir(0,[0,0,-1]))),d=sub(l.at,this.pelvis),x=l.side*dot(d,right(this.turnTo)),z=dot(d,forward(this.turnTo)); return a<-0.7||a>1.25||dot(T.dir(l.end,up),l.n)<0.8||x<-0.03||x>0.4||z<-0.4||z>0.5; }
  settle(l,ahead){ const P=this.pelvis,p=mad(mad(P,right(this.turnTo),l.side*0.14),forward(this.turnTo),ahead),k=this.footing(l,p[0],p[2],P[1]-0.3,0.2,this.sat?0.5:0.75); if (k){ l.cmd={to:k,pace:1,t:this.t}; } return k; }
  drop(l){ l.grip=null; l.offer=null; l.state='free'; l.aim=null; l.swing=null; l.cmd=null; }
  target(){ const e=this.eye,d=this.gaze(),h=this.soup.ray(e,d,30); return h?{p:h.p,n:h.n,mat:h.mat,near:true}:{p:mad(e,d,30),n:up,near:false}; }
  ghost(l){ const t=this.t-l.press; return this.pair(l)?null:l.hand?this.reachFor(l,t):this.before(l,this.stepFor(l,t)); }
  stepFor(l,t){
    const q=this.target(),P=add(this.pelvis,mul(limit(flat(this.v),1.8),0.3)),free=!this.hands.some(h=>this.grasp(h)),bend=wrap(this.view.yaw-this.turnTo),base=this.turnTo+(free?clamp(bend,l.side>0?-0.9:-0.5,l.side>0?0.5:0.9):0),g=forward(free?base:this.view.yaw),ground=l.at,home=add(flat(P),mul(right(base),l.side*0.11)),other=this.limbs[l.i^1],far=len(sub(flat(q.p),flat(P))),near=q.near&&far<1.15;
    const to=near?sub(flat(q.p),home):mul(g,1),d=near&&len(to)>0.12?norm(to):g,most=near?Math.max(0.12,len(to)):0.72,going=smooth(0.15,0.6,dot(flat(this.v),d)),quick=tune.sweep*1.4,slow=Math.min(t,0.18),s=Math.min(mix(quick*(slow*slow/0.36+t-slow)-0.6+Math.min(0.5,0.6*Math.max(0,-dot(flat(this.v),d))),clamp(dot(sub(flat(ground),home),d),-0.6,0.5)-0.22+tune.sweep*t,going),most),aim=mad(home,d,s),apart=mad(aim,right(base),l.side*Math.max(0,0.07-l.side*dot(sub(aim,other.at),right(base)))),span=flat(sub(apart,other.at)),c=free&&other.state==='planted'?add(flat(other.at),limit(span,0.9)):aim;
    const rise=near?mix(ground[1],q.p[1],clamp(s/most,0,1)):ground[1]; const wall=this.against(l,q); if (wall){ return wall; } const y=clamp(rise,ground[1]-0.8,ground[1]+0.85); return this.footing(l,c[0],c[2],y,near?0.12:0.16,0.75,base)||this.footing(l,c[0],c[2],y,0.7,0.75,base);
  }
  before(l,k){
    if (!k || this.hands.some(h=>this.grasp(h))){ return k; } const a=l.at,e=sub(flat(k.p),flat(a)),d=norm(e),n=Math.ceil(len(e)/0.06),low=k.p[1]>a[1]+0.5?a[1]:Math.max(a[1],k.p[1]);
    const shut=c=>[0.3,0.5,0.7,0.95,1.2].some(y=>{ const p=[c[0],low+y,c[2]],h=this.soup.nearest(p,0.14); return h&&dot(sub(h.p,p),d)>0.5*h.d; });
    for (let i=0;i<=n;i++){ if (shut(mad(a,e,i/n))){ const b=mad(a,e,Math.max(0,i-1)/n); return this.footing(l,b[0],b[2],a[1],0.06); } } return k;
  }
  along(l,v){ for (const c of this.touch.list.slice(0,this.touch.n)){ const n=norm([c.nx,0,c.nz]),k=dot(v,n); if (c.kind===0 && c.d<0.01 && Math.abs(c.ny)<0.6 && caps[c.cap].link===l.end && k<0){ v=mad(v,n,-k); } } return v; }
  against(l,q){ const hip=this.tree.joint(l.root); return q.near && q.n[1]<0.5 && q.n[1]>-0.3 && this.hands.some(h=>h.grip&&h.q>0.6) && dist(q.p,hip)<long-0.02 && q.p[1]<hip[1]-0.1 && !this.footing(l,q.p[0]+q.n[0]*0.06,q.p[2]+q.n[2]*0.06,q.p[1],0.1,0.12)?{p:q.p,n:q.n,fwd:norm(onPlane(up,q.n)),q:0.4,mat:q.mat}:null; }
  footing(l,x,z,y,wide=0.14,band=0.75,base=this.turnTo){
    let best=null,score=-9; const P=this.pelvis;
    for (const [i,j] of [[0,0],[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,1],[1,-1],[-1,-1]]){
      const px=x+i*wide/2,pz=z+j*wide/2,all=this.soup.supports(px,pz).filter(h=>h.n[1]>0.5 && h.y>P[1]-1.75 && h.y<P[1]+(this.sat?0.1:-0.1) && Math.abs(h.y-y)<band);
      for (const h of all.slice(-3)){
        for (const g of grades){
          const yaw=base-l.side*g,f=forward(yaw),r=right(yaw); let on=0,top=h.y,sum=[0,0,0]; const pts=[]; for (const [a,b] of [[-0.03,0.09],[0.03,0.09],[-0.03,-0.1],[0.03,-0.1]]){ const s=this.soup.supports(px+r[0]*a-f[0]*b,pz+r[2]*a-f[2]*b).filter(k=>Math.abs(k.y-h.y)<0.14).at(-1); if (s){ pts.push(s); top=Math.max(top,s.y); } }
          for (const s of pts){ if (top-s.y<0.07){ on++; } sum=add(sum,s.n); } const n=norm(add(sum,h.n)),wall=this.soup.nearest([px,top+0.2,pz],0.07);
          const v=on/4*0.8-(Math.hypot(i,j)*wide/2)*2.2-Math.abs(h.y-y)*0.9-Math.max(0,0.94-n[1])*0.8-Math.max(0,0.6-P[1]+h.y)*(this.sat?0:2.5)-Math.abs(g-(this.open||0))*0.22-(wall?0.35:0); if (v>score){ score=v; best={p:[px,h.y,pz],n,fwd:f,q:clamp(on/4*smooth(0.45,0.85,n[1]),0.05,1),mat:h.mat}; }
        }
      }
    }
    return best;
  }
  reachFor(l,t){
    const seen=this.target(),e=this.eye,d0=this.gaze(),t0=this.strands.ray(e,d0,Math.min(1.6,dist(seen.p,e))),q=t0?{p:mad(e,d0,t0)}:seen,s=this.tree.joint(l.root),v=sub(q.p,s),far=len(v),d=norm(v),most=Math.min(far,reach+0.1),c=mad(s,d,Math.min(0.22+1.9*t,most)); return this.handhold(l,c,far<reach+0.25?0.16:0.2);
  }
  fit(l,p,n,f,ahead=0){
    const T=this.tree,S=mad(T.joint(l.root),flat(this.v),ahead),A=links[l.root],H=links[l.end],a=size.upperArm,b=size.foreArm,chest=quat.back(T.world[part.chest]),hx=mul(n,l.side),hy=mul(f,-1),hq=turned(hx,hy,cross(hx,hy)),J=mad(mad(p,n,palmOut),f,-size.palm),e=sub(J,S),d=clamp(len(e),0.1,a+b-0.006),over=len(e)-d,u=norm(e);
    const x=(d*d+a*a-b*b)/(2*d),r=Math.sqrt(Math.max(0,a*a-x*x)),b1=norm(onPlane(add([0,-1,0],mul(right(this.turnTo),l.side*0.6)),u)),b2=cross(u,b1),cones=A.cones.map(c=>[T.dir(part.chest,c.dir),c.angle]),tight=g=>g>0.3?0:((0.3-g)/0.3)**2*(g<0?2:0.6),mid=T.joint(part.chest),body=q=>{ const c=T.inner(part.chest,sub(q,mid)); return Math.max(0,0.17-Math.hypot(c[0]-clamp(c[0],-0.07,0.07),c[1]-clamp(c[1],-0.2,0.12),c[2]))*15; }; let cost=1e9,bend=b1;
    for (let k=0;k<8;k++){
      const w=k*Math.PI/4,out=add(mul(b1,Math.cos(w)),mul(b2,Math.sin(w))),E=mad(mad(S,u,x),out,r),ud=mul(sub(E,S),1/a),fd=norm(sub(J,E)),y=mul(ud,-1),z=norm(mad(mul(fd,-1),ud,dot(fd,ud))),X=cross(y,z),fy=mul(fd,-1),fz=cross(X,fy);
      let v=over*12+Math.max(0,ud[1])*0.5+Math.max(0,0.05-dot(sub(E,p),n))*12+(1-Math.cos(w))*0.12+body(E)+body(lerp(E,J,0.5)); for (const [c,g] of cones){ v+=tight(Math.acos(clamp(dot(ud,c),-1,1))-g); } if (v>cost){ continue; }
      const m=quat.mul(quat.exp(-0.9,0,0),quat.mul(chest,turned(X,y,z))),tw=wrap(2*Math.atan2(m[2],m[0])); v+=tight(tw-A.twist[0])+tight(A.twist[1]-tw);
      const h=[dot(f,X),dot(f,fy),dot(f,fz)]; for (const c of H.cones){ v+=tight(Math.acos(clamp(dot(h,c.dir),-1,1))-c.angle); } const q=quat.mul(quat.back(turned(X,fy,fz)),hq),t=wrap(2*Math.atan2(q[2],q[0])); v+=tight(t-H.twist[0])+tight(H.twist[1]-t)+t*t*0.08+(1-dot(f,fd))*0.5; if (v<cost){ cost=v; bend=out; }
    }
    return {cost,bend};
  }
  rod(p){ let best=null,d=0.05; for (const [a,b,r1,r2] of this.soup.poles){ const e=sub(b,a),t=clamp(dot(sub(p,a),e)/dot(e,e),0,1),m=Math.abs(dist(p,lerp(a,b,t))-mix(r1,r2,t)); if (m<d){ d=m; best={c:lerp(a,b,t),axis:norm(e),r:mix(r1,r2,t)}; } } return best; }
  handhold(l,c,wide,far=3){
    const s=this.tree.joint(l.root),raw=[]; for (const o of this.offers){ if (dist(o.p,c)<0.4){ const n=norm(sub(s,o.p)); return {p:o.p,n,f:norm(onPlane(up,n)),q:1,hold:true,offer:o}; } }
    const around=(m,o)=>{ const n0=norm(onPlane(sub(s,m.c),m.axis)); for (let k=0;k<8;k++){ const w=k*Math.PI/4,n=add(mul(n0,Math.cos(w)),mul(cross(m.axis,n0),Math.sin(w))),p=mad(m.c,n,m.r); if (m.r>0.06 && dot(n,norm(sub(s,p)))<0.15){ continue; } if (o.k!==undefined){ raw.push({...o,p,n,...m}); continue; } const h=this.soup.nearest(p,0.07); if (h && dot(h.n,n)>0.7){ raw.push({...o,p:h.p,n:m.r>0.06?h.n:n,...m}); } } };
    const k=this.strands.nearest(c,wide+0.1); if (k){ around({c:k.p,axis:k.along,r:k.r},{q:firm[k.mat]??0.8,k:k.k,t:k.t,mat:k.mat,far:k.d-0.12,limp:k.strand.kind==='grass'}); }
    let rods=[]; for (const o of [[0,0,0],[0,0.1,0],[0,-0.1,0],mul(right(this.view.yaw),0.1),mul(right(this.view.yaw),-0.1)]){
      const h=this.soup.nearest(add(c,o),wide); if (!h || dot(sub(add(c,o),h.p),h.n)<-0.02){ continue; } const g={q:(firm[h.mat]??0.4)*(h.mat==='stone'?0.45+0.55*smooth(0,0.4,h.n[1]):1),mat:h.mat,far:dist(h.p,c)},m=(h.mat==='bark'||h.mat==='wood')&&this.rod(h.p);
      if (!m){ raw.push({...g,p:h.p,n:h.n}); } else if (!rods.some(q=>dist(q,m.c)<0.05)){ rods.push(m.c); around(m,g); }
    }
    const room=(o,f)=>{ const c=mad(o.p,o.n,palmOut+0.002); let v=0; for (const [a,r] of [[0.05,0.026],[-0.05,0.026],[-0.13,0.036]]){ const h=this.soup.nearest(mad(c,f,a),r); if (h){ v+=(r-h.d)*40+0.1; } } return v; };
    let best=null,score=-1e9; for (const o of raw){
      const base=o.q-o.far*far-(o.axis?dist(o.p,c)*far*0.3:0)-Math.max(0,dist(o.p,s)-reach)*4; if (base<score){ continue; } const f0=o.axis?norm(cross(o.axis,o.n)):norm(onPlane(sub(o.p,s),o.n)),g0=cross(o.n,f0);
      for (const w of o.axis?[0,0.5,-0.5,Math.PI,Math.PI+0.5,Math.PI-0.5,...(o.r>0.06||o.limp?[1,-1,1.57,-1.57]:[]),...(o.limp?[Math.PI+1,Math.PI-1]:[])]:[0,0.45,-0.45,0.9,-0.9,1.4,-1.4]){ const f=add(mul(f0,Math.cos(w)),mul(g0,Math.sin(w))),m=this.fit(l,o.p,o.n,f,far<3?0.35:0),v=base-m.cost*0.8-(o.axis?dot(f,o.axis)**2*(o.limp?0.2:Math.min(1,0.05/o.r)):0); if (v>score && v-room(o,f)>score){ score=v-room(o,f); best={p:o.p,n:o.n,f,q:o.q,hold:true,k:o.k,t:o.t,mat:o.mat,r:o.r,cost:m.cost,bend:m.bend}; } }
    }
    if (best&&dist(best.p,s)<reach+0.18){ return best; } const n=norm(sub(s,c)); return {p:c,n,f:norm(onPlane(this.armward(l,c),n)),q:0,hold:false};
  }
  think(dt){ const was=this.view,turn=Math.abs(was.yaw-this.glance.yaw)+Math.abs(was.pitch-this.glance.pitch); const front=this.ahead,gone=wrap(front-this.front),off=wrap(was.yaw-front); this.front=front; this.watch(was.yaw+(Math.abs(off)>0.9&&off*gone<0?gone:0),was.pitch); const g=this.gaze(),e=Math.asin(clamp(g[1],-1,1))-this.view.pitch,k=dt/0.25; if (dot(g,this.tree.dir(part.head,[0,0,-1]))<0.8777){ this.view={yaw:this.view.yaw+(Math.abs(g[1])<0.97?wrap(yawOf(g)-this.view.yaw)*k:0),pitch:this.view.pitch+e*k}; } this.glance={...this.view}; this.energy=Math.max(this.energy,Math.min(tune.energy,this.energy+40*turn)); this.bodily(dt); this.reflex(); this.shuffle(dt); for (const l of this.feet){ if (l.state==='planted' && l.load>60 && this.hands.some(h=>h.grip)){ l.spot={p:mad(l.at,l.n,-0.015),q:l.spot?.q||soleFrame(l.n,l.fwd)}; } } for (const l of this.hands){ if (l.grip){ this.regrip(l,dt); } } for (const l of this.limbs){ if (l.cmd){ this.launch(l); } if (l.swing){ this.swinging(l,dt); } } this.wish(dt); this.posture(dt); this.turning=this.roll(); }
  bodily(dt){
    const h=this.hands,l=this.limbs[2],o=this.pair(l),down=this.butt>150||this.knees>150; if (!o || this.sat){ this.sink=0; } else if (this.t-Math.max(l.press,o.press)>0.2){ if (this.low>=1 && (this.sink+=dt)>0.6){ this.fund(2); } this.low=clamp(this.low+(this.sink>0.6?-dt:this.sink?0:dt)*1.2,0,1); } const P=this.pelvis,floor=this.butt+this.lain>100?this.soup.supports(P[0],P[2]).filter(h=>h.y<P[1]).at(-1)?.y??-1e9:-1e9,fallen=(this.tree.dir(0,up)[1]<0.5||this.butt+this.lain>100&&P[1]-floor<0.3)&&!(this.t-this.rising<2)&&!h.some(l=>this.grasp(l)); if (fallen && !o && !this.sat){ this.fall(this.tree.dir(0,up)[1]>0.7); }
    const fit=this.feet.some(l=>l.state==='planted'&&l.firm>0.3)&&this.tree.dir(0,up)[1]>0.6||h.some(l=>l.grip); this.lying=down&&!fit&&!(this.t-this.rising<2)?(this.lying||0)+dt:0; if (this.lying>0.35 && !this.sat){ this.fall(); } if (this.leap && (this.t-this.leap.t>0.55 || this.air>0.02 && this.t-this.leap.t>0.16)){ this.leap=null; for (const l of this.feet){ l.spot=null; } }
    if (this.tuck && (!h.every(l=>l.grip) || h.some(l=>l.cmd))){ this.tuck=false; } if (this.pair(h[0]) && this.t-Math.max(h[0].press,h[1].press)>0.2){ this.tuck=true; }
  }
  shuffle(dt){
    if (this.sat && this.butt<100 && this.tree.dir(0,up)[1]>0.7 && !this.feet.some(l=>l.swing||l.cmd||l.press!==null)){ const l=this.feet.reduce((a,b)=>this.tree.angle[a.mid]>this.tree.angle[b.mid]?a:b); if (l.firm>0.3 && this.tree.angle[l.mid]>2.2){ this.settle(l,0.65); } }
    if (this.t-this.rising<2){ if (this.tree.dir(0,up)[1]>0.7){ for (const l of this.feet){ if (l.landed<this.rising && !l.cmd && !l.swing && (l.firm<0.3 || this.strained(l))){ this.settle(l,0.2); } } } return; }
    const calm=!this.feet.some(l=>l.press!==null||l.cmd||l.swing)&&!this.hands.some(l=>this.grasp(l))&&len(this.v)<0.4&&!this.leap&&!this.sat&&this.feet.every(l=>l.state==='planted'&&l.firm>0.3),l=calm&&this.feet.filter(l=>this.strained(l)).sort((a,b)=>a.landed-b.landed)[0]; this.askew=l?this.askew+dt:0; if (this.askew>0.25){ this.askew=-0.3; this.settle(l,0.04); }
  }
  spine(){ const T=this.tree,a=norm(sub(T.joint(part.chest),this.pelvis)); return {a,f:norm(onPlane(T.dir(part.chest,[0,0,-1]),a))}; }
  across(l,p){
    const {a,f}=this.spine(),x=cross(a,f),k=dot(x,this.tree.dir(part.chest,[l.side,0,0]))<0?-1:1,d=sub(p,this.tree.joint(part.chest)),w=Math.atan2(k*dot(d,x),dot(d,f)); if (!this.sat || Math.abs(a[1])>0.75 || w>0.35 && w<2.5){ return null; }
    const way=Math.sign(wrap(w-1)*k),flat=norm(onPlane(up,a)),far=n=>{ const e=Math.atan2(dot(n,x),dot(n,f))*way; return e<0.5?e+2*Math.PI:e; },down=mul(flat,-1); this.fund(2); return {i:l.i,face:far(flat)<far(down)?flat:down,way,t:this.t};
  }
  roll(){
    const {a,f}=this.spine(),o=this.over,x=cross(a,f),flat=norm(onPlane(up,a)),to=n=>Math.atan2(dot(n,x),dot(n,f)); if (!this.sat || this.tuck || Math.abs(a[1])>0.75){ this.over=null; return [0,0,0]; }
    if (!o){ const e=to(f[1]<0?mul(flat,-1):flat); return Math.abs(e)<0.15?[0,0,0]:mul(a,clamp(e/0.3,-1,1)); } let e=to(o.face)*o.way; if (e<-1.6){ e+=2*Math.PI; }
    if (e<0.25 || this.t-o.t>3){ this.over=null; const l=this.limbs[o.i]; if (l.swing || l.cmd){ this.drop(l); } } return mul(a,Math.min(e/0.2,3)*o.way);
  }
  near(l,p,n){ const d=sub(this.tree.joint(l.root),p); return this.handhold(l,mad(p,norm(onPlane(d,n)),clamp(len(d)-0.3,0,0.12)),0.16,1); }
  regrip(l,dt){
    const g=l.grip,T=this.tree,s=T.joint(l.root),p=this.spot(g),e=dist(s,p),other=this.limbs[l.i^1]; if (g.k!==undefined){ l.n=T.dir(l.end,[l.side,0,0]); g.f=T.dir(l.end,[0,-1,0]); }
    g.wait=(g.wait??0.35)-dt; if (g.wait>0){ return; } g.wait=0.1; const now=this.fit(l,g.k===undefined?p:mad(p,l.n,g.r),l.n,g.f),turn=dot(T.dir(l.end,[l.side,0,0]),l.n); g.bend=now.bend; g.cost=now.cost+Math.max(0,0.94-turn)*6;
    const on=this.feet.filter(f=>f.state==='planted'&&f.firm>0.3&&f.n[1]>0.8).map(f=>flat(f.at)),x=mad(flat(this.c),flat(this.v),0.2),run=on.length&&sub(on.at(-1),on[0]),level=on.length&&dist(x,mad(on[0],run,clamp(dot(sub(x,on[0]),run)/(dot(run,run)+1e-6),0,1)))<0.14,away=dot(sub(this.goal,this.pelvis),sub(p,s))<0;
    const rest=clamp(this.feet.reduce((a,f)=>a+(f.up?.[1]||0),0)/(this.m*9.81),0,1); if (g.cost<mix(1.8,0.7,rest) || other.swing || l.cmd || !this.limbs.some(o=>o!==l&&(o.hand?o.grip:o.state==='planted'&&o.firm>0.3)) && this.butt<100){ g.ache=0; return; }
    const k=this.near(l,p,l.n); if (!this.tuck && k.hold && k.q>l.q-0.25 && k.cost<Math.min(1.5,g.cost-0.35)){ l.cmd={to:k,pace:1,t:this.t,shift:true}; return; }
    g.ache=(g.ache||0)+0.1; if (level && (g.ache>0.25 && away || e>reach+0.03) || e>reach+0.25){ this.drop(l); }
  }
  launch(l){
    const other=this.limbs[l.i^1],c=l.cmd; if (!l.hand && !this.sat && !this.hands.some(h=>h.grip) && (other.swing && !(other.swing.u>0.5 && len(flat(this.v))>1.6) || l.firm>0.3 && !(other.state==='planted'&&(other.firm>0.3||this.t-c.t>0.35)))){ if (this.t-c.t>0.5){ l.cmd=null; } return; }
    l.cmd=null; if (this.energy<tune.step){ return; } l.grip=null; l.offer=null; const from=l.at.slice(),d=dist(from,c.to.p); 
    l.state='swing'; l.swing={from,to:c.to,u:0,T:clamp(l.hand?0.16+0.35*d:0.16+0.14*d,0.18,0.6)/c.pace,shift:c.shift,...this.route(l,from,c.to,(l.hand?0.05:0.05)+0.05*Math.min(1,d)+0.08*(c.again||0)),again:c.again||0,own:c.own,lead:c.pace<1?0.55:c.own?0.35:0.67,q0:this.tree.world[l.end]}; if (!l.hand){ this.stance=other; } else if (!c.shift && !c.again){ this.over=this.across(l,c.to.p); }
  }
  swinging(l,dt){
    const w=l.swing; if (w.shift && Math.floor(w.u*w.T*12)!==Math.floor((w.u*w.T+dt)*12)){ const now=this.fit(l,w.to.p,w.to.n,w.to.f),k=this.near(l,w.to.p,w.to.n); if (k.hold && k.cost<now.cost-0.2){ w.to=k; w.bend=k.bend; } } const T=w.to; w.u+=dt/w.T; if (T.k!==undefined){ T.p=mad(this.strands.on(T.k,T.t),T.n,this.strands.segs[T.k].r); } const u=Math.min(w.u,1),s=u*u*(3-2*u),ds=w.u<1?6*u*(1-u)/w.T:0;
    if (l.hand){
      const goal=mad(T.p,T.n,palmOut+0.05*(1-u)),faces=k=>dot(this.tree.dir(l.end,[l.side,0,0]),k.n)>0.6&&dot(this.tree.dir(l.end,[0,-1,0]),k.f)>0.3; l.aim={p:mad(lerp(w.from,goal,s),w.arc,Math.sin(Math.PI*u)),v:mul(sub(goal,w.from),ds),q:palmFrame(l.side,T.n,T.f),bend:w.bend};
      if (T.hold && w.u>0.6 && dist(l.at,T.p)<0.062 && faces(T)){ this.take(l,T); return; } if (w.u>1.05){ const k=this.handhold(l,l.at,0.1); if (k.hold && k.q>0.6 && dist(k.p,l.at)<0.085 && faces(k)){ this.take(l,k); return; } } if (w.u>1.3 && w.again<(w.shift?5:2)){ l.cmd={to:T,pace:w.shift?1:0.8,t:this.t,again:w.again+1,shift:w.shift}; return; } if (w.u>1.7){ const k=this.handhold(l,l.at,0.13); if (k.hold && dist(k.p,l.at)<0.12 && faces(k)){ this.take(l,k); return; } if (T.hold){ this.drop(l); } else { l.state='free'; l.swing=null; l.rest=this.t+1.2; l.aim={...l.aim,v:[0,0,0]}; } } return;
    }
    const goal=mad(T.p,T.n,-0.01),p=add(lerp(w.from,goal,s),mul(right(this.turnTo),l.side*0.035*Math.sin(Math.PI*u))); l.aim={p:mad(p,w.arc,Math.sin(Math.PI*u)),v:mad(mul(sub(goal,w.from),ds),w.arc,w.u<1?Math.cos(Math.PI*u)*Math.PI/w.T:0),q:soleFrame(norm(lerp(up,T.n,s)),T.fwd),bend:w.bend};
    if (!this.hands.some(h=>this.grasp(h))){ const e=sub(l.aim.p,l.at),f=this.along(l,e); l.aim.p=mad(add(l.at,f),up,len(sub(e,f))*0.2); l.aim.v=this.along(l,l.aim.v); }
    if (w.u>0.75 && l.load>40 || w.u>1.6){ l.state='planted'; l.swing=null; l.aim=null; l.spot={p:l.at.slice(),q:soleFrame(T.n,T.fwd)}; l.q=T.q; l.fwd=T.fwd; l.n=T.n; l.landed=this.t; if (T.p[1]-l.at[1]>0.07 && dist(l.at,T.p)>0.12 && w.again<2){ l.cmd={to:T,pace:0.8,t:this.t,again:w.again+1}; } }
  }
  route(l,from,to,least){
    const r=this.tree.joint(l.root),m=sub(this.tree.joint(l.mid),r),mid=lerp(from,to.p,0.5),wall=this.soup.nearest(lerp(mid,r,0.3),0.6),out=wall&&len(flat(wall.n))>0.3?norm(flat(wall.n)):norm(flat(sub(r,mid))),side=mul(right(this.turnTo),l.side),off=l.hand?[0,0,0]:mul(up,size.ankle);
    const T=this.tree,o=this.limbs[l.i^1],foot=(p,f)=>[mad(p,f,-0.045),mad(p,f,0.15)],mate=l.hand?[]:[[T.joint(o.mid),T.joint(o.end)],foot(mad(T.joint(o.end),T.dir(o.end,up),-0.067),T.dir(o.end,[0,0,-1]))],ahead=!l.hand&&T.dir(l.end,[0,0,-1]);
    const deep=(p,bend,ends)=>{ const k=this.elbow(l,r,p,bend); let d=0; for (const [a,b] of mate){ for (const [c,e,w] of [[...foot(mad(p,up,-0.067),ahead),0.125],[p,k,0.115]]){ d+=Math.max(0,w-pair(...a,...b,...c,...e)); } } for (const [q,w] of [[lerp(p,k,0.3),0.04],[lerp(p,k,0.65),0.045],...(ends?[[k,0.06],[lerp(k,r,0.45),0.06]]:[[p,0.045]]),...(l.hand?[]:[[mad(mad(p,up,-0.067),ahead,0.13),0.045]])]){ const h=this.soup.nearest(q,w); if (h){ d+=w-h.d; } } return d; };
    const end=add(mad(to.p,to.n,l.hand?0.04:0.01),off),n=norm(sub(end,r)),b0=norm(onPlane(to.bend||m,n)),x=cross(n,b0),s=dot(x,side)<0?-1:1; let bend=b0,room=1e9; for (const a of [0,0.45,0.9,1.35,-0.45,-0.9]){ const q=a?add(mul(b0,Math.cos(a)),mul(x,s*Math.sin(a))):b0,d=deep(end,q,true); if (d<room-1e-3){ room=d; bend=q; } if (d<1e-4){ break; } }
    let arc=null,cost=1e9; for (const more of [0,0.07,0.15,0.25,0.36]){ for (const d of l.hand?[out,add(out,up),add(out,side),up]:[up,add(side,up),side,add(out,up),add(out,side)]){
      const c=l.hand?mul(norm(d),least+more):mad(mul(up,least),norm(d),more); let sum=0; for (let k=1;k<6;k++){ const u=k/6; sum+=deep(add(mad(lerp(from,to.p,u*u*(3-2*u)),c,Math.sin(Math.PI*u)),off),lerp(b0,bend,u),false); } if (sum+more*0.05<cost){ cost=sum+more*0.05; arc=c; } if (sum<1e-4){ return {arc,bend:bend===b0&&!to.bend?null:bend,out,room}; }
    } }
    return {arc,bend:bend===b0&&!to.bend?null:bend,out,room};
  }
  armward(l,p){ const s=this.tree.joint(l.root),m=this.tree.joint(l.mid); return norm(add(norm(sub(p,s)),norm(sub(p,m)))); }
  take(l,T){ l.state='planted'; l.swing=null; l.aim=null; l.rest=0; l.landed=this.t; l.q=T.q; l.n=T.n; l.mat=T.mat; l.offer=T.offer||null; const r=T.k===undefined?0:this.strands.segs[T.k].r; l.grip={k:T.k,t:T.t,r,p:T.p.slice(),f:T.f,bend:T.bend,round:T.r,local:[-l.side*(palmOut+r),-size.palm,0]}; this.events.push({kind:'grab',l}); }
  reflex(){
    const feet=this.feet.filter(l=>l.state==='planted'),firm=feet.filter(l=>l.firm>0.3); this.air=this.limbs.some(l=>!l.hand&&l.load>30)||this.hands.some(l=>l.grip)||this.butt>100||this.knees>100?0:this.air+1/120;
    if (feet.length<2 || !firm.length || this.butt>50 || this.knees>50 || this.hands.some(l=>l.grip&&l.q>0.5) || this.limbs.some(l=>l.swing||l.cmd) || this.sat || this.low>0.4 || this.pair(feet[0])){ return; }
    const held=feet.find(l=>l.press!==null),x=mad(this.c,this.v,held?Math.min(0.32,len(this.v)/10):0.32),a=flat(firm[0].at),b=flat(firm.at(-1).at),e=sub(b,a),t=clamp(dot(sub(flat(x),a),e)/(dot(e,e)+1e-6),0,1),off=sub(flat(x),mad(a,e,t)); if (len(off)<0.2){ return; }
    const idle=feet.find(l=>l.firm<=0.3),l=idle||held||(dist(flat(x),a)>dist(flat(x),b)?feet[0]:feet[1]),g=add(flat(x),mad(mul(norm(off),0.12),right(this.turnTo),l.side*0.06)),k=this.before(l,this.footing(l,g[0],g[2],l.at[1],0.2)); if (k){ l.cmd={to:k,pace:1.25,t:this.t,own:!held}; l.press=null; this.stumbles=(this.stumbles||0)+1; }
  }
  grasp(l){ return l.grip?this.spot(l.grip):l.swing?.shift||l.cmd?.shift?(l.swing||l.cmd).to.p:null; }
  wish(dt){
    const T=this.tree,P=this.pelvis,feet=this.feet,on=feet.filter(l=>l.state==='planted'),grips=this.hands.filter(l=>this.grasp(l)),step=feet.find(l=>l.swing); let w=0,at=[0,0,0]; const put=(p,k)=>{ at=mad(at,p,k); w+=k; };
    for (const l of on){ put(l.at,(l.firm>0.3||!grips.length?1:0.25)*(l.cmd&&!step?0.12:step?1-0.62*smooth(0,1,step.swing.u):l.landed>this.t-0.45&&this.landing!==false?1.6:1)); } if (step){ put(step.swing.to.p,0.62*smooth(0,1,step.swing.u)); }
    for (const l of grips){ const k=smooth(0.3,0.7,l.n[1]); if (k){ put(this.grasp(l),k); } } const bear=Math.max(0,...grips.map(l=>smooth(0.3,0.7,l.n[1])*smooth(-0.1,0.2,this.grasp(l)[1]-P[1]+0.3)));
    let goal; if (w){ at=mul(at,1/w); const lag=sub(flat(this.c),flat(P)); goal=sub(at,lag); } else if (grips.length){ goal=mad(mul(grips.reduce((a,l)=>add(a,this.grasp(l)),[0,0,0]),1/grips.length),up,mix(-1.2,0.3,bear)); } else { goal=P.slice(); }
    const L=mix(this.stretch-0.03*smooth(0.3,1.2,len(flat(this.v))),0.44,this.low); let y=1e9; const over=step&&on.length&&!grips.length&&!this.sat,ahead=over&&lerp(on[0].at,step.swing.to.p,step.swing.lead); for (const l of [...on.filter(l=>l.firm>0.3||!bear),...(step&&step.swing.u>0.35?[{side:step.side,at:step.swing.to.p,next:true}]:[])]){ const o=over?l.next?ahead:P:goal,far=Math.hypot(l.at[0]-o[0]-right(this.turnTo)[0]*l.side*size.hipSide,l.at[2]-o[2]-right(this.turnTo)[2]*l.side*size.hipSide),d=over&&!l.next?Math.min(far,0.35):far; y=Math.min(y,l.at[1]+Math.sqrt(Math.max(0.05,(L+0.02)**2-Math.min(d,0.75)**2))); }
    goal[1]=y<1e9?y:grips.length?goal[1]:P[1]; if (grips.length){ const h=this.soup.supports(goal[0],goal[2]).filter(h=>h.y<P[1]+0.35&&h.n[1]>0.5).at(-1); if (h){ goal[1]=Math.max(goal[1],h.y+0.24); } }
    const arms=[...grips.map(l=>[l,this.grasp(l)]),...(this.sat?[]:this.hands.filter(l=>l.swing?.to.hold&&!l.swing.shift).map(l=>[l,l.swing.to.p]))]; for (let k=0;k<3;k++){ for (const [l,h] of arms){ const s=add(goal,sub(T.joint(l.root),P)),d=sub(s,h),m=len(d),want=clamp(m,0.3,0.6); goal=mad(goal,d,(want-m)/m*0.5); } }
    if (step && grips.length){ goal=mad(goal,step.swing.out,Math.min(0.16,step.swing.room*2)*Math.sin(Math.PI*Math.min(1,step.swing.u))); }
    if (this.sat){ goal=P.slice(); }
    if (this.tuck){ const m=mul(grips.reduce((a,l)=>add(a,this.grasp(l)),[0,0,0]),1/grips.length),n=norm(grips.reduce((a,l)=>add(a,l.n),mul(forward(this.turnTo),-0.6*(1-bear)))); goal=mad(mad(m,n,0.26),up,-0.36*(1-bear)); }
    this.goal=goal; const e=sub(goal,P),base=on[0]; let v=limit(mul(flat(e),1/0.16),1.6); if (step && base && !grips.length && !this.sat){ const s=step.swing,end=lerp(base.at,s.to.p,s.lead); v=limit(mul(flat(sub(end,this.c)),1/Math.max(0.09,(1.05-s.u)*s.T)),2.4); if (!feet.some(l=>l.press!==null||l.cmd&&!l.cmd.own)){ const d=norm(v),room=Math.max(0,...[base.at,s.to.p].map(p=>dot(sub(p,this.c),d)))/0.32; v=limit(v,s.own?Math.min(room,len(flat(this.v))):room); } } else if (!grips.length && on.some(l=>this.t-l.landed<0.2 && dot(sub(l.at,this.c),this.v)>-0.1) && feet.some(l=>l.cmd&&!l.cmd.own||l.press!==null)){ v=flat(this.vd); }
    const dv=sub(v,flat(this.vd)),c=limit(dv,14*dt); this.vd=[this.vd[0]+c[0],clamp(e[1]/0.12,-1.6,1.1),this.vd[2]+c[2]];
    const dirs=[]; for (const l of feet){ const f=l.swing?l.swing.to.fwd:l.fwd; dirs.push(mul(f,l.swing?1.3:1)); } if (!grips.length){ dirs.push(mul(forward(this.view.yaw),0.8)); } for (const l of grips){ dirs.push(mul(norm(flat(sub(this.grasp(l),P))),2.5)); }
    const face=T.dir(0,[0,0,-1]); this.turnTo=yawOf(this.sat?mad(face,T.dir(0,up),-face[1]):norm(dirs.reduce(add,[0,0,0]))); const lean=clamp(-dot(flat(this.v),forward(this.turnTo))*0.06-0.06,-0.2,0.02); if (this.leap){ const w=this.t-this.leap.t; this.vd=w<0.15?[this.leap.v[0]*0.3,-1.5*(1-this.low),this.leap.v[2]*0.3]:this.leap.v.slice(); } this.face=spun(this.turnTo,this.sat?0.3:lean-0.25*this.low); this.open=grips.length?0.6:0.12;
  }
  posture(dt){
    const T=this.tree,p=this.pose,view=this.view,twist=clamp(wrap(view.yaw-yawOf(T.dir(0,[0,0,-1]))),-0.7,0.7)*(this.hands.some(l=>this.grasp(l))?0.15:0.45),bow=clamp(view.pitch+0.25,-1.2,0.6)*0.32-0.35*this.low; p[1]=spun(twist/2,bow/2); p[2]=spun(twist/2,bow/2);
    const chest=T.world[part.chest],head=quat.log(quat.mul(quat.back(chest),spun(view.yaw,view.pitch))); p[3]=quat.exp(...limit(head,1.15));
    const back=Math.atan2(T.dir(0,[0,0,-1])[1],T.dir(0,up)[1]),prone=smooth(0.2,1.1,-back),fore=mad(this.pelvis,forward(this.turnTo),0.5),under=this.sat&&this.soup.supports(fore[0],fore[2]).filter(h=>h.y<fore[1]+0.4).at(-1),knee=under?clamp(0.8-1.6*(fore[1]-under.y-0.05),0,1):0;
    for (const l of this.limbs){
      if (this.sat && !l.hand && l.firm>0.3 && !this.over){ for (const i of [l.root,l.mid,l.end]){ p[i]=links[i].hinge?T.angle[i]:T.rel[i]; } continue; }
      if (this.sat && !l.hand){ p[l.root]=quat.exp(mix(Math.max(1.2,1.57+knee-back),0.1,prone),0,l.side*0.12); p[l.mid]=mix(1.5,0.3,prone); p[l.end]=quat.exp(...mul(limit(quat.log(quat.mul(quat.back(T.world[l.mid]),soleFrame(l.n,forward(this.turnTo)))),0.8),1-prone)); continue; }
      if (!l.hand){ p[l.root]=quat.exp(0.15,0,l.side*0.06); p[l.mid]=0.25; p[l.end]=[1,0,0,0]; continue; }
      const leg=T.angle[this.limbs[l.i+2].mid],thigh=quat.log(T.rel[this.limbs[l.i+2].root])[0]; p[l.root]=this.sat?quat.exp(mix(Math.max(-0.7,0.1-back),0.3,prone),0,l.side*mix(0.25,1.2,prone)):quat.mul(quat.exp(clamp(0.12-0.9*(thigh-0.15),-0.5,0.7),0,0),quat.exp(0,0,l.side*0.2)); p[l.mid]=this.sat?mix(0.35,1.6,prone):0.35+0.25*clamp(-(thigh-0.15),0,1); p[l.end]=quat.exp(0,l.side*0.5,0);
      if (l.state==='free' && l.aim && this.t>(l.rest||0)){ l.aim=null; }
    }
  }
}
