import {links,dofs as nd} from './tree.js';
const most=620,g=9.81;
export class System{
  constructor(tree,strands){
    this.tree=tree; this.strands=strands; this.A=new Float64Array(nd*nd); this.b=new Float64Array(nd); this.y=new Float64Array(nd); this.u=new Float64Array(nd); this.row=new Float64Array(nd);
    this.J=new Float64Array(most*nd); this.lo=new Float64Array(most); this.hi=new Float64Array(most); this.want=new Float64Array(most); this.give=new Float64Array(most); this.size=new Float64Array(most); this.push=new Float64Array(most); this.lead=new Int32Array(most); this.mu=new Float64Array(most);
    this.nodes=new Int32Array(most*4); this.coef=new Float64Array(most*12); this.used=new Int8Array(most); this.from=new Int32Array(most); this.cone=new Float64Array(most); this.old=new Map();
  }
  begin(h){
    const {A,b,tree}=this,{V,W,C,axis,from}=tree; this.h=h; this.n=0; A.fill(0); b.fill(0); const JV=this.jv??=new Float64Array(nd*3);
    for (let i=0;i<links.length;i++){
      const o=i*3,m=tree.mass[i],I=m*links[i].gyr**2,line=links[i].line,vx=V[o],vy=V[o+1]-g*h,vz=V[o+2],wx=W[o],wy=W[o+1],wz=W[o+2];
      for (let j=3;j<line.length;j++){ const e=line[j]*3,x=C[o]-from[e],y=C[o+1]-from[e+1],z=C[o+2]-from[e+2]; JV[e]=axis[e+1]*z-axis[e+2]*y; JV[e+1]=axis[e+2]*x-axis[e]*z; JV[e+2]=axis[e]*y-axis[e+1]*x; }
      for (let j=0;j<line.length;j++){
        const d=line[j],e=d*3; if (d<3){ A[d*nd+d]+=m; b[d]+=m*(d===0?vx:d===1?vy:vz); continue; }
        const x=JV[e],y=JV[e+1],z=JV[e+2],ax=axis[e],ay=axis[e+1],az=axis[e+2]; b[d]+=m*(x*vx+y*vy+z*vz)+I*(ax*wx+ay*wy+az*wz); A[d*nd]+=m*x; A[d*nd+1]+=m*y; A[d*nd+2]+=m*z;
        for (let k=3;k<=j;k++){ const q=line[k]*3; A[d*nd+line[k]]+=m*(x*JV[q]+y*JV[q+1]+z*JV[q+2])+I*(ax*axis[q]+ay*axis[q+1]+az*axis[q+2]); }
      }
    }
    this.strands.begin(h);
  }
  task(weight,speed){ const {A,b,row}=this; for (let i=0;i<nd;i++){ const r=row[i]*weight; if (r===0){ continue; } b[i]+=r*speed; for (let j=0;j<=i;j++){ A[i*nd+j]+=r*row[j]; } } row.fill(0); }
  hold(d,weight,speed){ this.A[d*nd+d]+=weight; this.b[d]+=weight*speed; }
  add(want,lo,hi,give=0,lead=-1,mu=0,start=0){ const i=this.n++; this.J.fill(0,i*nd,i*nd+nd); this.want[i]=want; this.lo[i]=lo; this.hi[i]=hi; this.give[i]=give; this.lead[i]=lead; this.mu[i]=mu; this.push[i]=start; this.used[i]=0; return i; }
  full(){ return this.n>most-12; }
  node(i,k,x,y,z){ const c=i*4+this.used[i]++; this.nodes[c]=k; this.coef[c*3]=x; this.coef[c*3+1]=y; this.coef[c*3+2]=z; }
  solve(rounds,heavy){
    const {A,b,J,y,u,n,nodes,coef,used,size,push,lead,mu,lo,hi,want,give,from,cone}=this,{U,w}=this.strands;
    for (let i=0;i<nd;i++){ A[i*nd+i]*=1+heavy; }
    for (let j=0;j<nd;j++){ for (let i=j;i<nd;i++){ let s=A[i*nd+j]; for (let k=0;k<j;k++){ s-=A[i*nd+k]*A[j*nd+k]; } A[i*nd+j]=i===j?Math.sqrt(s):s/A[j*nd+j]; } }
    for (let i=0;i<nd;i++){ let s=b[i]; for (let k=0;k<i;k++){ s-=A[i*nd+k]*y[k]; } y[i]=s/A[i*nd+i]; }
    for (let r=0;r<n;r++){
      const o=r*nd; let first=0; while (first<nd && J[o+first]===0){ first++; } from[r]=first; let s2=0;
      for (let i=first;i<nd;i++){ let s=J[o+i]; const a=i*nd; for (let k=first;k<i;k++){ s-=A[a+k]*J[o+k]; } s/=A[a+i]; J[o+i]=s; s2+=s*s; }
      for (let c=r*4;c<r*4+used[r];c++){ s2+=w[nodes[c]]*(coef[c*3]**2+coef[c*3+1]**2+coef[c*3+2]**2); } size[r]=s2+give[r]; if (push[r]!==0){ this.apply(r,push[r]); }
    }
    for (let it=0,off=1,due=0;it<rounds;it++,due++){ if (it===0||due===20||off<1e-6){ let far=0; for (let r=0;r<n;r++){ if (lead[r]>=0){ const c=mu[r]*push[lead[r]],d=it===0?c:cone[r]+(c-cone[r])*1; far=Math.max(far,(d-cone[r])**2*size[r]); cone[r]=d; } } due=0; if (it && off<1e-6 && far<1e-5){ break; } } off=0;
      for (let r=0;r<n;r++){
        if (size[r]<1e-12){ continue; } const o=r*nd; let v=0; for (let i=from[r];i<nd;i++){ v+=J[o+i]*y[i]; } for (let c=r*4;c<r*4+used[r];c++){ const k=nodes[c]*3; v+=coef[c*3]*U[k]+coef[c*3+1]*U[k+1]+coef[c*3+2]*U[k+2]; }
        const f=cone[r],l=lead[r]>=0?-f:lo[r],t=lead[r]>=0?f:hi[r],p=push[r]; let q=p+(want[r]-v-give[r]*p)/size[r]; q=q<l?l:q>t?t:q; if (q!==p){ off=Math.max(off,(q-p)**2*size[r]); push[r]=q; this.apply(r,q-p); }
      }
    }
    for (let i=nd-1;i>=0;i--){ let s=y[i]; for (let k=i+1;k<nd;k++){ s-=A[k*nd+i]*u[k]; } u[i]=s/A[i*nd+i]; }
    return u;
  }
  apply(r,q){ const {J,y,nodes,coef,used,from}=this,{U,w}=this.strands,o=r*nd; for (let i=from[r];i<nd;i++){ y[i]+=J[o+i]*q; } for (let c=r*4;c<r*4+used[r];c++){ const k=nodes[c]*3,m=w[nodes[c]]*q; U[k]+=coef[c*3]*m; U[k+1]+=coef[c*3+1]*m; U[k+2]+=coef[c*3+2]*m; } }
}
