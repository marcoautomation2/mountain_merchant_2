import {makeSky} from './sky.js';
import {Record,read,show} from './record.js';
import {Merchant,tune,names} from './merchant.js';
import {View} from './view.js';
import {sub,mad,norm,len,dist,flat,forward} from './vec.js';
const $=id=>document.getElementById(id),canvas=$('scene'),view=new View(canvas),maps={sky:{name:'Sky platform',make:makeSky}};
let world,b,record;
let playing=false,slow=1,fade=0,returned=false,note='',noteTill=0,locked=false;
const say=t=>{ note=t; noteTill=b.t+4; };
const codes={KeyA:2,KeyD:3},buttons={0:0,2:1},pads=['padq','pade','pada','padd'].map($);
let refused=!canvas.requestPointerLock;
const capture=()=>{ canvas.requestPointerLock?.()?.catch?.(()=>{ refused=true; }); };
const play=()=>{ if (b.rump && b.t<1){ say('Tap A and D together to stand up'); } playing=true; document.body.classList.add('playing'); canvas.focus(); capture(); };
const pause=()=>{ playing=false; record.act('cancel'); document.body.classList.remove('playing'); if (document.pointerLockElement){ document.exitPointerLock(); } };
const keep=r=>{ b.restAt=r; b.safe={p:r.p,yaw:r.yaw,seat:true}; };
const wakeAt=r=>{ keep(r); b.view.yaw=r.look??r.yaw; };
const back=()=>{ const r=b.restAt; b.place(r.p,r.yaw,true); wakeAt(r); record.restart(); };
const go=p=>{ const r=b.restAt; b.place(p.p,p.yaw,p.seat); keep(r); b.view.pitch=-0.35; record.restart(); play(); if (p.seat){ say('Tap A and D together to stand up'); } };
const enter=id=>{
  world=maps[id].make(); view.enter(world); const r=world.rests[world.first]; b=new Merchant(world.soup,world.strands,r.p,r.yaw,true); wakeAt(r); record=new Record(b,id);
  $('places').innerHTML=world.places.map((p,i)=>`<button id="place${i}">${p.name}</button>`).join(''); world.places.forEach((p,i)=>$('place'+i).onclick=()=>go(p));
  note=''; noteTill=0; size(); hud();
};
$('play').onclick=play;
const copy=async()=>{
  const t=$('state'); t.value=await record.text(); try{ await navigator.clipboard.writeText(t.value); say('State copied'); $('stated').textContent='Copied. Paste it in the chat.'; } catch{ pause(); $('stated').textContent='Press Ctrl and C to copy this text.'; t.focus(); t.select(); t.scrollIntoView({block:'center'}); }
};
const recall=async()=>{ let s; try{ s=await read($('state').value); } catch{ $('stated').textContent='This text is not a state.'; return; } if (record.map!==s.map){ enter(s.map); } fade=0; show(b,s.end); record.restart(); play(); };
$('copy').onclick=copy; $('recall').onclick=recall;
document.addEventListener('pointerlockchange',()=>{ const now=!!document.pointerLockElement; if (locked && !now && playing){ pause(); } locked=now; });
let told=0;
const turn=(dx,dy,k)=>{ if (Math.abs(dx)>2 && b.atLimit(-dx) && told<3 && b.t>noteTill+6){ told++; say('Move a foot to turn further'); } b.view.yaw-=Math.max(-0.5,Math.min(0.5,dx*k)); b.view.pitch=Math.max(-1.5,Math.min(1.4,b.view.pitch-dy*k)); };
let finger=null;
canvas.addEventListener('mousemove',e=>{ if (playing){ turn(e.movementX,e.movementY,0.0021); } });
canvas.addEventListener('mousedown',e=>{ e.preventDefault(); if (!playing){ return; } if (!locked && !refused){ capture(); return; } if (e.button in buttons){ record.act('press',buttons[e.button]); } });
addEventListener('mouseup',e=>{ if (e.button in buttons){ record.act('release',buttons[e.button]); } });
addEventListener('contextmenu',e=>{ if (playing){ e.preventDefault(); } });
canvas.addEventListener('touchstart',e=>{ finger=e.changedTouches[0]; e.preventDefault(); },{passive:false});
canvas.addEventListener('touchmove',e=>{ const t=[...e.changedTouches].find(t=>t.identifier===finger?.identifier); if (t){ turn(t.clientX-finger.clientX,t.clientY-finger.clientY,0.005); finger=t; } e.preventDefault(); },{passive:false});
pads.forEach((p,i)=>{ p.addEventListener('pointerdown',e=>{ if (playing){ record.act('press',i); p.setPointerCapture(e.pointerId); } }); for (const n of ['pointerup','pointercancel']){ p.addEventListener(n,()=>record.act('release',i)); } });
addEventListener('keydown',e=>{
  if (e.ctrlKey || e.metaKey || e.altKey){ return; }
  if (!playing){ if (e.code==='Enter' && e.target===document.body){ play(); } return; }
  if (e.code in codes){ e.preventDefault(); if (!e.repeat){ record.act('press',codes[e.code]); } return; }
  if (e.repeat){ return; }
  if (e.code==='KeyC'){ view.third=!view.third; }
  if (e.code==='KeyV'){ view.side=view.side===1?-1:view.side===-1?0:1; document.body.classList.toggle('aside',!!view.side); }
  if (e.code==='KeyF'){ view.physics=!view.physics; }
  if (e.code==='KeyR'){ back(); }
  if (e.code==='KeyP'){ copy(); }
  if (e.code==='KeyM'){ $('map').hidden=!$('map').hidden; }
  if (e.code==='KeyT'){ slow=slow===1?0.25:1; say(slow===1?'Normal speed':'Quarter speed'); }
  if (e.code==='Escape' && !locked){ pause(); }
});
addEventListener('keyup',e=>{ if (e.code in codes){ record.act('release',codes[e.code]); } });
addEventListener('blur',()=>record?.act('cancel'));
for (const [id,key] of [['forgive','forgiveness'],['sweep','sweep'],['kg','pack']]){ const i=$(id),o=$(id+'out'),f=()=>{ tune[key]=+i.value; o.textContent=(+i.value).toFixed(1); }; i.value=tune[key]; i.oninput=f; f(); }
const held=[false,false]; let audio=null;
const thud=(pitch,loud)=>{ audio??=new AudioContext(); const t=audio.currentTime,o=audio.createOscillator(),g=audio.createGain(); o.frequency.setValueAtTime(pitch,t); o.frequency.exponentialRampToValueAtTime(pitch*0.4,t+0.09); g.gain.setValueAtTime(loud,t); g.gain.exponentialRampToValueAtTime(0.001,t+0.12); o.connect(g).connect(audio.destination); o.start(t); o.stop(t+0.13); };
const rested=()=>{ if (!b.sat || len(b.v)>0.3){ return; } const r=world.rests.find(r=>dist(mad(r.p,forward(r.yaw),-0.4),[b.pelvis[0],r.p[1],b.pelvis[2]])<0.55 && Math.abs(b.pelvis[1]-r.p[1]-0.57)<0.22); if (r && r!==b.restAt){ keep(r); say('Resting place saved'); } };
const map=()=>{
  const c=$('map'),x=c.getContext('2d'),g=world.chart,k=c.width/g.box[2],at=p=>[(p[0]-g.box[0])*k,(p[2]-g.box[1])*k],line=(pts,w,s)=>{ x.beginPath(); pts.forEach((p,i)=>x[i?'lineTo':'moveTo'](...at(p))); x.lineWidth=w; x.strokeStyle=s; x.stroke(); };
  x.fillStyle='#e6d6b0'; x.fillRect(0,0,c.width,c.height); x.lineJoin=x.lineCap='round'; if (g.land){ x.beginPath(); x.arc(...at([0,0,0]),g.land*k,0,7); x.fillStyle='#b9b380'; x.fill(); } for (const r of g.rivers){ line(r.pts,r.half*2*k,'#7fa3ad'); } for (const r of g.roads){ line(r.pts,5,'#7a5330'); }
  if (g.hard){ x.setLineDash([7,7]); line(g.hard,4,'#a5321f'); x.setLineDash([]); } x.font='22px "IM Fell English",Georgia,serif'; x.textAlign='center';
  for (const r of world.rests){ const [a,d]=at(r.p); x.fillStyle=r===b.restAt?'#c8321e':'#5b4a35'; x.fillRect(a-4,d-4,8,8); } for (const t of g.towns){ const [a,d]=at(t.p); x.beginPath(); x.arc(a,d,11,0,7); x.fillStyle='#3a2716'; x.fill(); x.fillText(t.name,Math.max(66,Math.min(a,c.width-66)),d-19); }
  const [a,d]=at(b.c),f=forward(b.view.yaw); x.beginPath(); x.moveTo(a+f[0]*17,d+f[2]*17); x.lineTo(a-f[2]*8-f[0]*7,d+f[0]*8-f[2]*7); x.lineTo(a+f[2]*8-f[0]*7,d-f[0]*8-f[2]*7); x.closePath(); x.fillStyle='#1557b0'; x.fill();
};
const words=['left arm','right arm','left foot','right foot'];
const hud=()=>{
  if (!$('map').hidden){ map(); } b.limbs.slice(0,2).forEach((l,i)=>{ const w=l.grip?'holding':words[i],e=pads[i].children[1]; if (e.textContent!==w){ e.textContent=w; } });
  
  b.limbs.forEach((l,i)=>{ const s=l.press!==null?'aim':l.state==='swing'||l.cmd?'swing':l.state; if (pads[i].dataset.s!==s){ pads[i].dataset.s=s; } pads[i].style.setProperty('--load',Math.min(1,l.load/900).toFixed(2)); });
  $('note').textContent=b.t<noteTill?note:'';
};
const hurt=()=>{
  if (!fade && (b.worst>6 || b.c[1]<world.low)){ say('Hard fall'); fade=1; returned=false; b.falls++; }
  b.worst=0;
};
let last=0,left=0; const dt=1/120;
const size=()=>view.resize(innerWidth,innerHeight); addEventListener('resize',size);
const loop=now=>{
  requestAnimationFrame(loop); const passed=Math.min(0.05,(now-last)/1000||0); last=now;
  if (playing){ left+=passed*slow; while (left>=dt){ record.step(dt); left-=dt; } for (const e of b.events){ if (e.kind==='grab'){ thud(240,0.09); } } b.limbs.slice(0,2).forEach((l,i)=>{ const h=!!l.grip; if (held[i] && !h){ thud(130,0.05); } held[i]=h; }); rested(); b.events.length=0; hurt(); hud(); }
  if (fade){ fade+=passed*2.2; if (fade>2 && !returned){ back(); returned=true; } if (fade>3){ fade=0; } }
  $('veil').style.opacity=fade?Math.max(0,1-Math.abs(fade-2)):0; view.frame(b,passed);
};
document.body.classList.add('aside'); enter('sky'); $('loading').remove(); $('menu').hidden=false; requestAnimationFrame(loop);
window.game={get b(){ return b; },get world(){ return world; },get record(){ return record; },view,enter,go,play,tune,keep,back};
