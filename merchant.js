import {add,sub,mul,mad,dot,cross,len,dist,norm,lerp,flat,clamp,mix,smooth,limit,onPlane,up,forward,right,yawOf,wrap,sin,hypot,cos,acos,atan2,asin} from './vec.js';
import {links,caps,part,size,quat} from './tree.js';
import {Body,tune,names} from './body.js';
import {pair,clear} from './contact.js';
import {Ease,carried,turned} from './ease.js';
export {tune,names};
const grades=[0,0.45,-0.35,0.95],reach=size.upperArm+size.foreArm+size.palm;
const palmOut=0.028,soleFrame=(n,fwd)=>{ const z=mul(norm(onPlane(fwd,n)),-1); return turned(cross(n,z),n,z); },palmFrame=(side,n,f)=>{ const x=mul(n,side),y=mul(norm(onPlane(f,n)),-1); return turned(x,y,cross(x,y)); };
const spun=(yaw,pitch=0,roll=0)=>quat.mul(quat.mul(quat.exp(0,yaw,0),quat.exp(pitch,0,0)),quat.exp(0,0,roll));
const loose=links.map(l=>l.hinge?0.12:l.name==='thigh'?quat.exp(0.05,0,Math.sign(l.at[0])*0.35):l.name==='upper'?quat.exp(0.1,0,Math.sign(l.at[0])*0.9):[1,0,0,0]),packRise=0.55,lead=0.05,slide=u=>{ u=clamp(u,0,1); return u*u*(3-2*u); },trace=(w,a,b,u)=>{ const early=slide(u/(1-w.lag)),late=slide((u-w.lag)/(1-w.lag)),h=w.rise>0?late:early,v=w.rise>0?early:late,s=sin(Math.PI*u); return mad(mad([mix(a[0],b[0],h),mix(a[1],b[1],v)+w.lift*s,mix(a[2],b[2],h)],w.out,w.away*s),w.side,w.aside*s); };
const l0=h=>!h.l.hand&&h.l.swing&&h.l.swing.u<0.8;
export class Merchant extends Body{
  place(p,yaw,seat){ this.face=this.bust=spun(yaw); this.pose=links.map(()=>[1,0,0,0]); this.turnTo=yaw; this.tuck=false; this.leap=null; this.sink=0; this.tall=1; this.lying=0; this.lain=0; this.butt=0; this.knees=0; this.rising=0; super.place(p,yaw,seat); this.glance={...this.view}; this.front=yaw; for (const l of this.limbs){ l.cmd=null; l.aim=null; l.swing=null; l.spot=null; } this.haul=0; this.seat=null; this.awake=-9; this.still=null; this.sure=1; this.rest=seat?1:0; this.borne=this.rest; this.lax=0; this.busy=0; this.lean=null; this.squat=false; this.go=[0,0,0]; this.ease??=new Ease(); this.ease.follow(this.tree); }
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
    const k=this.ghost(l),pace=clamp(0.42/(this.t-this.last),0.62,1); this.last=this.t; const tap=this.t-l.press<0.14&&l.grip; l.press=null;
    if (l.hand && tap){ this.drop(l); return; } if (k){ l.cmd={to:k,pace,t:this.t}; }
  }
  together(l,o,held){
    if (l.hand){ this.tuck=held>0.2; if (held<=0.2){ this.drop(l); this.drop(o); } return; } if (held>0.2 && !this.sat){ if (this.low>0.9 || this.seated()){ this.fall(true); } return; }
    const afoot=this.supports().some(s=>!s.hand),down=!afoot&&this.butt+this.lain>100; if (this.sat || down){ this.rise(); return; } if (afoot){ const q=this.target(),d=sub(flat(q.p),flat(this.c)),n=norm(d),low=Math.min(...this.feet.map(l=>l.at[1])),up=q.near?q.p[1]-low:0,rise=2.7+0.8*this.low+1.5*clamp(up,0,0.6),T=this.flight(rise,up); this.leap={t:this.t,v:add(mul(n,Math.min(Math.max(0,len(d)-0.12)/(T+0.3),1.6+0.5*Math.max(0,dot(this.v,n)))),[0,rise,0])}; this.low=0; }
  }
  flight(v,up){ return (v+Math.sqrt(Math.max(0,v*v-19.6*(up-0.15))))/9.81; }
  fly(){
    const low=Math.min(...this.feet.map(l=>l.at[1])),v=this.v,at=T=>mad(this.c,flat(v),T+0.25),T0=this.flight(v[1],0),spot=(l,T,y)=>{ const p=mad(at(T),right(this.turnTo),l.side*0.12); return this.footing(l,p[0],p[2],y,0.14,0.7); },first=this.feet.map(l=>spot(l,T0,low)),up=Math.max(...first.map(k=>k?k.p[1]:low))-low,T=this.flight(v[1],up);
    this.feet.forEach(l=>{ const to=spot(l,T,low+up); if (!to){ this.drop(l); return; } const from=l.at.slice(); l.state='swing'; l.swing={from,to,u:0,T,...this.route(l,from,to,0.5,mad(add(this.hip(l),[0,v[1]*v[1]/19.62*0.8,0]),flat(v),T/2)),again:3,lead:0.5,fwd:l.fwd}; }); this.leap=null;
  }
  below(){ const P=this.pelvis; return this.soup.supports(P[0],P[2]).filter(h=>h.y<P[1]).at(-1)?.y??-1e9; }
  seated(){ return this.pelvis[1]-this.below()<0.2; }
  fall(squat){ this.squat=squat; this.sat=true; this.low=0.8; this.leap=null; for (const l of this.feet){ this.drop(l); l.state='planted'; l.spot=null; l.work=false; } if (squat){ const y=this.below(); for (const l of this.feet){ const far=0.65-0.75*clamp(y-l.at[1],0,0.5); if (Math.abs(dot(sub(l.at,this.pelvis),forward(this.turnTo))-far)>0.2){ this.settle(l,far); } } } }
  fund(k){ this.energy=Math.max(this.energy,k*tune.energy); this.paid=Math.max(this.paid,this.t+k*tune.time); }
  rise(){ this.fund(4); this.sat=false; this.rising=this.t; }
  settle(l,ahead,P=this.pelvis){ const p=mad(mad(P,right(this.turnTo),l.side*0.14),forward(this.turnTo),ahead),k=this.footing(l,p[0],p[2],Math.min(...this.feet.map(f=>f.at[1])),0.2,this.sat?0.5:0.75); if (k){ l.cmd={to:k,pace:1,t:this.t,own:true}; } return k; }
  drop(l){ l.grip=null; l.offer=null; l.state='free'; l.aim=null; l.swing=null; l.cmd=null; }
  target(){ const e=this.eye,d=this.gaze(),h=this.soup.ray(e,d,30); return h?{p:h.p,n:h.n,mat:h.mat,near:true}:{p:mad(e,d,30),n:up,near:false}; }
  ghost(l){ const t=this.t-l.press; return this.pair(l)?null:l.hand?this.reachFor(l,t):this.within(l,this.before(l,this.stepFor(l,t))); }
  within(l,k){
    if (!k){ return k; } const hip=q=>{ const h=mad(this.hip(l),flat(sub(q.p,l.at)),0.5*(1-this.borne)),e=sub(q.p,h),m=len(e); return mad(h,e,Math.max(0,1-0.8/m)*(1-this.borne)); },cost=q=>this.knee(l,q.p,soleFrame(q.n,q.fwd),hip(q)).cost,way={lift:0,away:0,aside:0,lag:0,out:up}; let best=k,least=cost(k);
    for (let u=0.9;u>0.05&&least>0.4;u-=0.1){ const p=this.arc(l,way,l.at,k.p,u),q=this.footing(l,p[0],p[2],p[1],0.1,0.4); if (q){ const c=cost(q); if (c<least-0.02){ least=c; best=q; } } } return best;
  }
  sighted(l){
    const q=this.target(),d=this.gaze(),hip=this.hip(l)[1]; if (!q.near){ return q; } const close=1-smooth(0.2,0.6,dot(sub(this.eye,q.p),q.n)),deep=-dot(d,q.n)*(1-close),at=s=>mad(mad(q.p,d,s),q.n,-dot(d,q.n)*s*close); let best={...q,p:at(1.2*close)},least=9;
    for (let s=0;s<1.5&&s*(close>0?deep:len(flat(d)))<0.15;s+=0.1){ const a=at(s),k=this.footing(l,a[0],a[2],a[1],0.24,0.07); if (!k){ continue; } const v=sub(k.p,a),cost=len(mad(v,d,-dot(v,d)))*3+s*0.3*(1-close)+Math.max(0,k.p[1]-hip+0.3)*1.5; if (cost<least){ least=cost; best={...q,p:k.p,n:k.n}; } }
    return best;
  }
  stepFor(l,t){
    const q=this.sighted(l),P=add(this.pelvis,mul(limit(flat(this.v),1.8),0.3)),free=!this.hands.some(h=>this.grasp(h)),bend=wrap(this.view.yaw-this.turnTo),turn=free?clamp(bend,l.side>0?-0.9:-0.5,l.side>0?0.5:0.9):0,base=this.turnTo+turn*(1-this.borne),g=forward(free?this.turnTo+mix(turn,bend,this.borne):this.view.yaw),ground=l.at,home0=mad(add(flat(P),mul(right(base),l.side*0.11)),this.resting(l),this.borne),other=this.limbs[l.i^1],far=len(sub(flat(q.p),mad(flat(P),this.resting(l),this.borne*0.5))),near=q.near&&far<1.15;
    const to0=near?sub(flat(q.p),home0):mul(g,1),home=near?mad(home0,mad(to0,g,-dot(to0,g)),this.borne):home0,to=near?sub(flat(q.p),home):to0,d=near&&len(to)>0.12?norm(lerp(norm(to),g,this.borne)):g,most=near?Math.max(mix(0.12,-0.6,this.borne),this.borne>0?dot(to,d):len(to)):0.72,going=smooth(0.15,0.6,dot(flat(this.v),d)),climb=near?q.p[1]-ground[1]:0,path=most>0.12?hypot(most,climb):Math.max(0.12,Math.abs(climb)),end=most>0.12?path:most,part1=most>0.12?most/path:1,quick=tune.sweep*mix(1.4,0.6,Math.abs(climb)/path)*mix(1,0.45,this.borne),slow=Math.min(t,0.18),s=Math.min(mix(quick*(slow*slow/0.36+t-slow)-0.6+Math.min(0.5,0.6*Math.max(0,-dot(flat(this.v),d))),clamp(dot(sub(flat(ground),home),d),-0.6,0.5)-0.22+tune.sweep*t,going),end),aim=mad(home,d,s*part1),apart=mad(aim,right(base),l.side*Math.max(0,0.07-l.side*dot(sub(aim,other.at),right(base)))),span=flat(sub(apart,other.at)),c=free&&other.state==='planted'?add(flat(other.at),limit(span,0.9)):aim;
    const rise=ground[1]+climb*s/path; const held=this.hands.some(h=>h.grip&&h.q>0.6),low=held&&this.lowest(l); const y=clamp(rise,held?Math.max(low,ground[1]-1.2):ground[1]-1.2,P[1]+0.4),s0=this.target(); if (held && s0.near && s0.n[1]<0.5 && s0.n[1]>-0.3 && s0.p[1]>low-0.03 && s0.p[1]<P[1]-0.1 && len(flat(sub(s0.p,P)))<0.7){ const v=this.sighted(l),k=this.perch(l,dist(v.p,s0.p)<0.2?v.p:s0.p,0.1); if (k){ return {...k,seen:true}; } } if (held && this.gaze()[1]<-0.98){ const k=this.perch(l,[home[0],low,home[2]],0.24); if (k && k.p[1]<ground[1]-0.12){ return k; } } if (held){ const k=this.footing(l,c[0],c[2],y,0.12,0.16,base)||(s<0?this.perch(l,[c[0],low,c[2]],0.24):this.perch(l,[c[0],y,c[2]],0.12)); if (k){ return {...k,seen:near&&dist(k.p,q.p)<0.3}; } } const k=this.footing(l,c[0],c[2],y,near?0.12:0.16,0.75,base)||held&&this.perch(l,[c[0],low,c[2]],0.24)||this.footing(l,c[0],c[2],y,0.7,0.75,base); return k&&{...k,seen:near&&dist(k.p,q.p)<0.3};
  }
  before(l,k){
    if (!k || k.seen || this.hands.some(h=>this.grasp(h))){ return k; } const a=l.at,e=sub(flat(k.p),flat(a)),d=norm(e),n=Math.ceil(len(e)/0.06),low=k.p[1]>a[1]+0.5?a[1]:Math.max(a[1],k.p[1]);
    const shut=c=>[0.3,0.5,0.7,0.95,1.2].some(y=>{ const p=[c[0],low+y,c[2]],h=this.soup.nearest(p,0.14); return h&&dot(sub(h.p,p),d)>0.5*h.d; });
    for (let i=0;i<=n;i++){ if (shut(mad(a,e,i/n))){ const b=mad(a,e,Math.max(0,i-1)/n); return this.footing(l,b[0],b[2],a[1],0.06); } } return k;
  }
  along(l,v){ for (const c of this.touch.list.slice(0,this.touch.n)){ const n=norm([c.nx,0,c.nz]),k=dot(v,n); if (c.kind===0 && c.d<0.01 && Math.abs(c.ny)<0.6 && caps[c.cap].link===l.end && k<0){ v=mad(v,n,-k); } } return v; }
  lowest(l){ const o=this.limbs[l.i^1],hang=Math.max(...this.hands.filter(h=>h.grip).map(h=>this.spot(h.grip)).map(p=>p[1]+dist(flat(p),flat(this.hip(l)))))-reach-size.shoulderUp; return Math.max(hang,o.state==='planted'&&o.firm>0.3?o.at[1]+0.35:-1e9)-0.93; }
  perch(l,p,wide){ let h=null; for (let y=p[1];!(h?.n[1]>-0.3)&&y<this.pelvis[1];y+=0.2){ h=this.soup.nearest([p[0],y,p[2]],0.6); } return h?.n[1]>-0.3&&!this.soup.supports(h.p[0]+h.n[0]*0.1,h.p[2]+h.n[2]*0.1).some(s=>s.y>h.p[1]+0.1&&s.y<this.pelvis[1])?this.footing(l,h.p[0]+h.n[0]*0.06,h.p[2]+h.n[2]*0.06,h.p[1],wide,wide)||{p:h.p,n:h.n,fwd:norm(onPlane(up,h.n)),q:0.4,mat:h.mat}:null; }
  footing(l,x,z,y,wide=0.14,band=0.75,base=this.turnTo){
    let best=null,score=-9; const P=this.pelvis,most=P[1]+(this.hands.some(h=>this.grasp(h))?0.2:mix(-0.12,0.45,this.borne));
    for (const [i,j] of [[0,0],[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,1],[1,-1],[-1,-1]]){
      const px=x+i*wide/2,pz=z+j*wide/2,all=this.soup.supports(px,pz).filter(h=>h.n[1]>0.5 && h.y>P[1]-1.75 && h.y<most && Math.abs(h.y-y)<band);
      for (const h of all.slice(-3)){
        for (const g of grades){
          const yaw=base-l.side*g,f=forward(yaw),r=right(yaw); let on=0,top=h.y,sum=[0,0,0]; const pts=[]; for (const [a,b] of [[-0.03,0.09],[0.03,0.09],[-0.03,-0.1],[0.03,-0.1]]){ const s=this.soup.supports(px+r[0]*a-f[0]*b,pz+r[2]*a-f[2]*b).filter(k=>Math.abs(k.y-h.y)<0.14).at(-1); if (s){ pts.push(s); top=Math.max(top,s.y); } }
          for (const s of pts){ if (top-s.y<0.07){ on++; } sum=add(sum,s.n); } const n=norm(add(sum,h.n)),wall=this.soup.nearest([px,top+0.2,pz],0.07);
          const v=on/4*0.8-(hypot(i,j)*wide/2)*2.2-Math.abs(h.y-y)*0.9-Math.max(0,0.94-n[1])*0.8-Math.max(0,dist([px,h.y,pz],this.hip(l))-0.93)*3-Math.abs(g-(this.open||0))*0.22-(wall?0.35:0); if (v>score){ score=v; best={p:[px,h.y,pz],n,fwd:f,q:clamp(on/4*smooth(0.45,0.85,n[1]),0.05,1),mat:h.mat}; }
        }
      }
    }
    return best;
  }
  reachFor(l,t){
    const seen=this.target(),e=this.eye,d0=this.gaze(),t0=this.strands.ray(e,d0,Math.min(1.6,dist(seen.p,e))),q=t0?{p:mad(e,d0,t0)}:seen,s=this.tree.joint(l.root),high=q.n?dot(sub(s,q.p),q.n):9,most0=reach-0.02+this.bow(norm(sub(q.p,s))),foot0=q.n&&mad(s,q.n,-high),to=dist(q.p,s)>most0&&high>0&&high<most0?mad(foot0,norm(sub(q.p,foot0)),Math.sqrt(most0*most0-high*high)):q.p,v=sub(to,s),far=len(v),d=norm(v),most=Math.min(far,most0+0.12),back=q.n?onPlane(d,q.n):[0,0,0],k=2.4*Math.max(0,t-0.1),air=mad(mad(s,back,-0.35*(1-Math.min(1,k/0.5))),d,Math.min(k,most)),rear=mad(mad(s,forward(this.turnTo),-0.5),right(this.turnTo),l.side*0.1),floor=this.borne>0&&this.soup.ray(rear,[0,-1,0],1.5),end=mad(s,d,most),way=floor?sub(end,floor.p):air,c=floor?lerp(air,mad(floor.p,norm(way),Math.min(1.5*Math.max(0,t-0.1),len(way))),this.borne):air; return this.handhold(l,c,far<reach+0.25?0.16:0.2);
  }
  bow(d){ return 0.16+Math.max(0,-d[1])*(0.35+Math.max(0,this.pelvis[1]-Math.min(...this.feet.map(l=>l.at[1]))-0.5)); }
  bowed(l,p){ const s=this.tree.joint(l.root),v=sub(p,s),d=norm(v); return mad(s,d,clamp(len(v)-reach+0.03,0,this.bow(d))); }
  legs(a,b){ const T=this.tree; return this.feet.flatMap(l=>[[T.joint(l.root),T.joint(l.mid)],[T.joint(l.mid),T.joint(l.end)]]).filter(([c,d])=>pair(...a,...b,...c,...d)<0.45); }
  fit(l,p,n,f,ahead=0,s=this.tree.joint(l.root)){
    const T=this.tree,S=mad(s,flat(this.v),ahead),A=links[l.root],H=links[l.end],a=size.upperArm,b=size.foreArm,chest=quat.back(T.world[part.chest]),hx=mul(n,l.side),hy=mul(f,-1),hq=turned(hx,hy,cross(hx,hy)),J=mad(mad(p,n,palmOut),f,-size.palm),e=sub(J,S),d=clamp(len(e),0.1,a+b-0.006),over=len(e)-d,u=norm(e);
    const x=(d*d+a*a-b*b)/(2*d),r=Math.sqrt(Math.max(0,a*a-x*x)),b1=norm(onPlane(add([0,-1,0],mul(right(this.turnTo),l.side*0.6)),u)),b2=cross(u,b1),cones=A.cones.map(c=>[T.dir(part.chest,c.dir),c.angle]),tight=g=>g>0.3?0:((0.3-g)/0.3)**2*(g<0?2:0.6),mid=T.joint(part.chest),body=q=>{ const c=T.inner(part.chest,sub(q,mid)); return Math.max(0,0.17-hypot(c[0]-clamp(c[0],-0.07,0.07),c[1]-clamp(c[1],-0.2,0.12),c[2]))*15; }; const legs=this.legs(S,p); let cost=1e9,bend=b1;
    for (let k=0;k<8;k++){
      const w=k*Math.PI/4,out=add(mul(b1,cos(w)),mul(b2,sin(w))),E=mad(mad(S,u,x),out,r),ud=mul(sub(E,S),1/a),fd=norm(sub(J,E)),y=mul(ud,-1),z=norm(mad(mul(fd,-1),ud,dot(fd,ud))),X=cross(y,z),fy=mul(fd,-1),fz=cross(X,fy);
      let v=over*12+Math.max(0,ud[1])*0.5+Math.max(0,0.05-dot(sub(E,p),n))*12+(1-cos(w))*0.12+body(E)+body(lerp(E,J,0.5)); for (const [c,g] of cones){ v+=tight(acos(clamp(dot(ud,c),-1,1))-g); } if (v>cost){ continue; }
      const m=quat.mul(quat.exp(-0.9,0,0),quat.mul(chest,turned(X,y,z))),tw=wrap(2*atan2(m[2],m[0])); v+=tight(tw-A.twist[0])+tight(A.twist[1]-tw); for (const [c,g] of legs){ v+=clear(E,p,c,g,0.13)*30; } if (v>cost){ continue; }
      for (const c of H.cones){ v+=tight(acos(clamp(dot(quat.turn(hq,c.of),add(add(mul(X,c.dir[0]),mul(fy,c.dir[1])),mul(fz,c.dir[2]))),-1,1))-c.angle); } const q=quat.mul(quat.back(turned(X,fy,fz)),hq),t=wrap(2*atan2(q[2],q[0])); v+=tight(t-H.twist[0])+tight(H.twist[1]-t)+t*t*0.08+(1-dot(f,fd))*0.5; if (v<cost){ cost=v; bend=out; }
    }
    return {cost,bend};
  }
  even(l,w,a,b,hip){ let was=a,sum=0; const out=[0]; for (let k=1;k<13;k++){ const p=this.arc(l,w,a,b,k/12,hip); sum+=dist(was,p); was=p; out.push(sum); } return out.map(x=>x/sum); }
  timed(w,u){ const s=slide(u),k=Math.max(1,w.even.findIndex(x=>x>=s-1e-9)); return Math.min(1,(k-1+(s-w.even[k-1])/(w.even[k]-w.even[k-1]+1e-9))/12); }
  arc(l,w,a,b,u,hip=this.hip(l)){
    const A=sub(a,hip),B=sub(b,hip),la=len(A),lb=len(B),da=mul(A,1/la),db=mul(B,1/lb),early=slide(u/(1-w.lag)),late=slide((u-w.lag)/(1-w.lag)),s=sin(Math.PI*u),v=sin(Math.PI*late),out=this.tree.dir(0,[l.side,0,0]),D=norm(mad(lerp(da,db,late),out,v*(w.aside+0.6*Math.max(0,0.3-dot(da,db)))));
    return mad(mad(hip,D,Math.max(Math.min(la,lb,0.3),mix(la,lb,lb<la?early:late)-(w.lift+0.4*clamp((0.9-dot(da,db))/1.5,0,1))*s)),w.out,w.away*s);
  }
  knee(l,p,q,hip=this.hip(l)){
    const T=this.tree,F=sub(p,quat.turn(q,[0,-size.ankle,-0.05])),e=sub(F,hip),a=size.thigh,b=size.shin,m=len(e),d=clamp(m,0.2,a+b-0.004),u=mul(e,1/(m||1)),x=(d*d+a*a-b*b)/(2*d),r=Math.sqrt(Math.max(0,a*a-x*x)),b1=norm(onPlane(add(add(T.dir(0,[0,0,-1]),mul(T.dir(0,up),0.3)),T.dir(0,[l.side*0.2,0,0])),u)),b2=cross(u,b1),cones=links[l.root].cones.map(c=>[T.dir(0,c.dir),c.angle]); let cost=1e9,at=null;
    for (let k=0;k<12;k++){
      const w=k*Math.PI/6,E=mad(mad(hip,u,x),add(mul(b1,cos(w)),mul(b2,sin(w))),r),t=mul(sub(E,hip),1/a); let v=Math.abs(m-d)*12+(1-cos(w))*0.15; for (const [c,g] of cones){ v+=Math.max(0,0.15-acos(clamp(dot(t,c),-1,1))+g)*3; }
      if (v>cost){ continue; } for (const [o,s] of [[E,0.075],[lerp(hip,E,0.6),0.075],[lerp(E,F,0.5),0.06]]){ const h=this.soup.nearest(o,s); v+=this.soup.inside(...o)?1:h?(s-h.d)*8:0; } if (v<cost){ cost=v; at=E; }
    }
    return {cost,at:sub(at,hip)};
  }
  rod(p){ let best=null,d=0.05; for (const [a,b,r1,r2] of this.soup.poles){ const e=sub(b,a),t=clamp(dot(sub(p,a),e)/dot(e,e),0,1),m=Math.abs(dist(p,lerp(a,b,t))-mix(r1,r2,t)); if (m<d){ d=m; best={c:lerp(a,b,t),axis:norm(e),r:mix(r1,r2,t)}; } } return best; }
  handhold(l,c,wide,far=3){
    const s=this.bowed(l,c),raw=[]; for (const o of this.offers){ if (dist(o.p,c)<0.4){ const n=norm(sub(s,o.p)); return {p:o.p,n,f:norm(onPlane(up,n)),q:1,hold:true,offer:o}; } }
    const around=(m,o)=>{ const n0=norm(onPlane(sub(s,m.c),m.axis)); for (let k=0;k<8;k++){ const w=k*Math.PI/4,n=add(mul(n0,cos(w)),mul(cross(m.axis,n0),sin(w))),p=mad(m.c,n,m.r); if (m.r>0.06 && dot(n,norm(sub(s,p)))<0.15){ continue; } if (o.k!==undefined){ raw.push({...o,p,n,...m}); continue; } const h=this.soup.nearest(p,0.07); if (h && dot(h.n,n)>0.7){ raw.push({...o,p:h.p,n:m.r>0.06?h.n:n,...m}); } } };
    const k=this.strands.nearest(c,wide+0.1); if (k){ around({c:k.p,axis:k.along,r:k.r},{k:k.k,t:k.t,mat:k.mat,far:k.d-0.12,limp:k.strand.kind==='grass'}); }
    let rods=[]; for (const o of [[0,0,0],[0,0.1,0],[0,-0.1,0],mul(right(this.view.yaw),0.1),mul(right(this.view.yaw),-0.1)]){
      const h=this.soup.nearest(add(c,o),wide); if (!h || dot(sub(add(c,o),h.p),h.n)<-0.02){ continue; } const g={mat:h.mat,far:dist(h.p,c)},m=(h.mat==='bark'||h.mat==='wood')&&this.rod(h.p);
      if (!m){ raw.push({...g,p:h.p,n:h.n}); } else if (!rods.some(q=>dist(q,m.c)<0.05)){ rods.push(m.c); around(m,g); }
    }
    const room=(o,f)=>{ const c=mad(o.p,o.n,palmOut+0.002); let v=0; for (const [a,r] of [[0.05,0.026],[-0.05,0.026],[-0.13,0.036]]){ const h=this.soup.nearest(mad(c,f,a),r); if (h){ v+=(r-h.d)*40+0.1; } } return v; };
    let best=null,score=-1e9; for (const o of raw){ if (o.k===undefined){ o.feel=this.feel(o.p,o.n); } o.q=this.strength(o,o.n);
      const base=o.q-o.far*far-(o.axis?dist(o.p,c)*far*0.3:0)-Math.max(0,dist(o.p,s)-reach)*4; if (base<score){ continue; } const f0=o.axis?norm(cross(o.axis,o.n)):norm(onPlane(sub(o.p,s),o.n)),g0=cross(o.n,f0);
      for (const w of o.axis?[0,0.5,-0.5,Math.PI,Math.PI+0.5,Math.PI-0.5,...(o.r>0.06||o.limp?[1,-1,1.57,-1.57]:[]),...(o.limp?[Math.PI+1,Math.PI-1]:[])]:[0,0.45,-0.45,0.9,-0.9,1.4,-1.4]){ const f=add(mul(f0,cos(w)),mul(g0,sin(w))),m=this.fit(l,o.p,o.n,f,far<3?0.35:0,s),v=base-m.cost*0.8-(o.axis?dot(f,o.axis)**2*(o.limp?0.2:Math.min(1,0.05/o.r)):0); if (v>score && v-room(o,f)>score){ score=v-room(o,f); best={p:o.p,n:o.n,f,q:o.q,hold:true,axis:o.axis,k:o.k,t:o.t,mat:o.mat,r:o.r,cost:m.cost,bend:m.bend}; } }
    }
    if (best&&dist(best.p,s)<reach+0.18){ return best; } const o=this.tree.joint(l.root),p=mad(o,limit(sub(c,o),reach+0.1),1),n=norm(sub(o,p)); return {p,n,f:norm(onPlane(this.armward(l,p),n)),q:0,hold:false};
  }
  think(dt){ const was=this.view,turn=Math.abs(was.yaw-this.glance.yaw)+Math.abs(was.pitch-this.glance.pitch); if (turn>0.004){ this.awake=this.t; } const front=this.ahead,gone=wrap(front-this.front),off=wrap(was.yaw-front); this.front=front; this.watch(was.yaw+(Math.abs(off)>0.9&&off*gone<0?gone:0),was.pitch); const g=this.gaze(),e=asin(clamp(g[1],-1,1))-this.view.pitch,k=dt/0.25; if (dot(g,this.tree.dir(part.head,[0,0,-1]))<0.8777){ this.view={yaw:this.view.yaw+(Math.abs(g[1])<0.97?wrap(yawOf(g)-this.view.yaw)*k:0),pitch:this.view.pitch+e*k}; } this.glance={...this.view}; this.energy=Math.max(this.energy,Math.min(tune.energy,this.energy+40*turn)); this.bodily(dt); this.aloft(); this.shuffle(dt); for (const l of this.feet){ if (l.state==='planted' && l.load>60 && this.hands.some(h=>h.grip)){ l.spot={p:mad(l.at,l.n,-0.015),q:l.spot?.q||soleFrame(l.n,l.fwd)}; } } for (const l of this.hands){ if (l.grip){ this.regrip(l,dt); } } for (const l of this.limbs){ if (l.cmd){ this.launch(l); } if (l.swing){ this.swinging(l,dt); } } this.wish(dt); }
  bodily(dt){
    const busy=!this.sat||this.t-this.awake<0.8||this.tuck||this.limbs.some(l=>l.press!==null||l.cmd||l.swing)||this.t-this.last<1; this.rest=clamp(this.rest+(busy?-5:2)*dt,0,1);
    const h=this.hands,l=this.limbs[2],o=this.pair(l),down=this.butt>150||this.knees>150; if (!o || this.sat){ this.sink=0; } else if (this.t-Math.max(l.press,o.press)>0.2){ if (this.low>=1 && (this.sink+=dt)>0.6){ this.fund(2); } this.low=clamp(this.low+(this.sink>0.6?-dt:this.sink||this.seated()?0:dt)*1.2,0,1); } const P=this.pelvis,floor=this.butt+this.lain>100?this.soup.supports(P[0],P[2]).filter(h=>h.y<P[1]).at(-1)?.y??-1e9:-1e9,fallen=(this.tree.dir(0,up)[1]<0.5||this.butt+this.lain>100&&P[1]-floor<0.3)&&!this.rising&&!h.some(l=>this.grasp(l)||l.swing); if (fallen && !o && !this.sat){ this.fall(this.tree.dir(0,up)[1]>0.7); }
    const fit=this.feet.some(l=>l.state==='planted'&&l.firm>0.3)&&this.tree.dir(0,up)[1]>0.6||h.some(l=>l.grip); this.lying=down&&!fit&&!this.rising?(this.lying||0)+dt:0; if (this.lying>0.35 && !this.sat){ this.fall(); } if (this.leap && (this.leap.push && this.air && this.v[1]>0 || this.t-this.leap.t>0.7)){ this.fly(); }
    if (this.tuck && (!h.every(l=>l.grip) || h.some(l=>l.cmd))){ this.tuck=false; } if (this.pair(h[0]) && this.t-Math.max(h[0].press,h[1].press)>0.2){ this.tuck=true; }
  }
  shuffle(dt){
    if (this.rising){
      const tall=this.pelvis[1]-Math.min(...this.feet.map(l=>l.at[1])),c=mad([this.c[0],this.pelvis[1],this.c[2]],forward(this.turnTo),0.22*(1-smooth(0.3,0.7,tall))),off=l=>len(flat(sub(l.at,c))),still=this.feet.every(l=>!l.cmd&&!l.swing),good=l=>l.firm>0.3&&off(l)<(tall>0.75?0.22:0.32); if (this.sat || this.t-this.rising>8 || still && tall>0.8 && this.feet.every(good)){ this.rising=0; return; }
      const set=this.feet.some(good); this.low=clamp(this.low+(tall>0.75||set?-4:4)*dt,0,0.8); if (this.tree.dir(part.chest,[0,0,-1])[1]>0.85 || !still){ return; }
      const bad=this.feet.filter(l=>!good(l)&&!(this.t-l.landed<0.1)).sort((a,b)=>off(b)-off(a)); for (const l of bad.every(l=>dot(sub(l.at,c),forward(this.turnTo))>0)?bad:bad.slice(0,1)){ this.settle(l,0.04,c); } return;
    }
  }
  spine(){ const T=this.tree,a=norm(sub(T.joint(part.chest),this.pelvis)); return {a,f:norm(onPlane(T.dir(part.chest,[0,0,-1]),a))}; }
  near(l,p,n){ const d=sub(this.tree.joint(l.root),p); return this.handhold(l,mad(p,norm(onPlane(d,n)),clamp(len(d)-0.3,0,0.12)),0.16,1); }
  regrip(l,dt){
    const g=l.grip,T=this.tree; if (g.k!==undefined){ l.n=T.dir(l.end,[l.side,0,0]); g.f=T.dir(l.end,[0,-1,0]); return; }
    if (g.to){ const k=g.to,d=sub(k.p,g.p),far=len(d),u=Math.min(1,0.35*dt/(far+1e-9)),h=this.soup.nearest(mad(g.p,d,u),0.09); g.p=h?.p||g.p; l.n=norm(lerp(l.n,k.n,Math.max(u,dt*4))); g.f=norm(onPlane(lerp(g.f,k.f,Math.max(u,dt*4)),l.n)); if (far<0.01 && dot(l.n,k.n)>0.98 && dot(g.f,k.f)>0.98 || this.t>g.till || !this.spare(l)){ g.to=null; g.feel=null; } return; }
    g.wait=(g.wait??0.35)-dt; if (g.wait>0 || this.tuck || l.cmd || !this.spare(l)){ return; } g.wait=0.1; const cost=this.fit(l,g.p,l.n,g.f).cost+Math.max(0,0.94-dot(T.dir(l.end,[l.side,0,0]),l.n))*6; if (cost<0.7){ return; }
    const k=this.near(l,g.p,l.n),d=sub(k.p,g.home); if (k.hold && k.k===undefined && (k.axis?Math.abs(dot(d,k.axis)):len(d))<0.15 && k.q>l.q-0.25 && k.cost<cost-0.35){ g.to=k; g.till=this.t+1; }
  }
  bears(l,p,n,k){ return {l,p,n,along:(l.hand?0.35:1)*k,side:(l.hand?0.18:0.3)*k}; }
  spare(l){ if (!(l.hand?l.grip:l.firm>0.3)){ return true; } const rest=this.limbs.filter(o=>o!==l&&!o.swing&&(o.hand?o.grip:o.state==='planted'&&o.firm>0.3)); if (!rest.length){ return false; } const x=carried(rest.map(o=>this.bears(o,o.hand?this.grasp(o):o.at,o.n,1)),this.c[1]).x; return len(sub(x,flat(mad(this.c,this.v,0.25))))<0.27+0.2*rest.filter(o=>o.grip&&o.q>0.5).length; }
  launch(l){
    const other=this.limbs[l.i^1],c=l.cmd; const laid=this.borne>0.5; if (!l.hand && !laid && !this.hands.some(h=>h.grip) && (other.swing && !(other.swing.u>0.5 && len(flat(this.v))>1.6) || l.firm>0.3 && !(other.state==='planted'&&(other.firm>0.3||this.t-c.t>0.35)))){ if (this.t-c.t>0.5){ l.cmd=null; } return; }
    l.cmd=null; if (this.energy<tune.step){ return; } l.grip=null; l.offer=null; const from=l.at.slice(),d=dist(from,c.to.p); 
    l.state='swing'; l.swing={from,to:c.to,u:0,T:0.3,...this.route(l,from,c.to,0.05+0.05*Math.min(1,d)+0.08*(c.again||0)),again:c.again||0,own:c.own,work:true,lead:c.pace<1?0.55:c.own?0.35:0.67,fwd:l.fwd}; const w=l.swing.way,tall=Math.abs(c.to.p[1]-from[1]),more=w.away+w.aside+Math.max(0,w.lift-0.12); l.swing.T=clamp((l.hand?0.16+0.35*d+0.3*more:0.16+0.14*len(flat(sub(c.to.p,from)))+0.45*Math.max(0,tall-0.08)+0.35*more)/c.pace,0.18,1.2); if (!l.hand){ this.stance=other; } else if (!c.again){ this.across(l,c.to.p); }
  }
  swinging(l,dt){
    const w=l.swing; if (w.to.hold && Math.floor((w.t||0)*12)!==Math.floor(((w.t||0)+dt)*12)){ const o=w.to,now=this.fit(l,o.p,o.n,o.f),k=this.near(l,o.p,o.n),b=w.base??=o,home=b.k===undefined?b.home||b.p:this.strands.on(b.k,b.t); if (k.hold && dist(k.p,home)<0.05 && k.cost<now.cost-0.2){ w.to={...k,home}; w.bend=k.bend; } } const T=w.to,late=l.path?dist(this.ease.tip(l),l.at):0; w.t=(w.t||0)+dt; w.u+=dt/w.T*(w.u<1?1-smooth(0.1,0.26,late):1); if (T.k!==undefined){ T.p=mad(this.strands.on(T.k,T.t),T.n,this.strands.segs[T.k].r); } w.stuck=late>0.1&&len(this.tree.speed(l.end,l.at))<0.25?(w.stuck||0)+dt:0; if (w.stuck>0.35 && w.again<5){ Object.assign(w,this.route(l,l.at,T,0.09+0.03*w.again),{from:l.at.slice(),u:0,stuck:0,again:w.again+1,T:Math.max(0.3,w.T*0.7)}); } const u=Math.min(w.u,1),s=u*u*(3-2*u);
    if (l.hand){
      const goal=mad(T.p,T.n,palmOut+0.05*(1-u)),faces=k=>dot(this.tree.dir(l.end,[l.side,0,0]),k.n)>0.6&&dot(this.tree.dir(l.end,[0,-1,0]),k.f)>0.3; const p=trace(w.way,w.from,goal,u); l.path={p,v:mul(sub(trace(w.way,w.from,goal,Math.min(1,u+0.02)),p),w.u<1?1/(0.02*w.T):0),q:palmFrame(l.side,T.n,T.f)};
      if (T.hold && w.u>0.6 && dist(l.at,T.p)<0.062 && faces(T)){ this.take(l,T); return; } if (w.u>1.05){ const k=this.handhold(l,l.at,0.1); if (k.hold && k.q>0.6 && dist(k.p,l.at)<0.085 && faces(k)){ this.take(l,k); return; } } if (w.u>1.3 && T.hold && w.again<2){ l.cmd={to:T,pace:0.8,t:this.t,again:w.again+1}; return; } if (w.u>1.7){ const k=this.handhold(l,l.at,0.13); if (k.hold && dist(k.p,l.at)<0.12 && faces(k)){ this.take(l,k); return; } this.drop(l); } else if (w.t>1.5+w.T){ this.drop(l); } return;
    }
    const goal=mad(T.p,T.n,-0.025),p=this.arc(l,w.way,w.from,goal,this.timed(w,u),w.hip); l.path={p,v:w.u<1?mul(sub(this.arc(l,w.way,w.from,goal,this.timed(w,Math.min(1,u+0.02)),w.hip),p),1/(0.02*w.T)):[0,0,0],q:soleFrame(norm(lerp(up,T.n,s)),norm(lerp(w.fwd,T.fwd,s)))};
    const borne=w.u>0.3&&this.borne<0.5&&l.up[1]>100&&this.butt+this.lain+this.knees<100&&!this.supports().length; if (borne || w.u>0.75 && l.touch && (w.u>1 || dist(l.at,T.p)<0.05) || w.u>1.5 || w.t>w.T*3+0.5){ l.state='planted'; l.swing=null; l.aim=null; l.spot={p:l.at.slice(),q:soleFrame(T.n,T.fwd)}; l.q=T.q; l.fwd=T.fwd; l.n=T.n; l.landed=this.t; l.work=!w.own&&w.work; this.heave(l,l.at); if (!borne && !w.own && dist(l.at,T.p)>0.1 && w.again<3){ l.cmd={to:T,pace:0.8,t:this.t,again:w.again+1}; } }
  }
  route(l,from,to,least,hip=this.hip(l)){
    const T=this.tree,o=this.limbs[l.i^1],rise=to.p[1]-from[1],mid=lerp(from,to.p,0.5),wall=this.soup.nearest(lerp(mid,hip,0.3),0.6),out=wall&&len(flat(wall.n))>0.3?norm(flat(wall.n)):norm(flat(sub(hip,mid))),side=mul(right(this.turnTo),l.side),f0=norm(flat(T.dir(l.end,[0,0,-1]))),f1=l.hand?null:to.fwd,trunk=[T.joint(0),T.at(part.chest,[0,0.1,0])],legs=l.hand?this.legs(hip,lerp(from,to.p,0.5)):[],mate=l.hand?null:[T.joint(o.mid),mad(T.joint(o.end),T.dir(o.end,up),-0.06)];
    let best=null,cost=1e9; for (const lift of [0,0.06,0.14,0.26,0.4,0.55]){ for (const away of [0,0.08,0.18,0.3]){ for (const aside of l.hand?[0,0.12,0.28]:[0,0.08,0.18,0.35]){ for (const lag of [0,0.25,0.5]){
      const price=lift*0.5+away*0.6+aside*0.7+lag*0.1; if (price>=cost){ continue; } const way={lift:least+lift,away,aside,lag,out,side,rise}; let sum=price,was=from; for (let k=1;k<9&&sum<cost;k++){ const u=k/9,p=l.hand?trace(way,from,to.p,u):this.arc(l,way,from,to.p,u,hip),f=f1?norm(lerp(f0,f1,u)):null; for (const q of f?[mad(mad(p,up,0.045),f,0.12),mad(mad(p,up,0.045),f,-0.04),mad(p,up,0.16)]:[p,mad(p,norm(sub(hip,p)),0.12)]){ const wide=k===8?0.05:0.085,h=this.soup.nearest(q,wide); if (h){ sum+=(wide-h.d)*(k===8?2:8); } else if (this.soup.inside(...q)){ sum+=1; } } { const q=l.hand?p:mad(p,up,0.06),d=pair(...trunk[0],...trunk[1],...q,...mad(q,up,0.01)); sum+=Math.max(0,(l.hand?0.24:0.2)-d)*4; if (!l.hand){ sum+=Math.max(0,0.3-dist(q,hip))*4; } } for (const [c,d] of legs){ sum+=(clear(hip,p,c,d,0.21)+clear(was,p,c,d,0.15))*4; } was=p; if (mate){ const a=mad(p,up,0.06),d=pair(...mate[0],...mate[1],...a,...mad(a,f,0.12)); sum+=Math.max(0,0.12-d)*6; } }
      if (sum<cost){ cost=sum; best=way; }
    } } } }
    return {way:best,hip,even:l.hand?null:this.even(l,best,from,to.p,hip)};
  }
  armward(l,p){ const s=this.tree.joint(l.root),m=this.tree.joint(l.mid); return norm(add(norm(sub(p,s)),norm(sub(p,m)))); }
  prone(){ const T=this.tree; return smooth(0.2,1.1,-atan2(T.dir(0,[0,0,-1])[1],T.dir(0,up)[1])); }
  resting(l){ const prone=this.prone(); return mad(mul(forward(this.turnTo),l.hand?mix(0.25,0.35,prone):mix(0.55,-0.6,prone)),right(this.turnTo),l.side*0.15); }
  shift(d,w,h=up,turn=0,T=0.7){ this.seat={p0:this.pelvis.slice(),q0:this.tree.world[0].slice(),c0:this.tree.world[part.chest].slice(),d,w,h,turn,T,t:this.t}; }
  bed(){ const h=this.soup.ray(this.pelvis,[0,-1,0],1.5); return h?h.n:up; }
  left(){ const s=this.seat; return s?.T?quat.mul(this.restPose(1).q,quat.back(this.restPose().q)):[1,0,0,0]; }
  heave(l,p){ this.carry(l,p); if (this.seat){ this.seat.by=l; } }
  carry(l,p){
    if (this.borne<0.5 || this.seat?.turn && this.t<this.seat.t+this.seat.T){ return; }
    const P=this.pelvis,N=this.bed(),go=this.left(),r=add(flat(sub(this.hip(l),P)),this.resting(l)),g=flat(sub(p,P)),d=limit(mul(onPlane(sub(sub(p,P),add(sub(this.hip(l),P),this.resting(l))),N),0.8),0.3);
    if (!l.hand){ this.shift(d,quat.log(quat.mul(quat.exp(...mul(N,clamp(wrap(yawOf(g)-yawOf(r)),-1,1)*0.4)),go))); return; }
    const s=quat.turn(go,sub(this.tree.joint(part.head),P)),L=len(s),a=onPlane(s,N),e=norm(a),c=add(a,lerp(d,mul(e,Math.max(0,dot(d,e))),dot(a,a)/(L*L))),b=limit(c,L),to=mad(b,N,Math.sqrt(Math.max(0,L*L-dot(b,b)))),n=cross(s,to); this.shift(sub(d,sub(b,a)),quat.log(quat.mul(quat.exp(...mul(norm(n),atan2(len(n),dot(s,to)))),go)));
  }
  across(l,p){
    if (this.borne<0.5){ return; }
    const {a,f}=this.spine(),x=dot(sub(p,this.tree.joint(part.chest)),this.tree.dir(0,[1,0,0])); if (-x*l.side<0.38){ return; }
    this.fund(3); for (const o of this.limbs){ if (o!==l){ o.work=false; } }
    const N=this.bed(),back=dot(f,N)<-0.5,h=norm(mad(norm(onPlane(add(a,sub(p,this.pelvis)),N)),N,back?packRise:0)),w=mul(norm(cross(a,h)),acos(clamp(dot(a,h),-1,1))),g=quat.turn(quat.exp(...w),this.tree.dir(0,[0,0,-1])),to=norm(onPlane(mul(N,back?1:-1),h)),turn=atan2(dot(cross(g,to),h),dot(g,to)); this.shift([0,0,0],w,h,turn*x>0&&Math.abs(turn)>2?turn-Math.sign(turn)*2*Math.PI:turn,2.5*l.swing.T);
  }
  restPose(end){
    const s=this.seat,u=end??(s.T?slide((this.t-s.t)/s.T):0),q=quat.mul(quat.exp(...mul(s.h,s.turn*u)),quat.exp(...mul(s.w,u))); return {p:mad(s.p0,s.d,u),q:quat.mul(q,s.q0),c:quat.mul(q,s.c0)};
  }
  take(l,T){ this.heave(l,T.p); l.work=true; l.state='planted'; l.swing=null; l.aim=null; l.rest=0; l.landed=this.t; l.q=T.q; l.n=T.n; l.mat=T.mat; l.offer=T.offer||null; const r=T.k===undefined?0:this.strands.segs[T.k].r; l.grip={k:T.k,t:T.t,r,p:T.p.slice(),home:T.p.slice(),offer:T.offer,f:T.f,bend:T.bend,round:T.r,local:[-l.side*(palmOut+r),-size.palm,0]}; if (T.k===undefined&&!T.offer){ l.grip.p=this.soup.nearest(this.tree.at(l.end,l.grip.local),0.1)?.p||T.p.slice(); } this.events.push({kind:'grab',l}); }
  aloft(){
    this.air=this.limbs.some(l=>!l.hand&&l.touch)||this.hands.some(l=>l.grip)||this.butt>100||this.knees>100?0:this.air+1/120;
  }
  shuffling(i,p){ const T=this.tree; return limit(mul(sub(this.ease.tree.at(i,T.inner(i,sub(p,T.joint(i)))),p),1/0.15),0.9); }
  grasp(l){ return l.grip?this.spot(l.grip):null; }
  wish(dt){
    const T=this.tree,G=this.ease.tree,P=this.pelvis,feet=this.feet,on=feet.filter(l=>l.state==='planted'&&(l.firm>0.3||l.work||this.borne<0.5)),grips=this.hands.filter(l=>this.grasp(l)),moving=this.limbs.filter(l=>l.swing),step=moving.find(l=>!l.hand),base=on.find(l=>l.firm>0.3)||on[0];
    const bears=this.bears,on2=[...on.map(l=>bears(l,l.at,l.n,(l.firm>0.3||!grips.length?1:0.25)*(l.cmd&&!step?0.12:l.landed>this.t-0.45?1.6:1))),...grips.filter(l=>!l.swing).map(l=>bears(l,this.grasp(l),l.n,l.cmd?0.12:1)),...moving.filter(l=>!l.hand||l.swing.to.hold).map(l=>bears(l,l.swing.to.p,l.swing.to.n,l.hand?smooth(0.3,1,l.swing.u):on.length>1||grips.length?smooth(0.2,1,l.swing.u):l.swing.lead/(1-l.swing.lead)))].filter(s=>s.along>1e-3);
    const lain=clamp((this.butt+this.lain+this.knees)/(this.m*9.81),0,1); this.borne=mix(this.borne,this.sat?1:lain*Math.min(1,this.low*1.25),0.06); const load=on2.length?carried(on2,this.c[1]):null; this.tall=this.sat?smooth(0.5,0.75,this.tree.dir(part.chest,up)[1]):1; on2.forEach((s,i)=>{ s.share=clamp(load.loads[i][1]*2.5,0,1); }); for (const l of this.limbs){ if (dist(T.joint(l.root),l.at)>(l.hand?0.75:0.92)){ l.work=false; } l.drag=l.hand||l.work?0:this.borne; } const own=load?on2.reduce((a,s,i)=>a+(s.l.hand?load.loads[i][1]:0),0):0; this.byHand=clamp(own,0,1); const x=load?load.x:flat(this.c),e=flat(sub(x,this.c)),off=load?len(sub(e,mul(flat(this.v),0.15))):1; this.sure=clamp(this.sure+clamp(Math.max(1-smooth(0.4,0.75,off),this.borne)-this.sure,-dt*4,dt*8),0,1);
    let v=limit(mul(e,1/(step?Math.max(0.09,(1.05-step.swing.u)*step.swing.T):0.16)),step&&!grips.length?2.4:1.6); const willing=feet.some(l=>l.press!==null||l.cmd&&!l.cmd.own);
    if (step && base && !grips.length && !willing){ const s=step.swing,d=norm(v),room=Math.max(0,...[base.at,s.to.p].map(p=>dot(sub(p,this.c),d)))/0.32; v=limit(v,s.own?Math.min(room,len(flat(this.v))):room); } else if (!step && !grips.length && on.some(l=>this.t-l.landed<0.2 && dot(sub(l.at,this.c),this.v)>-0.1) && willing){ v=this.go; }
    if (this.air){ v=flat(this.v); this.go=v; } v=mul(v,1-this.borne); const c=limit(sub(v,this.go),14*dt); this.go=[this.go[0]+c[0],0,this.go[2]+c[2]];
    const {yaw,pitch}=this.view,cp=cos(pitch),gaze=[-sin(yaw)*cp,sin(pitch),-cos(yaw)*cp],tip=norm(mad(mad(up,flat(this.v),0.06),forward(this.turnTo),0.06+0.8*this.low*(1-this.borne)-3*this.borne*smooth(1,1.35,pitch)));
    const limbs=[],lifting=l=>l.cmd&&!(step&&step.swing.u<1); for (const l of this.limbs){ if (this.idle(l)){ continue; } const w=l.swing; if (w){ limbs.push({l,p:l.path.p,q:l.path.q,firm:(w.u<0.5&&!l.hand?0.15:0.6)*(l.hand?1:1-0.9*this.borne),next:w.to.p,near:smooth(0.2,1,w.u),bear:false,knee:l.hand?null:this.knee(l,l.path.p,l.path.q).at}); } else if (l.grip){ const g=l.grip,at=this.spot(g); if (g.k===undefined||!g.keep||dist(g.keep,at)>0.1||len(flat(this.v))>0.15){ g.keep=at; } limbs.push({l,p:g.keep,q:T.world[l.end],n:l.n,firm:0.4,k:l.cmd?0.15:1,bear:!l.cmd}); } else if (!l.hand && l.state==='planted' && on.includes(l) && l.drag<0.6){ limbs.push({l,p:l.firm>0.3?l.at:l.spot?.p||l.at,q:soleFrame(l.n,l.fwd),n:l.n,firm:(lifting(l)?0.05:0.5)*(1-0.9*this.borne),k:lifting(l)?0.05:1-l.drag,bear:!lifting(l),long:mix(0.985,0.88,clamp(4*(1-l.n[1]),0,1)*clamp(1-3*this.byHand,0,1)),share:on2.find(s=>s.l===l)?.share??1}); } }
    this.haul=clamp(this.haul+(this.tuck?dt:-dt)*4,0,1); this.pose=this.natural(dt); const slow=[]; for (const l of this.limbs){ const idle=this.idle(l); l.lax=clamp((l.lax??1)+(idle?3:-6)*dt,0,1); if (idle){ slow.push(l.root,l.mid,l.end); } } for (const i of slow){ this.pose[i]=links[i].hinge?T.angle[i]:T.rel[i]; } const stood=limbs.some(h=>h.bear)?1:0,free=this.air>0.05&&!moving.length,rest=free?1:this.rest; if (this.rest===1 && this.still && this.borne<0.5){ this.pose=this.still.slice(); this.pose[part.head]=this.facing(yaw,pitch); this.vd=[0,0,0]; this.vc=[0,0,0]; this.ease.follow(T); return; }
    if (this.borne<0.5||this.haul||this.limbs.some(l=>l.cmd||l.swing)||this.seat?.T&&this.t<this.seat.t+this.seat.T){ this.busy=this.t; } const work=this.t-this.busy<0.15; this.lax=clamp(this.lax+(work?-6:3)*dt,0,1); if (!work){ this.pose=links.map((l,i)=>i>3?loose[i]:T.rel[i]); this.pose[part.head]=this.facing(yaw,pitch); this.vd=[0,0,0]; this.vc=[0,0,0]; this.still=null; if (this.seat){ this.lean=this.restPose(); this.seat=null; } const lean=this.lean||={q:T.world[0],c:T.world[part.chest]},side=clamp(quat.log(quat.mul(quat.back(T.world[0]),spun(yaw,pitch)))[1],-1,1)*0.7,half=quat.mul(quat.exp(...mul(quat.log(quat.mul(quat.back(lean.q),lean.c)),0.5)),spun(side/2)); this.pose[1]=half; this.pose[2]=half; const f=T.dir(0,[0,0,-1]),u=T.dir(0,up); this.turnTo=yawOf(mad(f,u,-f[1])); this.goal=P; this.face=lean.q; this.bust=T.world[part.chest]; for (const l of this.limbs){ l.aim=null; if (l.grip){ l.grip.bend=null; } } this.ease.follow(T); return; }
    const s=this.seat; if (this.borne<0.5){ this.seat=null; } else if (!s?.p0){ const a=this.spine().a,n=cross(a,up),l=len(n); if (this.squat){ this.shift([0,0,0],mul(n,atan2(l,a[1])/(l+1e-9))); } else { this.shift([0,0,0],[0,0,0],up,0,0); } this.squat=false; }
    const front=this.soup.nearest(this.eye,0.45),face0=front&&{n:front.n,gap:Math.min(0.45-front.d,0.12)};
    this.ease.round({limbs,face0,from:T,low:this.low,pull:this.haul,lift:this.sat?0:stood*(1-rest)*(1-this.borne)*(1-smooth(0.12,0.38,len(sub(e,mul(flat(this.v),0.12))))),upright:mix(this.tall,0.05,rest*(1-this.tall))*(1-this.borne),up:tip,gaze,x:rest>0.95?null:mad(flat(this.c),this.go,lead),steady:1-this.borne,seat:this.seat&&this.restPose(),pose:this.pose,face:this.sat?null:{yaw,w:2*(1-this.byHand)**2*(1-this.borne)},leash:{p:P,q:T.world[0],k:mix(0.3,40,Math.max(rest,1-stood)),mids:rest>0.5?[]:this.limbs.filter(l=>l.swing||l.grip).map(l=>[l.mid,T.joint(l.mid)])},touching:new Set(limbs.filter(h=>!l0(h)).map(h=>h.l.end))},this.soup);
    const f=G.dir(0,[0,0,-1]),u=G.dir(0,up),chase=i=>{ const p=T.joint(i),d=sub(G.joint(i),p),now=flat(T.speed(i,p)),v=add(now,limit(sub(limit(mul(flat(d),1/mix(lead,0.15,this.borne)),mix(2.6,0.9,this.borne)),now),mix(0.28+0.5*this.byHand,0.15,this.borne))); v[1]=clamp(d[1]/mix(0.12,0.2,this.borne),-1.6,1.1); return v; }; this.turnTo=yawOf(mad(f,u,-f[1])); this.goal=G.joint(0); this.vd=chase(0); this.vc=chase(part.chest); this.face=G.world[0]; this.bust=G.world[part.chest];
    if (this.leap){ this.leap.push||=P[1]-Math.min(...on.map(l=>l.at[1]))<0.78||this.t-this.leap.t>0.3; this.vd=this.leap.push?mad(T.speed(0,P),sub(this.leap.v,this.v),3.5):[0,-1,0]; } this.open=this.byHand>0.05?0.6:0.12;
    this.pose=links.map((l,i)=>slow.includes(i)?loose[i]:l.hinge?G.angle[i]:G.rel[i]); this.pose[part.head]=this.facing(yaw,pitch); this.still=this.rest===1?links.map((l,i)=>l.hinge?T.angle[i]:T.rel[i]):null;
    for (const l of this.limbs){ const bend=sub(G.joint(l.mid),G.joint(l.root)); if (l.swing){ l.aim={p:this.ease.tip(l),v:l.path.v,q:l.path.q,bend}; } if (l.grip){ l.grip.bend=bend; } l.bent=bend; }
  }
  idle(l){ return this.borne>0.5&&!this.haul&&!l.cmd&&!l.swing&&!l.grip&&!(this.seat?.by===l&&this.t<this.seat.t+this.seat.T); }
  facing(yaw,pitch){ return quat.exp(...limit(quat.log(quat.mul(quat.back(this.tree.world[part.chest]),spun(yaw,pitch))),1.15)); }
  natural(dt){
    const T=this.tree,p=links.map(l=>l.hinge?0.25:[1,0,0,0]),view=this.view,see=quat.log(quat.mul(quat.back(T.world[0]),spun(view.yaw,view.pitch))),twist=clamp(see[1],-0.7,0.7)*mix(0.45,0.15,Math.min(1,this.byHand*3*(1-this.borne))),bow=clamp(see[0]+0.25,-1.2,0.6)*mix(0.32,0.6,this.borne)-0.35*this.low*(1-this.borne); p[1]=spun(twist/2,bow/2); p[2]=spun(twist/2,bow/2);
    const back=atan2(T.dir(0,[0,0,-1])[1],T.dir(0,up)[1]),prone=this.prone(),fore=mad(this.pelvis,forward(this.turnTo),0.5),laid=this.sat||this.borne>0.5,under=laid&&this.soup.supports(fore[0],fore[2]).filter(h=>h.y<fore[1]+0.4).at(-1),knee=under?clamp(0.8-1.6*(fore[1]-under.y-0.05),0,1):0;
    for (const l of this.limbs){
      if (laid && !l.hand){ p[l.root]=quat.exp(mix(Math.max(1.2,1.57+knee-back),0.1,prone),0,l.side*0.12); p[l.mid]=mix(1.5,0.3,prone); p[l.end]=quat.exp(...mul(limit(quat.log(quat.mul(quat.back(T.world[l.mid]),soleFrame(l.n,forward(this.turnTo)))),0.8),1-prone)); continue; }
      if (!l.hand){ p[l.root]=quat.exp(0.05,0,l.side*0.1); p[l.mid]=0.08; p[l.end]=[1,0,0,0]; continue; }
      const [thigh,other]=[l.i+2,(l.i^1)+2].map(i=>quat.log(T.rel[this.limbs[i].root])[0]),bent=(thigh+other)/2,swing=(thigh-other)/2; p[l.root]=laid?quat.exp(mix(Math.max(-0.7,0.1-back),0.3,prone),0,l.side*mix(0.25,1.2,prone)):quat.mul(quat.exp(clamp(0.12-0.9*swing+0.8*(bent-0.15),-0.5,1.3),0,0),quat.exp(0,0,l.side*0.2)); p[l.mid]=laid?mix(0.35,1.6,prone):0.35+0.25*clamp(-swing,0,1); p[l.end]=quat.exp(0,l.side*0.5,0);
      if (l.state==='free' && l.aim && this.t>(l.rest||0)){ l.aim=null; }
    }
    return p;
  }
}
