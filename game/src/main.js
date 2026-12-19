// ASH TERRACE — main loop: flight model (stall/buffet, crosswind gusts,
// fuel bingo, per-part damage), 12 sortie objectives, rival courier,
// cockpit/chase cameras, hangar economy, flight-recorder debrief.
import { AIRFRAMES, SORTIES, REFITS, ACHIEVEMENTS, RANKS, PARTS } from './config.js';
import { Camera, drawSky, drawTerrain, drawRunway, drawRing, drawPlotMarker,
         drawThermal, drawVillage, terrainHeight, clamp, lerp, rng, RUNWAY } from './world.js';
import { drawPlaneChase, drawCockpit } from './aircraft.js';
import { drawHUD, drawDivertModal, drawHelp, drawHangar, drawDebrief } from './hud.js';
import { AudioEngine } from './audio.js';

const canvas=document.getElementById('game'), ctx=canvas.getContext('2d');
const status=document.getElementById('status');
let W=1280,H=480;
function resize(){ const dpr=Math.min(2,window.devicePixelRatio||1);
  W=window.innerWidth; H=window.innerHeight;
  canvas.width=W*dpr; canvas.height=H*dpr; ctx.setTransform(dpr,0,0,dpr,0,0); }
window.addEventListener('resize',resize); resize();
window.addEventListener('error',e=>{ status.textContent='ERR:'+e.message; });

const params=new URLSearchParams(location.search);
const shot=params.get('shot');
const audio=new AudioEngine();

function loadSave(){
  try{ const s=JSON.parse(localStorage.getItem('ash-terrace-save')||'null');
    if(s&&s.credits!==undefined) return s; }catch(e){}
  return { credits:260, xp:0, done:[], refits:[], ach:[], flown:[], drops:0, rings:0 };
}
let save=loadSave();
function persist(){ try{ localStorage.setItem('ash-terrace-save',JSON.stringify(save)); }catch(e){} }
function unlock(id){ if(!save.ach.includes(id)){ save.ach.push(id); banner('ACHIEVEMENT — '+
  ACHIEVEMENTS.find(a=>a.id===id).name.toUpperCase()); audio.fanfare(); persist(); } }

let screen='hangar';               // hangar | fly | debrief
let sel={ frame:0, sortie:0 };
let sortie=SORTIES[0], frame=AIRFRAMES[0];
let targets=[], active=0, particles=[], trace=[];
let modal=false, modalShown=false, paused=false, help=false, camMode='cockpit';
let hangarHit=null, modalHit=null, result=null, elapsed=0, dropsFired=0, dropsHit=0;
let keys={}, mouse={x:0,y:0,down:false};
let st=null;

function makeTargets(s){
  const r=rng(9000+s.n*131), list=[];
  for(let i=0;i<s.targets;i++){
    const z=-430-i*330-r()*90, x=(r()-0.5)*560+(i%2?120:-90);
    let type='ring';
    if(s.kind==='drop') type='drop';
    else if(s.kind==='pickup') type='pickup';
    else if(s.kind==='thermal') type='thermal';
    else if(s.kind==='mixed') type=i===s.targets-1?'land':(i%2?'drop':'ring');
    const gy=terrainHeight(x,z);
    const alt=type==='pickup'?gy+26:type==='drop'?gy+8:type==='thermal'?gy+40:300+r()*130+(s.kind==='race'?40:0);
    list.push({ type,x,z,alt,done:false,thermalGain:0,
      label:type==='drop'?'SEED PLOT':type==='pickup'?'CLINIC POD':type==='thermal'?'THERMAL':'GATE '+(i+1) });
  }
  if(s.kind==='mixed') list[list.length-1]={ type:'land',x:RUNWAY.x,z:(RUNWAY.z0+RUNWAY.z1)/2,
    alt:RUNWAY.alt,done:false,label:'RUNWAY' };
  return list;
}
function startSortie(idx){
  sortie=SORTIES[idx]; frame=AIRFRAMES[sel.frame];
  targets=makeTargets(sortie); active=0; particles=[]; trace=[];
  modal=false; modalShown=false; paused=false; elapsed=0; dropsFired=0; dropsHit=0;
  camMode='cockpit';
  if(!save.flown.includes(frame.id)){ save.flown.push(frame.id); persist(); }
  if(save.flown.length>=2) unlock('ach-11');
  const fuelCap=frame.fuel*(save.refits.includes('refit-3')?1.3:1);
  st={ x:0,z:120,alt:345,hdg:0,hdgDeg:0,pitch:0,bank:0,speed:frame.cruise*0.86,
    throttle:0.72,vsi:0,rpm:1900,fuel:100*sortie.fuel,engine:100,wind:sortie.wind,
    stall:false,terrainWarn:false,gear:false,flaps:false,
    objectiveText:'',targetsTotal:targets.length,targetsDone:0,
    banner:'',bannerT:0,parts:PARTS.map(name=>({name,hp:100})),
    targetPos:targets[0],rival:{x:-160,z:60,prog:0},fuelCap,maxAlt:345,landed:false };
  updateObjective();
  banner(`SORTIE ${sortie.n} — ${sortie.name.toUpperCase()}`);
  screen='fly'; status.textContent='Flying '+sortie.name;
}
function banner(txt){ if(st){ st.banner=txt; st.bannerT=3.2; } }
function updateObjective(){
  const t=targets[active];
  st.targetsDone=targets.filter(x=>x.done).length;
  st.targetPos=t||null;
  st.objectiveText=!t?'Return and land on the strip':
    t.type==='ring'?`Thread gate ${active+1} of ${targets.length}`:
    t.type==='drop'?`Seed plot ${active+1} of ${targets.length} — SPACE to drop`:
    t.type==='pickup'?`Low pass: snatch pod ${active+1} of ${targets.length}`:
    t.type==='thermal'?`Ride thermal ${active+1} — gain 60 m inside`:
    'Land on the lantern strip — gentle sink, gear down (G)';
}
function completeTarget(msg){
  const t=targets[active]; if(!t) return;
  t.done=true; active++; audio.chime(); banner(msg);
  if(t.type==='ring'){ save.rings++; if(save.rings>=25) unlock('ach-3'); }
  persist(); updateObjective();
  if(active>=targets.length && t.type!=='land') banner('ALL OBJECTIVES DONE — LAND ON THE STRIP');
}
function damage(part,amt){
  const p=st.parts.find(x=>x.name===part); if(!p) return;
  const armour=frame.armour*(save.refits.includes('refit-17')?0.5:1);
  p.hp=clamp(p.hp-amt/armour,0,100);
  if(part==='engine') st.engine=st.parts[0].hp;
}
function dropSeed(){
  if(screen!=='fly'||modal||paused) return;
  dropsFired++; audio.drop();
  const spread=save.refits.includes('refit-4')?46:30;
  for(let i=0;i<46;i++) particles.push({ kind:'seed',
    x:st.x+(Math.random()-0.5)*8, y:st.alt-4, z:st.z+(Math.random()-0.5)*8,
    vx:Math.sin(st.hdg)*st.speed*0.4+(Math.random()-0.5)*spread*0.24,
    vy:-6-Math.random()*7, vz:-Math.cos(st.hdg)*st.speed*0.4+(Math.random()-0.5)*spread*0.24, life:4 });
  const t=targets[active];
  if(t&&t.type==='drop'){
    const d=Math.hypot(st.x-t.x,st.z-t.z), agl=st.alt-terrainHeight(st.x,st.z);
    if(d<105&&agl<300){ dropsHit++; save.drops++;
      if(save.drops>=10) unlock('ach-2');
      completeTarget('SEED ON PLOT ✓'); }
    else banner(d>=105?'SEED MISSED THE PLOT — CIRCLE BACK':'TOO HIGH — DROP BELOW 300 m AGL');
  }
}
function finishSortie(grade,sink,crashed){
  const done=targets.filter(t=>t.done).length;
  const allDone=done>=targets.length;
  const pay=crashed?0:Math.round(sortie.pay*(0.35+0.65*done/targets.length)*(grade==='A'?1.25:1));
  if(!crashed&&allDone&&!save.done.includes(sortie.n)) save.done.push(sortie.n);
  save.credits+=pay; save.xp+=crashed?10:40+done*22+(allDone?80:0);
  if(sortie.n===1&&allDone) unlock('ach-1');
  if(grade==='A') unlock('ach-4');
  if(st.fuel<10&&!crashed) unlock('ach-5');
  if(sortie.n===11&&allDone) unlock('ach-6');
  if(sortie.n===7&&allDone) unlock('ach-9');
  if(sortie.n===9&&allDone&&st.rival.prog<1) unlock('ach-8');
  if(save.done.length>=12) unlock('ach-12');
  if(save.refits.length>=9) unlock('ach-10');
  persist();
  const rank=RANKS.filter(r=>save.xp>=r.xp).pop();
  result={ title:crashed?'DOWN IN THE TERRACES':allDone?'SORTIE COMPLETE':'SORTIE ENDED',
    done,total:targets.length,time:Math.round(elapsed),
    rival:st.rival.prog>=1?'Bima finished first':'You beat Bima home',
    grade:grade||'—',sink:sink.toFixed(1),fuel:Math.round(st.fuel),
    damage:Math.round(100-st.parts.reduce((a,p)=>a+p.hp,0)/st.parts.length),
    maxAlt:Math.round(st.maxAlt),
    accuracy:dropsFired?Math.round(dropsHit/dropsFired*100)+'% ('+dropsHit+'/'+dropsFired+')':'—',
    pay,rank:rank.name+' • '+save.xp+' XP',trace:trace.length?trace:[st.alt] };
  screen='debrief'; audio.fanfare();
}
function step(dt,t){
  if(screen!=='fly'||paused) return;
  if(modal) dt*=0.12;                       // decision time dilation
  elapsed+=dt;
  const refit=id=>save.refits.includes(id);
  // --- inputs: keyboard + mouse ---
  let pitchIn=0, rollIn=0;
  if(keys['arrowup']) pitchIn-=1; if(keys['arrowdown']) pitchIn+=1;
  if(keys['a']||keys['arrowleft']) rollIn-=1; if(keys['d']||keys['arrowright']) rollIn+=1;
  if(mouse.down){ pitchIn+=clamp((mouse.y-H*0.5)/220,-1,1); rollIn+=clamp((mouse.x-W*0.5)/300,-1,1); }
  if(keys['w']||keys['shift']) st.throttle=clamp(st.throttle+dt*0.55,0,1);
  if(keys['s']||keys['control']) st.throttle=clamp(st.throttle-dt*0.55,0,1);
  const turnBoost=refit('refit-9')?1.18:1;
  st.bank=lerp(st.bank,rollIn*0.92,1-Math.exp(-dt*4.2));
  st.pitch=lerp(st.pitch,pitchIn*0.62,1-Math.exp(-dt*3.4));
  st.hdg+=st.bank*0.62*frame.turn*turnBoost*dt*(118/Math.max(60,st.speed));
  st.hdgDeg=((st.hdg*180/Math.PI)%360+360)%360;
  // --- airspeed / stall / buffet ---
  const stallKt=frame.stall-(refit('refit-2')?6:0)-(st.flaps?8:0);
  const targetSpeed=frame.cruise*(0.42+st.throttle*0.78)*(refit('refit-10')?1.07:1)
    -st.pitch*36-(st.gear?7:0)-(st.flaps?9:0);
  st.speed=lerp(st.speed,targetSpeed,1-Math.exp(-dt*0.55));
  st.stall=st.speed<stallKt;
  if(st.stall&&Math.random()<dt*2) audio.warn();
  // --- wind: crosswind + gusts ---
  const gust=Math.sin(t*0.9+st.z*0.004)*sortie.gust+Math.sin(t*2.7)*sortie.gust*0.4;
  st.wind=sortie.wind+gust*(refit('refit-14')?0.65:1);
  // --- vertical ---
  let climb=st.pitch*frame.climb*(refit('refit-1')?1.25:1)*(st.speed/frame.cruise)
    +(st.throttle-0.55)*4.2-(st.stall?7.5:0);
  const t0=targets[active];
  if(t0&&t0.type==='thermal'&&Math.hypot(st.x-t0.x,st.z-t0.z)<95){
    climb+=8.5; t0.thermalGain+=8.5*dt;
    if(t0.thermalGain>300) unlock('ach-7');
    if(t0.thermalGain>=60) completeTarget('THERMAL RIDDEN ✓ +60 m');
  }
  // ground effect over terraces
  const ground=terrainHeight(st.x,st.z), agl=st.alt-ground;
  if(agl<26&&st.speed>stallKt) climb+= (26-agl)*0.14;
  st.vsi=lerp(st.vsi,climb,1-Math.exp(-dt*3));
  st.alt+=climb*dt; st.maxAlt=Math.max(st.maxAlt,st.alt);
  // --- move ---
  const v=st.speed*0.514;
  st.x+=Math.sin(st.hdg)*v*dt+st.wind*0.16*dt;
  st.z+=-Math.cos(st.hdg)*v*dt;
  st.x=clamp(st.x,-2400,2400); st.z=clamp(st.z,-4200,900);
  st.rpm=820+st.throttle*1750*(st.engine/100);
  // --- fuel bingo ---
  st.fuel=clamp(st.fuel-dt*(0.16+st.throttle*0.34)*(100/st.fuelCap)*1.35,0,100);
  if(st.fuel<=0){ st.throttle=0; banner('TANKS DRY — GLIDE TO THE STRIP'); }
  st.terrainWarn=agl<55&&st.vsi<-2.5;
  if(st.bannerT>0) st.bannerT-=dt;
  // --- rival courier Bima flies the same course ---
  const courseLen=targets.length*330+500;
  st.rival.prog=clamp(st.rival.prog+dt*(sortie.kind==='race'?0.0115:0.0075),0,1.05);
  const rz=120-st.rival.prog*courseLen;
  st.rival.x=Math.sin(st.rival.prog*9)*260-120; st.rival.z=rz;
  // --- ash / storm damage events ---
  if((sortie.time==='ash'||sortie.time==='storm')&&Math.random()<dt*0.16){
    const part=PARTS[Math.floor(Math.random()*PARTS.length)];
    damage(part,refit('refit-5')&&part==='engine'?2.5:6);
    banner('ASH STRIKE — '+part.toUpperCase()+' DAMAGED'); audio.thud();
  }
  // --- divert-or-push decision ---
  if(!modalShown&&active>=2&&(sortie.n===6||sortie.n===10||sortie.n===11||st.fuel<26)){
    modal=true; modalShown=true; audio.warn();
  }
  // --- objectives ---
  const tg=targets[active];
  if(tg){
    const d3=Math.hypot(st.x-tg.x,st.alt-tg.alt,st.z-tg.z);
    if(tg.type==='ring'&&d3<62) completeTarget(`GATE ${active} THREADED ✓`);
    if(tg.type==='pickup'&&Math.hypot(st.x-tg.x,st.z-tg.z)<78&&agl<58)
      completeTarget('SUPPLY POD SNATCHED ✓');
  }
  // --- touchdown / crash ---
  if(st.alt<=ground+2.5){
    const sink=-st.vsi, onStrip=Math.abs(st.x-RUNWAY.x)<RUNWAY.w&&st.z<RUNWAY.z0+30&&st.z>RUNWAY.z1-30;
    const gentle=sink<(refit('refit-7')?4.6:3.4)&&st.speed<118;
    if(!st.gear&&sink>1.2){ damage('gear',42); damage('hopper',26); }
    if(sink>7||st.speed>165){ damage('engine',55); damage('wing L',48); finishSortie('F',sink,true); return; }
    if(onStrip&&gentle){
      const grade=sink<1.1?'A':sink<2.0?'B':sink<3.0?'C':'D';
      const lt=targets[active];
      if(lt&&lt.type==='land'){ lt.done=true; }
      banner('TOUCHDOWN — GRADE '+grade); audio.thud();
      finishSortie(grade,sink,false); return;
    }
    if(gentle&&st.speed<78){ finishSortie('D',sink,false); return; }
    st.alt=ground+2.5; st.vsi=Math.abs(st.vsi)*0.25;   // bounce along terraces
    damage('gear',dt*30); if(Math.random()<dt*3) audio.thud();
  }
  // particles
  for(const p of particles){ p.life-=dt; p.x+=p.vx*dt; p.y+=p.vy*dt; p.z+=p.vz*dt; p.vy-=3.4*dt; }
  particles=particles.filter(p=>p.life>0&&p.y>terrainHeight(p.x,p.z));
  if(Math.floor(elapsed*2)!==Math.floor((elapsed-dt)*2)) trace.push(Math.round(st.alt));
  audio.update(st.throttle,st.speed,st.stall);
}
function divertChoice(push){
  modal=false;
  if(push){ banner('PUSHING THROUGH THE SQUALL — BONUS AT STAKE');
    if(Math.random()<0.6) damage(PARTS[Math.floor(Math.random()*3)],7); }
  else{ banner('DIVERTING — NEXT OBJECTIVE SKIPPED, FUEL SAVED');
    st.fuel=clamp(st.fuel+9,0,100);
    const t=targets[active]; if(t&&t.type!=='land'){ active++; updateObjective(); } }
}
// ---------------- rendering ----------------
function render(t){
  const camera=new Camera(W,H);
  if(screen==='hangar'){ hangarHit=drawHangar(ctx,W,H,save,sel,t); return; }
  const time=sortie.time;
  drawSky(ctx,W,H,time,st.hdg,t);
  const chase=camMode==='chase';
  const fx=Math.sin(st.hdg),fz=-Math.cos(st.hdg);
  const buffet=st.stall?Math.sin(t*34)*0.006:0;
  const cam=chase?{ x:st.x-fx*36,y:st.alt+12.5,z:st.z-fz*36,hdg:st.hdg,pitch:st.pitch*0.4+buffet }
                 :{ x:st.x,y:st.alt+3.2,z:st.z,hdg:st.hdg,pitch:st.pitch*0.55+buffet };
  drawTerrain(ctx,cam,camera,time,t);
  drawVillage(ctx,cam,camera,time);
  drawRunway(ctx,cam,camera,time);
  // targets far-to-near
  const sorted=[...targets].sort((a,b)=>Math.hypot(b.x-st.x,b.z-st.z)-Math.hypot(a.x-st.x,a.z-st.z));
  for(const tg of sorted){
    const pr=camera.project(cam,tg.x,tg.alt,tg.z); if(!pr) continue;
    const isActive=targets[active]===tg;
    if(tg.type==='ring') drawRing(ctx,pr,34,isActive,tg.done,t);
    else if(tg.type==='thermal') drawThermal(ctx,{...pr,y:camera.project(cam,tg.x,terrainHeight(tg.x,tg.z),tg.z)?.y??pr.y},t);
    else drawPlotMarker(ctx,pr,isActive,tg.done,t,isActive?tg.label:null);
  }
  // rival plane in world
  const rp=camera.project(cam,st.rival.x,st.alt-14,st.rival.z);
  if(rp&&rp.depth>60&&rp.depth<900)
    drawPlaneChase(ctx,rp.x,rp.y,clamp(rp.s*1.5,0.12,0.8),0.2,0,AIRFRAMES[1],{gear:false});
  // seed particles
  ctx.fillStyle='#f7e7b0';
  for(const p of particles){ const pr=camera.project(cam,p.x,p.y,p.z); if(!pr) continue;
    ctx.beginPath(); ctx.arc(pr.x,pr.y,clamp(pr.s*1.1,1.1,3.2),0,7); ctx.fill(); }
  // weather streaks
  if(time==='storm'||time==='ash'){
    ctx.strokeStyle=time==='ash'?'rgba(210,190,160,0.5)':'rgba(200,220,235,0.55)';
    ctx.lineWidth=1.6; const r=rng(Math.floor(t*14));
    ctx.beginPath();
    for(let i=0;i<130;i++){ const x=r()*W,y=r()*H,l=12+r()*22;
      ctx.moveTo(x,y); ctx.lineTo(x-st.wind*0.55,y+l); }
    ctx.stroke();
  }
  if(chase){
    // plane shadow on terrain
    const sh=camera.project(cam,st.x,terrainHeight(st.x,st.z)+2,st.z);
    if(sh){ ctx.fillStyle='rgba(16,26,20,0.34)'; ctx.beginPath();
      ctx.ellipse(sh.x,sh.y,52,11,0,0,7); ctx.fill(); }
    drawPlaneChase(ctx,W/2,H*0.57,Math.min(1.02,W/1280),st.bank,st.pitch,frame,
      { gear:st.gear, smoke:st.engine<48 });
  } else {
    drawCockpit(ctx,W,H,st,frame,t);
  }
  drawHUD(ctx,W,H,st,sortie,frame,!chase);
  // stall buffet vignette + speed lines
  if(st.stall){ ctx.strokeStyle='rgba(255,90,60,0.55)'; ctx.lineWidth=5;
    ctx.strokeRect(4,4,W-8,H-8);
    ctx.fillStyle='#ff5a3c'; ctx.font='900 22px system-ui'; ctx.textAlign='center';
    ctx.fillText('STALL — NOSE DOWN, ADD POWER',W/2,128); }
  if(modal) modalHit=drawDivertModal(ctx,W,H,st);
  if(help) drawHelp(ctx,W,H);
  if(paused){ ctx.fillStyle='rgba(8,12,14,0.5)'; ctx.fillRect(0,0,W,H);
    ctx.fillStyle='#ffd23e'; ctx.font='900 34px system-ui'; ctx.textAlign='center';
    ctx.fillText('PAUSED — P to resume',W/2,H/2); }
  if(screen==='debrief'&&result) drawDebrief(ctx,W,H,result,save);
}
// ---------------- input ----------------
window.addEventListener('keydown',e=>{
  const k=e.key.toLowerCase(); keys[k]=true; audio.start();
  if([' ','arrowup','arrowdown','arrowleft','arrowright'].includes(k)) e.preventDefault();
  if(screen==='hangar'){
    if(k==='1'||k==='2') sel.frame=+k-1;
    if(k==='enter') startSortie(sel.sortie);
    if(k==='arrowdown') sel.sortie=Math.min(11,sel.sortie+1);
    if(k==='arrowup') sel.sortie=Math.max(0,sel.sortie-1);
    return;
  }
  if(screen==='debrief'){
    if(k==='enter') screen='hangar';
    if(k==='r') startSortie(sel.sortie);
    return;
  }
  if(k===' ') dropSeed();
  if(k==='c') camMode=camMode==='cockpit'?'chase':'cockpit';
  if(k==='f'){ st.flaps=!st.flaps; banner(st.flaps?'FLAPS DOWN':'FLAPS UP'); }
  if(k==='g'){ st.gear=!st.gear; banner(st.gear?'GEAR DOWN':'GEAR UP'); }
  if(k==='b') st.speed=Math.max(46,st.speed-16);
  if(k==='p') paused=!paused;
  if(k==='h') help=!help;
  if(k==='m'){ audio.muted=!audio.muted; banner(audio.muted?'SOUND OFF':'SOUND ON'); }
  if(k==='r') startSortie(sel.sortie);
  if(k==='escape') screen='hangar';
  if(modal&&k==='y') divertChoice(true);
  if(modal&&k==='n') divertChoice(false);
});
window.addEventListener('keyup',e=>{ keys[e.key.toLowerCase()]=false; });
canvas.addEventListener('mousemove',e=>{ mouse.x=e.clientX; mouse.y=e.clientY; });
canvas.addEventListener('mousedown',e=>{ mouse.down=true; audio.start(); click(e.clientX,e.clientY); });
window.addEventListener('mouseup',()=>mouse.down=false);
canvas.addEventListener('wheel',e=>{ if(st) st.throttle=clamp(st.throttle-Math.sign(e.deltaY)*0.07,0,1); },{passive:true});
function click(x,y){
  if(screen==='hangar'&&hangarHit){
    const [lx,ly,lw,lh]=hangarHit.launch;
    if(x>lx&&x<lx+lw&&y>ly&&y<ly+lh){ startSortie(sel.sortie); return; }
    if(x>hangarHit.sortieX&&x<hangarHit.sortieX+364&&y>hangarHit.sortieY+30){
      const rowH=(hangarHit.sortieH-52)/12;
      const i=Math.floor((y-hangarHit.sortieY-30)/rowH);
      if(i>=0&&i<12) sel.sortie=i; return;
    }
    if(x>hangarHit.refitX&&x<hangarHit.refitX+300&&y>hangarHit.refitY&&y<hangarHit.refitY+252){
      const col=x>hangarHit.refitX+150?1:0;
      const row=Math.floor((y-hangarHit.refitY-34)/22);
      const i=col*9+row;
      if(i>=0&&i<18){ const r=REFITS[i];
        if(!save.refits.includes(r.id)&&save.credits>=r.cost){
          save.credits-=r.cost; save.refits.push(r.id); audio.chime(); persist();
          if(save.refits.length>=9) unlock('ach-10');
        } }
      return;
    }
    AIRFRAMES.forEach((f,i)=>{ const cx=28+i*330,cy=H*0.815;
      if(x>cx&&x<cx+316&&y>cy&&y<cy+92) sel.frame=i; });
    return;
  }
  if(modal&&modalHit){
    const inBox=b=>x>b[0]&&x<b[0]+b[2]&&y>b[1]&&y<b[1]+b[3];
    if(inBox(modalHit.push)) divertChoice(true);
    else if(inBox(modalHit.divert)) divertChoice(false);
  }
}
// ---------------- deterministic screenshot scenes ----------------
function setupShot(n){
  save={ credits:1240,xp:1680,done:[1,2,3,4,5],refits:REFITS.slice(0,7).map(r=>r.id),
         ach:['ach-1','ach-2','ach-3','ach-4','ach-11','ach-7'],flown:['terrace-mule','crater-dart'],
         drops:14,rings:31 };
  if(n===4){ sel={frame:0,sortie:7}; screen='hangar'; return; }
  if(n===1){ sel={frame:0,sortie:0}; startSortie(0); camMode='cockpit';
    { const tg=targets[0]; st.x=tg.x-16; st.z=tg.z+400; st.alt=tg.alt-26; st.pitch=-0.16; } st.hdg=0.045; st.hdgDeg=3; st.speed=112; st.fuel=76;
    st.rpm=2180; st.wind=4; st.gear=false; banner('GATE 1 OF 5 — THREAD THE GOLD RING'); st.bannerT=3;
  } else if(n===2){ sel={frame:0,sortie:1}; startSortie(1); camMode='chase';
    active=1; targets[0].done=true; updateObjective();
    const tg=targets[1]; st.x=tg.x-85; st.z=tg.z+275; st.alt=terrainHeight(tg.x,tg.z)+148;
    st.hdg=0.06; st.hdgDeg=3; st.speed=104; st.fuel=68; st.bank=0.16; st.rpm=2050; st.wind=6;
    banner('SEED AWAY — PLOT 2 OF 4'); st.bannerT=3;
    const r=rng(42);
    for(let i=0;i<70;i++) particles.push({ kind:'seed',
      x:st.x+(r()-0.5)*46, y:st.alt-8-r()*62, z:st.z-14-r()*86,
      vx:0,vy:-8,vz:-18,life:4 });
  } else if(n===3){ sel={frame:1,sortie:5}; startSortie(5); camMode='chase';
    active=2; targets[0].done=targets[1].done=true; updateObjective();
    { const tg=targets[2]; st.x=tg.x+185; st.z=tg.z+580; st.alt=tg.alt+30; } st.hdg=-0.14; st.hdgDeg=352; st.speed=128;
    st.fuel=31; st.bank=-0.22; st.rpm=2320; st.wind=17; st.engine=82;
    st.parts[0].hp=82; st.parts[1].hp=74; st.parts[3].hp=88;
    modal=true; modalShown=true; banner(''); st.bannerT=0;
  }
  status.textContent='shot '+n+' ready';
}
let last=performance.now();
function loop(now){
  const dt=Math.min(0.05,(now-last)/1000); last=now;
  if(shot){ render(12.5); requestAnimationFrame(loop); return; }
  step(dt,now/1000); render(now/1000);
  requestAnimationFrame(loop);
}
if(shot) setupShot(+shot);
requestAnimationFrame(loop);
