export const size={thigh:0.46,shin:0.455,ankle:0.095,hipSide:0.1,shoulderSide:0.185,shoulderUp:0.47,upperArm:0.3,foreArm:0.27,palm:0.085};
const deg=Math.PI/180,cone=(dir,angle)=>{ const l=Math.hypot(...dir); return {dir:dir.map(x=>x/l),angle:angle*deg}; };
const arm=s=>[
  {name:'upper',parent:2,at:[s*size.shoulderSide,0.18,0],mass:2.6,com:[0,-0.14,0],gyr:0.1,caps:[[[0,-0.03,0],[0,-0.3,0],0.044]],cones:[cone([0,0.25,1],42),cone([-s,0.1,0.75],48),cone([-s,1,0.2],25)],twist:[-1.7,1.7],rest:0.6},
  {name:'fore',hinge:1,at:[0,-size.upperArm,0],mass:1.5,com:[0,-0.13,0],gyr:0.08,caps:[[[0,0,0],[0,-0.25,0],0.036]],range:[0.06,2.45],rest:0.4},
  {name:'hand',at:[0,-size.foreArm,0],mass:0.6,com:[0,-0.08,0],gyr:0.05,caps:[[[0,-0.045,0],[0,-0.135,0],0.026]],cones:[cone([0,0,1],28),cone([0,0,-1],28),cone([1,0,0],48),cone([-1,0,0],48),cone([0,1,0],118)],twist:[-1.5,1.5],rest:0.5},
];
const leg=s=>[
  {name:'thigh',parent:0,at:[s*size.hipSide,0,0],mass:8,com:[0,-0.2,0],gyr:0.14,caps:[[[0,-0.06,0],[0,-0.44,0],0.066]],cones:[cone([0,0,1],62),cone([-s,0,0.1],62),cone([0,1,0],42),cone([s,0.5,0.5],35)],twist:s>0?[-1.25,0.6]:[-0.6,1.25],rest:1},
  {name:'shin',hinge:-1,at:[0,-size.thigh,0],mass:3.6,com:[0,-0.2,0],gyr:0.13,caps:[[[0,0,0],[0,-0.4,0],0.05]],range:[0.04,2.5],rest:0.6},
  {name:'foot',at:[0,-size.shin,0],mass:1.3,com:[0,-0.05,-0.05],gyr:0.08,caps:[[[-0.022,-0.067,0.045],[-0.018,-0.067,-0.15],0.028],[[0.022,-0.067,0.045],[0.018,-0.067,-0.15],0.028]],cones:[cone([0,0,1],45),cone([0,0,-1],48),cone([1,0,0],58),cone([-1,0,0],58)],twist:[-0.6,0.6],rest:1.2},
];
export const links=[
  {name:'pelvis',parent:-1,at:[0,0,0],mass:12,com:[0,0.03,0.02],gyr:0.12,caps:[[[-0.055,0.035,0.02],[0.055,0.035,0.02],0.1]]},
  {name:'waist',parent:0,at:[0,0.12,0],mass:11,com:[0,0.08,0],gyr:0.12,caps:[[[-0.05,0.07,0.005],[0.05,0.07,0.005],0.105]],cones:[cone([0,0,1],55),cone([0,0,-1],68),cone([1,0,0],64),cone([-1,0,0],64)],twist:[-0.45,0.45],rest:3},
  {name:'chest',parent:1,at:[0,0.17,0],mass:16,com:[0,0.11,0],gyr:0.15,caps:[[[-0.07,0.09,0],[0.07,0.09,0],0.115]],cones:[cone([0,0,1],55),cone([0,0,-1],68),cone([1,0,0],64),cone([-1,0,0],64)],twist:[-0.5,0.5],rest:3},
  {name:'head',parent:2,at:[0,0.25,0],mass:5,com:[0,0.1,-0.02],gyr:0.09,caps:[[[0,0.12,-0.01],[0,0.17,-0.02],0.098],[[-0.012,0.15,-0.075],[0.012,0.15,-0.075],0.064]],cones:[cone([0,0,1],32),cone([0,0,-1],36),cone([1,0,0],52),cone([-1,0,0],52),cone([0,1,0],118)],twist:[-1.3,1.3],rest:1},
  ...arm(-1),...arm(1),...leg(-1),...leg(1),
  {name:'pack',parent:2,weld:true,at:[0,0,0],mass:12,com:[0,0.06,0.25],gyr:0.18,caps:[[[-0.09,-0.1,0.24],[-0.09,0.22,0.24],0.095],[[0.09,-0.1,0.24],[0.09,0.22,0.24],0.095]]},
];
links.forEach((l,i)=>{ l.parent??=i-1; l.free=i===0; l.ball=!l.free && !l.hinge && !l.weld; });
const count=links.length; let nd=0; for (const l of links){ l.dof=nd; l.n=l.free?6:l.ball?3:l.hinge?1:0; nd+=l.n; }
links.forEach((l,i)=>{ l.line=[]; for (let k=i;k>=0;k=links[k].parent){ for (let d=0;d<links[k].n;d++){ l.line.push(links[k].dof+d); } } l.line=Int32Array.from(l.line).sort(); });
export const dofs=nd,part=Object.fromEntries(['pelvis','waist','chest','head','pack'].map(n=>[n,links.findIndex(l=>l.name===n)])),limbs=[[4,5,6],[7,8,9],[10,11,12],[13,14,15]];
export const caps=links.flatMap((l,i)=>l.caps.map(([a,b,r],k)=>({link:i,a,b,r,k})));
const near=(i,j)=>{ const up=k=>links[k].weld?links[k].parent:k; i=up(i); j=up(j); return i===j || links[i].parent===j || links[j].parent===i; };
const trunk=new Set([0,1,2,16]),thick=new Set(['upper','thigh']);
export const selfPairs=caps.flatMap((a,i)=>caps.slice(i+1).map((b,k)=>[i,i+1+k]).filter(([i,j])=>{ const p=caps[i].link,q=caps[j].link; return !near(p,q) && !(trunk.has(p)&&trunk.has(q)) && !(thick.has(links[p].name)&&(q===16||q===1)) && !(thick.has(links[q].name)&&(p===16||p===1)); }));
export const quat={
  mul:(a,b)=>[a[0]*b[0]-a[1]*b[1]-a[2]*b[2]-a[3]*b[3],a[0]*b[1]+a[1]*b[0]+a[2]*b[3]-a[3]*b[2],a[0]*b[2]-a[1]*b[3]+a[2]*b[0]+a[3]*b[1],a[0]*b[3]+a[1]*b[2]-a[2]*b[1]+a[3]*b[0]],
  back:a=>[a[0],-a[1],-a[2],-a[3]],
  exp:(x,y,z)=>{ const l=Math.hypot(x,y,z),k=l<1e-9?0.5:Math.sin(l/2)/l; return [Math.cos(l/2),x*k,y*k,z*k]; },
  log:q=>{ const s=q[0]<0?-1:1,l=Math.hypot(q[1],q[2],q[3]),k=l<1e-9?2*s:2*Math.atan2(l,Math.abs(q[0]))/l*s; return [q[1]*k,q[2]*k,q[3]*k]; },
  unit:q=>{ const l=Math.hypot(...q); return q.map(x=>x/l); },
  turn:(q,v)=>{ const [w,x,y,z]=q,a=2*(y*v[2]-z*v[1]),b=2*(z*v[0]-x*v[2]),c=2*(x*v[1]-y*v[0]); return [v[0]+w*a+y*c-z*b,v[1]+w*b+z*a-x*c,v[2]+w*c+x*b-y*a]; },
};
const matrix=(q,R,k)=>{ const [w,x,y,z]=q; R[k]=1-2*(y*y+z*z); R[k+1]=2*(x*y-w*z); R[k+2]=2*(x*z+w*y); R[k+3]=2*(x*y+w*z); R[k+4]=1-2*(x*x+z*z); R[k+5]=2*(y*z-w*x); R[k+6]=2*(x*z-w*y); R[k+7]=2*(y*z+w*x); R[k+8]=1-2*(x*x+y*y); };
export class Tree{
  constructor(){
    this.pos=[0,1.01,0]; this.rel=links.map(()=>[1,0,0,0]); this.angle=new Float64Array(count);
    this.world=links.map(()=>[1,0,0,0]); this.R=new Float64Array(count*9); this.O=new Float64Array(count*3); this.C=new Float64Array(count*3);
    this.axis=new Float64Array(nd*3); this.from=new Float64Array(nd*3); this.V=new Float64Array(count*3); this.W=new Float64Array(count*3);
    this.ends=new Float64Array(caps.length*6); this.mass=links.map(l=>l.mass); this.place();
  }
  place(){
    const {R,O,C,world}=this;
    for (let i=0;i<count;i++){
      const l=links[i],p=l.parent; if (l.hinge){ const t=this.angle[i]*l.hinge/2; this.rel[i]=[Math.cos(t),Math.sin(t),0,0]; }
      if (p<0){ world[i]=this.rel[i]; O[0]=this.pos[0]; O[1]=this.pos[1]; O[2]=this.pos[2]; } else { world[i]=quat.unit(quat.mul(world[p],this.rel[i])); for (let a=0;a<3;a++){ O[i*3+a]=O[p*3+a]+R[p*9+a*3]*l.at[0]+R[p*9+a*3+1]*l.at[1]+R[p*9+a*3+2]*l.at[2]; } }
      matrix(world[i],R,i*9); const m=l.com; for (let a=0;a<3;a++){ C[i*3+a]=O[i*3+a]+R[i*9+a*3]*m[0]+R[i*9+a*3+1]*m[1]+R[i*9+a*3+2]*m[2]; }
      if (l.hinge){ for (let a=0;a<3;a++){ this.axis[l.dof*3+a]=R[i*9+a*3]*l.hinge; this.from[l.dof*3+a]=O[i*3+a]; } }
      else { const s=l.free?l.dof+3:l.dof; if (l.free||l.ball){ for (let d=0;d<3;d++){ for (let a=0;a<3;a++){ this.axis[(s+d)*3+a]=a===d?1:0; this.from[(s+d)*3+a]=O[i*3+a]; } } } }
    }
    caps.forEach((c,k)=>{ const i=c.link*9,o=c.link*3; for (let a=0;a<3;a++){ for (const [q,e] of [[c.a,0],[c.b,3]]){ this.ends[k*6+e+a]=O[o+a]+R[i+a*3]*q[0]+R[i+a*3+1]*q[1]+R[i+a*3+2]*q[2]; } } });
  }
  at(i,q){ const {R,O}=this,k=i*9,o=i*3; return [0,1,2].map(a=>O[o+a]+R[k+a*3]*q[0]+R[k+a*3+1]*q[1]+R[k+a*3+2]*q[2]); }
  dir(i,q){ const R=this.R,k=i*9; return [0,1,2].map(a=>R[k+a*3]*q[0]+R[k+a*3+1]*q[1]+R[k+a*3+2]*q[2]); }
  inner(i,v){ const R=this.R,k=i*9; return [0,1,2].map(a=>R[k+a]*v[0]+R[k+a+3]*v[1]+R[k+a+6]*v[2]); }
  joint(i){ return [this.O[i*3],this.O[i*3+1],this.O[i*3+2]]; }
  speed(i,p){ const {V,W,C}=this,o=i*3,x=p[0]-C[o],y=p[1]-C[o+1],z=p[2]-C[o+2]; return [V[o]+W[o+1]*z-W[o+2]*y,V[o+1]+W[o+2]*x-W[o]*z,V[o+2]+W[o]*y-W[o+1]*x]; }
  spin(i){ return [this.W[i*3],this.W[i*3+1],this.W[i*3+2]]; }
  linear(row,s,i,px,py,pz,nx,ny,nz,k){
    const {axis,from}=this,line=links[i].line; row[s]+=k*nx; row[s+1]+=k*ny; row[s+2]+=k*nz;
    for (let j=3;j<line.length;j++){ const d=line[j],e=d*3,x=px-from[e],y=py-from[e+1],z=pz-from[e+2]; row[s+d]+=k*(axis[e]*(y*nz-z*ny)+axis[e+1]*(z*nx-x*nz)+axis[e+2]*(x*ny-y*nx)); }
  }
  angular(row,s,i,nx,ny,nz,k){ const {axis}=this,line=links[i].line; for (let j=3;j<line.length;j++){ const d=line[j],e=d*3; row[s+d]+=k*(axis[e]*nx+axis[e+1]*ny+axis[e+2]*nz); } }
  move(u,h){
    for (let a=0;a<3;a++){ this.pos[a]+=u[a]*h; }
    const old=this.world.slice();
    for (let i=0;i<count;i++){
      const l=links[i]; if (l.hinge){ this.angle[i]+=u[l.dof]*h; continue; } if (l.weld){ continue; }
      const s=l.free?3:l.dof,w=[u[s]*h,u[s+1]*h,u[s+2]*h],v=l.free?w:quat.turn(quat.back(old[l.parent]),w); this.rel[i]=quat.unit(quat.mul(quat.exp(...v),this.rel[i]));
    }
    this.place();
  }
  carry(u){
    const {V,W,C,axis,from}=this; V.fill(0); W.fill(0);
    for (let i=0;i<count;i++){ const o=i*3; for (let a=0;a<3;a++){ V[o+a]=u[a]; } const line=links[i].line; for (let j=3;j<line.length;j++){ const d=line[j],e=d*3,k=u[d],ax=axis[e]*k,ay=axis[e+1]*k,az=axis[e+2]*k,x=C[o]-from[e],y=C[o+1]-from[e+1],z=C[o+2]-from[e+2]; W[o]+=ax; W[o+1]+=ay; W[o+2]+=az; V[o]+=ay*z-az*y; V[o+1]+=az*x-ax*z; V[o+2]+=ax*y-ay*x; } }
  }
  kinetic(){ let e=0; for (let i=0;i<count;i++){ const o=i*3,m=this.mass[i],{V,W}=this; e+=0.5*m*(V[o]**2+V[o+1]**2+V[o+2]**2+links[i].gyr**2*(W[o]**2+W[o+1]**2+W[o+2]**2)); } return e; }
  centre(){ let m=0; const c=[0,0,0],v=[0,0,0]; for (let i=0;i<count;i++){ const k=this.mass[i]; m+=k; for (let a=0;a<3;a++){ c[a]+=k*this.C[i*3+a]; v[a]+=k*this.V[i*3+a]; } } return {c:c.map(x=>x/m),v:v.map(x=>x/m),m}; }
  save(){ return {pos:this.pos.slice(),rel:this.rel.map(q=>q.slice()),angle:Array.from(this.angle)}; }
  load(s){ this.pos=s.pos.slice(); this.rel=s.rel.map(q=>q.slice()); this.angle.set(s.angle); this.place(); }
}
