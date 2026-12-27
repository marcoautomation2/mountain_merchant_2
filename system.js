import {links,dofs as nd} from './tree.js';
const most=620,g=9.81,kin=new Int8Array(nd*nd),above=[],under=[];
for (const l of links){ for (let d=l.dof;d<l.dof+l.n;d++){ above[d]=l.line.filter(k=>k<d); under[d]=Int32Array.from({length:d},(_,k)=>k); kin[d*nd+d]=1; for (const k of above[d]){ kin[d*nd+k]=1; } } }
export class System{
  constructor(tree,strands){
    this.tree=tree; this.strands=strands; this.A=new Float64Array(nd*nd); this.b=new Float64Array(nd); this.y=new Float64Array(nd); this.u=new Float64Array(nd); this.row=new Float64Array(nd); this.jv=new Float64Array(nd*3); this.some=new Int32Array(nd);
    this.J=new Float64Array(most*nd); this.lo=new Float64Array(most); this.hi=new Float64Array(most); this.want=new Float64Array(most); this.give=new Float64Array(most); this.size=new Float64Array(most); this.push=new Float64Array(most); this.lead=new Int32Array(most); this.mu=new Float64Array(most);
    this.nodes=new Int32Array(most*4); this.coef=new Float64Array(most*12); this.used=new Int8Array(most); this.pure=new Int8Array(most); this.cols=new Int32Array(most*nd); this.cone=new Float64Array(most*12); this.K=new Float64Array(most*nd); this.N=new Float64Array(most*most/2+most); this.gain=new Float64Array(most); this.slip=new Float64Array(most); this.wide=new Int32Array(most); this.order=new Int32Array(most); this.next=new Int32Array(most); this.key=new Int32Array(most);
    this.free=new Int32Array(most); this.first=new Int32Array(most); this.start=new Int32Array(most); this.x=new Float64Array(most); this.r=new Float64Array(most); this.M=new Float64Array(most*most/2+most);
  }
  begin(h){
    const {A,b,tree,jv:JV}=this,{V,W,C,axis,from}=tree; this.h=h; this.n=0; this.across=false; A.fill(0); b.fill(0);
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
  task(weight,speed){
    const {A,b,row,some}=this; let n=0; for (let i=0;i<nd;i++){ if (row[i]!==0){ some[n++]=i; } } if (!n){ return; } const last=some[n-1]*nd;
    for (let i=0;i<n;i++){ const d=some[i],r=row[d]*weight; if (!kin[last+d]){ this.across=true; } b[d]+=r*speed; for (let j=0;j<=i;j++){ A[d*nd+some[j]]+=r*row[some[j]]; } } for (let i=0;i<n;i++){ row[some[i]]=0; }
  }
  hold(d,weight,speed){ this.A[d*nd+d]+=weight; this.b[d]+=weight*speed; }
  light(want,lo,hi,give=0,start=0){ const i=this.n++; this.want[i]=want; this.lo[i]=lo; this.hi[i]=hi; this.give[i]=give; this.lead[i]=-1; this.push[i]=start; this.used[i]=0; this.pure[i]=1; return i; }
  add(want,lo,hi,give=0,lead=-1,mu=0,start=0){ const i=this.light(want,lo,hi,give,start); this.J.fill(0,i*nd,i*nd+nd); this.lead[i]=lead; this.mu[i]=mu; this.pure[i]=0; return i; }
  full(){ return this.n>most-12; }
  node(i,k,x,y,z){ const c=i*4+this.used[i]++; this.nodes[c]=k; this.coef[c*3]=x; this.coef[c*3+1]=y; this.coef[c*3+2]=z; }
  lower(v,o){ const {A,up}=this; for (let i=nd-1;i>=0;i--){ let s=v[o+i]; if (s===0){ continue; } const a=i*nd,U=up[i]; s/=A[a+i]; v[o+i]=s; for (let k=0;k<U.length;k++){ v[o+U[k]]-=A[a+U[k]]*s; } } }
  factor(heavy){
    const {A}=this,up=this.up=this.across?under:above; for (let i=0;i<nd;i++){ A[i*nd+i]*=1+heavy; }
    for (let i=nd-1;i>=0;i--){ const a=i*nd,U=up[i],d=A[a+i]=Math.sqrt(A[a+i]); for (let k=0;k<U.length;k++){ A[a+U[k]]/=d; } for (let k=0;k<U.length;k++){ const c=A[a+U[k]],o=U[k]*nd; if (c!==0){ for (let m=0;m<=k;m++){ A[o+U[m]]-=c*A[a+U[m]]; } } } }
  }
  solve(rounds,heavy){
    const {A,b,J,y,u,n,nodes,coef,used,size,push,give,pure,cols,wide,order,key,strands}=this,{w}=strands,head=this.head??=new Int32Array(w.length),next=this.next,tied=this.tied??=new Int8Array(w.length);
    this.factor(heavy); y.set(b); this.lower(y,0); this.rounds=0; for (const s of strands.live){ head.fill(-1,s.first,s.first+s.n); tied.fill(0,s.first,s.first+s.n); }
    for (let r=n-1;r>=0;r--){
      const o=r*nd,c0=r*4,c1=c0+used[r]; let s=give[r]; wide[r]=0; if (pure[r]){ const k=key[r]=nodes[c0]; next[r]=head[k]; head[k]=r; } else { this.lower(J,o); for (let i=0;i<nd;i++){ const q=J[o+i]; if (q!==0){ cols[o+wide[r]++]=i; s+=q*q; } } for (let c=c0;c<c1;c++){ tied[nodes[c]]=1; } }
      for (let c=c0;c<c1;c++){ const q=c*3; s+=w[nodes[c]]*(coef[q]*coef[q]+coef[q+1]*coef[q+1]+coef[q+2]*coef[q+2]); } size[r]=s; if (push[r]!==0){ this.apply(r,push[r]); }
    }
    let end=0; for (const s of strands.live){ let own=true,m=end; for (let k=s.first;k<s.first+s.n;k++){ if (tied[k]){ own=false; } for (let r=head[k];r>=0;r=next[r]){ order[m++]=r; } } if (own){ this.settle(end,m,m,rounds); } else { end=m; } }
    const cords=end; for (let r=0;r<n;r++){ if (!pure[r]){ order[end++]=r; } } this.settle(0,cords,end,rounds);
    for (let i=0;i<nd;i++){ let s=y[i]; const a=i*nd,U=this.up[i]; for (let k=0;k<U.length;k++){ s-=A[a+U[k]]*u[U[k]]; } u[i]=s/A[a+i]; }
    return u;
  }
  settle(from,cords,to,rounds){ let it=0,best=1e9,fails=0; while (it<rounds){ it++; const off=this.sweep(from,to); if (off<1e-6){ break; } if (it<24){ if (off>best*0.3){ fails++; } best=Math.min(best,off); this.newton(from,cords,to,fails>1); } } this.rounds=Math.max(this.rounds,it); }
  sweep(from,to){
    const {order,J,y,push,size,cols,wide,used,nodes,coef,lead,mu,lo,hi,want,give}=this,{U,w}=this.strands; let off=0;
    for (let m=from;m<to;m++){
      const r=order[m],z=size[r]; if (z<1e-12){ continue; } const o=r*nd,e=o+wide[r],c0=r*4,c1=c0+used[r],p=push[r]; let v=want[r]-give[r]*p; for (let i=o;i<e;i++){ const d=cols[i]; v-=J[o+d]*y[d]; } for (let c=c0;c<c1;c++){ const k=nodes[c]*3,q=c*3; v-=coef[q]*U[k]+coef[q+1]*U[k+1]+coef[q+2]*U[k+2]; }
      const t=lead[r]>=0,f=t?mu[r]*push[lead[r]]:0,l=t?-f:lo[r],h=t?f:hi[r]; let q=p+v/z; q=q<l?l:q>h?h:q; if (q===p){ continue; }
      const s=q-p; off=Math.max(off,s*s*z); push[r]=q; for (let i=o;i<e;i++){ const d=cols[i]; y[d]+=J[o+d]*s; } for (let c=c0;c<c1;c++){ const k=nodes[c]*3,j=c*3,g=w[nodes[c]]*s; U[k]+=coef[j]*g; U[k+1]+=coef[j+1]*g; U[k+2]+=coef[j+2]*g; }
    }
    return off;
  }
  apply(r,q){ const {J,y,cols,wide,nodes,coef,used}=this,{U,w}=this.strands,o=r*nd; for (let i=o;i<o+wide[r];i++){ const d=cols[i]; y[d]+=J[o+d]*q; } for (let c=r*4;c<r*4+used[r];c++){ const k=nodes[c]*3,m=w[nodes[c]]*q; U[k]+=coef[c*3]*m; U[k+1]+=coef[c*3+1]*m; U[k+2]+=coef[c*3+2]*m; } }
  need(r){ const {J,y,cols,wide,nodes,coef,used,push,want,give}=this,{U}=this.strands,o=r*nd; let v=want[r]-give[r]*push[r]; for (let i=o;i<o+wide[r];i++){ const d=cols[i]; v-=J[o+d]*y[d]; } for (let c=r*4;c<r*4+used[r];c++){ const k=nodes[c]*3; v-=coef[c*3]*U[k]+coef[c*3+1]*U[k+1]+coef[c*3+2]*U[k+2]; } return v; }
  tie(a,b,all){ const {nodes,coef,used}=this,K=all&&!this.pure[b]?this.cone:coef,{w}=this.strands; let s=0; for (let c=a*4;c<a*4+used[a];c++){ for (let d=b*4;d<b*4+used[b];d++){ if (nodes[c]===nodes[d]){ s+=w[nodes[c]]*(coef[c*3]*K[d*3]+coef[c*3+1]*K[d*3+1]+coef[c*3+2]*K[d*3+2]); } } } return s; }
  newton(from,cords,to,care){
    const {J,K,cols,wide,order,key,free,slip,first,start,x,M,N,push,lead,mu,lo,hi,size,nodes,used,coef,cone,gain}=this,{U,w}=this.strands; let m=0,cut=0,at=0,near=0;
    for (let i=from;i<to;i++){ const r=order[i],p=push[r],t=lead[r]>=0; if (i===cords){ cut=m; } if (size[r]<1e-12){ continue; } slip[r]=0; if (!t){ if (p>lo[r]&&p<hi[r]){ free[m++]=r; } continue; } const c=mu[r]*push[lead[r]]; if (p<c&&p>-c){ free[m++]=r; } else if (c>0){ slip[r]=p>0?mu[r]:-mu[r]; } } if (cords===to){ cut=m; } if (!m){ return; } if (care){ for (let i=cords;i<to;i++){ gain[order[i]]=0; } }
    for (let i=cut;i<m;i++){ const r=free[i],o=r*nd; for (let k=0;k<nd;k++){ K[o+k]=J[o+k]; } for (let c=r*12;c<(r*4+used[r])*3;c++){ cone[c]=coef[c]; } }
    for (let i=cords;i<to;i++){ const r=order[i]; if (!slip[r]){ continue; } const l=lead[r],s=slip[r],o=r*nd,q=l*nd; for (let k=o;k<o+wide[r];k++){ K[q+cols[k]]+=J[o+cols[k]]*s; } for (let c=0;c<used[r]*3;c++){ cone[l*12+c]+=coef[r*12+c]*s; } }
    for (let i=0;i<m;i++){
      const r=free[i],o=r*nd; let f=cut; if (i<cut){ while (key[free[near]]<key[r]-1){ near++; } f=near; } else if (used[r]){ let low=1e9; for (let c=r*4;c<r*4+used[r];c++){ low=Math.min(low,nodes[c]-1); } f=0; while (f<cut && key[free[f]]<low){ f++; } }
      first[i]=f; start[i]=at-f; const a=at-f; at+=i-f+1; let v=this.need(r);
      for (let j=f;j<=i;j++){
        const q=free[j],b=start[j]; let s=0,t=0; if (used[r]&&used[q]){ s=this.tie(r,q,i>=cut&&j>=cut); t=i<cut?s:this.tie(q,r,true); } if (j>=cut){ const e=q*nd; for (let k=o;k<o+wide[r];k++){ s+=J[o+cols[k]]*K[e+cols[k]]; } for (let k=e;k<e+wide[q];k++){ t+=J[e+cols[k]]*K[o+cols[k]]; } }
        for (let k=Math.max(f,first[j]);k<j;k++){ s-=M[a+k]*N[b+k]; t-=M[b+k]*N[a+k]; }
        if (i===j){ s+=this.give[r]+size[r]*1e-4; M[a+i]=Math.abs(s)<size[r]*1e-9?size[r]*1e9:s; } else { M[a+j]=s/M[b+j]; N[a+j]=t; v-=M[a+j]*x[j]; }
      }
      x[i]=v;
    }
    for (let i=m-1;i>=0;i--){ const a=start[i],s=x[i]/=M[a+i]; for (let k=first[i];k<i;k++){ x[k]-=N[a+k]*s; } }
    if (care){ let k=1; for (let i=0;i<m;i++){ gain[free[i]]=x[i]; } for (let i=0;i<m;i++){ const r=free[i],p=push[r],d=x[i]; if (lead[r]<0){ if (p+d>hi[r]){ k=Math.min(k,(hi[r]-p)/d); } else if (p+d<lo[r]){ k=Math.min(k,(lo[r]-p)/d); } } else { const c=mu[r]*push[lead[r]],e=mu[r]*gain[lead[r]]; if (p+d>c+e){ k=Math.min(k,(c-p)/(d-e)); } else if (p+d<-c-e){ k=Math.min(k,(c+p)/(-d-e)); } } } for (let i=0;i<m;i++){ x[i]*=k; } }
    for (let i=0;i<m;i++){ const r=free[i],p=push[r],q=p+x[i]; if (lead[r]<0){ const e=(q<lo[r]?lo[r]:q>hi[r]?hi[r]:q)-p; push[r]=p+e; this.apply(r,e); } else { push[r]=q; this.apply(r,x[i]); } }
    for (let i=cords;i<to;i++){ const r=order[i]; if (lead[r]>=0){ const c=mu[r]*push[lead[r]],p=push[r],q=slip[r]>0?c:slip[r]<0?-c:p>c?c:p<-c?-c:p; if (q!==p){ push[r]=q; this.apply(r,q-p); } } }
  }
}
