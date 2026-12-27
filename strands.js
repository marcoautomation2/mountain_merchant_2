import {dist,add,sub,mad,norm,dot} from './vec.js';
import {pair,share} from './contact.js';
const g=9.81;
export class Strands{
  constructor(){ this.all=[]; this.p=[]; this.rest=[]; this.m=[]; this.stiff=[]; this.segs=[]; }
  add(kind,pts,{r=0.015,taper=0,mass=0.1,stiff=0,ends=[true,false],color,mat='rope',data}={}){
    const first=this.m.length,s={kind,first,n:pts.length,r,mat,color,data,seg:this.segs.length,ends,awake:0,box:null,id:this.all.length};
    pts.forEach((q,i)=>{ const k=i/(pts.length-1),fixed=i===0&&ends[0]||i===pts.length-1&&ends[1]; this.p.push(...q); this.rest.push(...q); this.m.push(fixed?0:mass*(1-taper*k)); this.stiff.push(stiff*(1-taper*k)**2/Math.max(0.3,k*k*4)); if (i){ this.segs.push({a:first+i-1,b:first+i,l:dist(pts[i-1],q),r:r*(1-taper*(k-0.5/(pts.length-1))),strand:s,i:i-1}); } });
    this.all.push(s); return s;
  }
  build(){
    const n=this.m.length; for (const k of ['p','rest','m','stiff']){ this[k]=Float64Array.from(this[k]); } this.v=new Float64Array(n*3); this.U=new Float64Array(n*3); this.w=new Float64Array(n); this.E=new Float64Array(this.segs.length*6); this.start=this.p.slice(); this.keep=this.p.slice(); this.live=[];
    for (const s of this.all){ let r=0; const c=this.at(s.first+(s.n>>1)); for (let i=0;i<s.n;i++){ r=Math.max(r,dist(c,this.at(s.first+i))); } s.mid=c; s.reach=s.kind==='rope'?this.segs.slice(s.seg,s.seg+s.n-1).reduce((a,q)=>a+q.l,0):r; s.length=[0]; for (let i=1;i<s.n;i++){ s.length.push(s.length[i-1]+this.segs[s.seg+i-1].l); } } return this;
  }
  at(i){ return [this.p[i*3],this.p[i*3+1],this.p[i*3+2]]; }
  along(k,t,far,way){ let s=this.segs[k],left=far*Math.sign(dot(sub(this.at(s.b),this.at(s.a)),way)||1); for (;;){ const x=t+left/s.l,step=x<0?-1:1,next=this.segs[k+step]; if (x>=0&&x<=1 || next?.strand!==s.strand){ return {k,t:Math.max(0,Math.min(1,x))}; } left-=((step>0?1:0)-t)*s.l; k+=step; t=step>0?0:1; s=next; } }
  on(k,t){ const s=this.segs[k],a=s.a*3,b=s.b*3,p=this.p; return [0,1,2].map(i=>p[a+i]+(p[b+i]-p[a+i])*t); }
  wake(c,held){ this.live=this.all.filter(s=>{ const r=s.reach+1.3,m=s.mid; s.near=(c[0]-m[0])**2+(c[1]-m[1])**2+(c[2]-m[2])**2<r*r||held.has(s); if (s.near){ s.awake=1.5; } return s.awake>0; }); }
  begin(h){
    const {v,U,w,m,p,rest,stiff}=this; this.h=h; w.fill(0);
    for (const s of this.live){ let fast=0; for (let i=s.first;i<s.first+s.n;i++){
      if (m[i]===0){ U[i*3]=U[i*3+1]=U[i*3+2]=0; continue; } const k=stiff[i],c=s.kind==='rope'?m[i]*(s.near===false?6:0.6):2*Math.sqrt(k*m[i])*0.35,all=m[i]+k*h*h+c*h; w[i]=1/(all+(s.kind==='rope'?Math.min(3*all,h*(this.tight(i-1,s)+this.tight(i,s))):0)); let q=0;
      for (let a=0;a<3;a++){ const j=i*3+a; q+=v[j]*v[j]; U[j]=(m[i]*(v[j]-(a===1&&s.kind==='rope'?g*h:0))+k*h*(rest[j]-p[j]))/all; } fast=Math.max(fast,q); }
      if (s.kind==='rope'){ for (let i=s.first;i<s.first+s.n-1;i++){ for (let a=0;a<3;a++){ const j=i*3+a,f=(v[j+3]-v[j])*0.35; if (m[i]){ U[j]+=f; } if (m[i+1]){ U[j+3]-=f; } } } }
      s.awake=fast>(s.near===false?0.06:1e-4)?Math.max(s.awake,0.5):s.awake-h; }
  }
  tight(i,s){ const q=this.segs[s.seg+i-s.first]; return i<s.first||i>s.first+s.n-2?0:-(q.pull||0)/q.l; }
  rows(sys){
    const {p,segs,h}=this; for (const s of this.live){ for (let k=s.seg;k<s.seg+s.n-1;k++){ if (sys.full()){ return; }
      const q=segs[k],a=q.a*3,b=q.b*3,x=p[b]-p[a],y=p[b+1]-p[a+1],z=p[b+2]-p[a+2],l=Math.sqrt(x*x+y*y+z*z),i=sys.light((q.l-l)/h*0.4,-1e9,s.kind==='rope'?0:1e9,s.kind==='rope'?0.003:0,q.pull||0); q.row=i; sys.node(i,q.a,-x/l,-y/l,-z/l); sys.node(i,q.b,x/l,y/l,z/l);
    } }
  }
  store(){ const {p,keep}=this; for (const s of this.live){ for (let j=s.first*3;j<(s.first+s.n)*3;j++){ keep[j]=p[j]; } } }
  restore(){ const {p,keep}=this; for (const s of this.live){ for (let j=s.first*3;j<(s.first+s.n)*3;j++){ p[j]=keep[j]; } } }
  settle(sys){ for (const s of this.live){ for (let k=s.seg;k<s.seg+s.n-1;k++){ const q=this.segs[k]; q.pull=q.row>=0&&q.row<sys.n?sys.push[q.row]:0; q.row=-1; } } }
  move(h){ const {p,U,v}=this; for (const s of this.live){ for (let j=s.first*3;j<(s.first+s.n)*3;j++){ p[j]+=U[j]*h; } } }
  carry(){ const {U,v}=this; for (const s of this.live){ for (let j=s.first*3;j<(s.first+s.n)*3;j++){ v[j]=U[j]; } } }
  ends(){ const {p,E,segs}=this; for (const s of this.live){ for (let k=s.seg;k<s.seg+s.n-1;k++){ const a=segs[k].a*3,b=segs[k].b*3; for (let i=0;i<3;i++){ E[k*6+i]=p[a+i]; E[k*6+3+i]=p[b+i]; } } } }
  ray(o,d,max){
    let far=max; for (const s of this.all){ if (dist(o,s.mid)>s.reach+max){ continue; } for (let k=s.seg;k<s.seg+s.n-1;k++){ const q=this.segs[k],m=pair(...o,...mad(o,d,max),...this.at(q.a),...this.at(q.b)),t=share[0]*max; if (m<q.r+(s.kind==='grass'?0.05:0.012)+t*0.012 && t>0.12 && t<far){ far=t; } } }
    return far<max?far:null;
  }
  nearest(q,r,skip=()=>false){
    let best=null,d=r; for (const s of this.all){ if (skip(s) || dist(q,s.mid)>s.reach+r){ continue; } for (let k=s.seg;k<s.seg+s.n-1;k++){ const a=this.at(this.segs[k].a),b=this.at(this.segs[k].b),e=sub(b,a),l=e[0]**2+e[1]**2+e[2]**2,t=Math.max(0,Math.min(1,((q[0]-a[0])*e[0]+(q[1]-a[1])*e[1]+(q[2]-a[2])*e[2])/l)),c=mad(a,e,t),m=dist(c,q)-this.segs[k].r; if (m<d && !(s.kind==='grass'&&k===s.seg&&t<0.3)){ d=m; best={k,t,p:c,d:m,along:norm(e),strand:s,r:this.segs[k].r,mat:s.mat}; } } }
    return best;
  }
}
