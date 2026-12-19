// HUD (altitude/speed/heading always readable, nothing clipped), minimap
// with rival courier, small divert modal, hangar/refit screen, debrief.
import { AIRFRAMES, SORTIES, REFITS, ACHIEVEMENTS, RANKS, CONTROLS } from './config.js';
import { drawPlaneChase, shade } from './aircraft.js';
import { clamp } from './world.js';

function box(ctx,x,y,w,h,r=8){
  ctx.beginPath(); ctx.roundRect(x,y,w,h,r);
  ctx.fillStyle='rgba(13,20,24,0.78)'; ctx.fill();
  ctx.strokeStyle='rgba(255,233,168,0.35)'; ctx.lineWidth=1.2; ctx.stroke();
}
export function drawHUD(ctx,W,H,st,sortie,frame,cockpit=false){
  ctx.textBaseline='alphabetic';
  // top-left: sortie + objective progress
  box(ctx,12,12,300,64);
  ctx.textAlign='left'; ctx.fillStyle='#ffd23e'; ctx.font='800 15px system-ui';
  ctx.fillText(`SORTIE ${sortie.n}/12 — ${sortie.name.toUpperCase()}`,24,36);
  ctx.fillStyle='#e8f0e8'; ctx.font='600 13px system-ui';
  ctx.fillText(st.objectiveText,24,56);
  // progress pips
  for(let i=0;i<st.targetsTotal;i++){ ctx.fillStyle=i<st.targetsDone?'#3ce06a':'rgba(255,255,255,0.28)';
    ctx.beginPath(); ctx.arc(28+i*17,68,5,0,7); ctx.fill(); }
  // top-centre heading tape
  const tw=300, tx=W/2-tw/2;
  box(ctx,tx,12,tw,44);
  ctx.save(); ctx.beginPath(); ctx.roundRect(tx+4,16,tw-8,36,6); ctx.clip();
  ctx.font='700 13px system-ui'; ctx.textAlign='center';
  for(let d=-60;d<=60;d+=15){ const hdg=((Math.round(st.hdgDeg/15)*15+d)%360+360)%360;
    const x=W/2+(hdg-st.hdgDeg+540)%360-180; const px=W/2+(((hdg-st.hdgDeg+540)%360)-180)*2.4;
    if(px<tx+14||px>tx+tw-14) continue;
    ctx.fillStyle=hdg%90===0?'#ffd23e':'#cfe0ea';
    ctx.fillText(hdg===0?'N':hdg===90?'E':hdg===180?'S':hdg===270?'W':String(hdg).padStart(3,'0'),px,38);
    ctx.fillRect(px-1,42,2,7); }
  ctx.restore();
  ctx.fillStyle='#ffd23e'; ctx.beginPath();
  ctx.moveTo(W/2-7,14); ctx.lineTo(W/2+7,14); ctx.lineTo(W/2,24); ctx.closePath(); ctx.fill();
  // top-right: ALT / SPD / HDG big readouts (always inside frame)
  box(ctx,W-252,12,240,64);
  const cells=[['ALT',Math.round(st.alt)+' m'],['SPD',Math.round(st.speed)+' kt'],
               ['HDG',String(Math.round(st.hdgDeg)).padStart(3,'0')+'°']];
  cells.forEach(([k,v],i)=>{ const x=W-236+i*78;
    ctx.textAlign='left'; ctx.fillStyle='#9fb4c0'; ctx.font='700 11px system-ui'; ctx.fillText(k,x,34);
    ctx.fillStyle='#fff6da'; ctx.font='800 19px system-ui'; ctx.fillText(v,x,60); });
  // small banner (never covers the ring: slim strip under heading tape)
  if(st.banner && st.bannerT>0){
    ctx.globalAlpha=clamp(st.bannerT,0,1);
    const bw=ctx.measureText(st.banner).width;
    ctx.font='800 16px system-ui';
    const w2=ctx.measureText(st.banner).width+36;
    box(ctx,W/2-w2/2,64,w2,30,15);
    ctx.fillStyle='#ffd23e'; ctx.textAlign='center'; ctx.fillText(st.banner,W/2,85);
    ctx.globalAlpha=1; void bw;
  }
  if(cockpit){
    box(ctx,12,84,300,30);
    ctx.textAlign='left'; ctx.fillStyle='#9fb4c0'; ctx.font='700 10px system-ui';
    ctx.fillText('PARTS',22,103);
    st.parts.forEach((p,i)=>{ const x=66+i*40;
      ctx.fillStyle=p.hp>60?'#3ce06a':p.hp>32?'#ffb03a':'#ff5a3c';
      ctx.fillRect(x,96,32*p.hp/100,6);
      ctx.fillStyle='#cfe0ea'; ctx.font='600 8.5px system-ui';
      ctx.fillText(p.name.toUpperCase().slice(0,4),x,111); });
    ctx.fillStyle='#cfe0ea'; ctx.font='700 11px system-ui'; ctx.textAlign='right';
    ctx.fillText(`WIND ${Math.round(st.wind)} kt • ${frame.name}`,W-16,94);
    return;
  }
  // bottom-left: fuel + per-part damage
  const blY=H-118;
  box(ctx,12,blY,228,106);
  ctx.textAlign='left'; ctx.fillStyle='#9fb4c0'; ctx.font='700 11px system-ui';
  ctx.fillText('FUEL',24,blY+20);
  ctx.fillStyle=st.fuel<25?'#ff8a3c':'#3ce06a';
  ctx.fillRect(24,blY+26,204*clamp(st.fuel/100,0,1),9);
  ctx.strokeStyle='rgba(255,255,255,0.3)'; ctx.strokeRect(24,blY+26,204,9);
  ctx.fillStyle='#e8f0e8'; ctx.font='700 12px system-ui';
  ctx.fillText(Math.round(st.fuel)+'%'+(st.fuel<25?'  BINGO':''),24,blY+50);
  ctx.fillStyle='#9fb4c0'; ctx.font='700 11px system-ui'; ctx.fillText('AIRFRAME PARTS',118,blY+50);
  st.parts.forEach((p,i)=>{ const x=24+(i%3)*72, y=blY+60+Math.floor(i/3)*22;
    ctx.fillStyle=p.hp>60?'#3ce06a':p.hp>32?'#ffb03a':'#ff5a3c';
    ctx.fillRect(x,y,58*p.hp/100,6);
    ctx.fillStyle='#cfe0ea'; ctx.font='600 9.5px system-ui'; ctx.fillText(p.name.toUpperCase(),x,y+16); });
  // bottom-right minimap with rival + target
  drawMinimap(ctx,W-172,H-172,160,160,st);
  // wind readout under minimap label inside box
  ctx.fillStyle='#cfe0ea'; ctx.font='700 11px system-ui'; ctx.textAlign='right';
  ctx.fillText(`WIND ${Math.round(st.wind)} kt  •  ${frame.name}`,W-16,H-182);
}
function drawMinimap(ctx,x,y,w,h,st){
  box(ctx,x,y,w,h,10);
  ctx.save(); ctx.beginPath(); ctx.roundRect(x+3,y+3,w-6,h-6,8); ctx.clip();
  ctx.fillStyle='#1d3328'; ctx.fillRect(x,y,w,h);
  // river + volcano + runway schematic
  ctx.strokeStyle='#3d7a96'; ctx.lineWidth=7; ctx.beginPath();
  ctx.moveTo(x+w*0.34,y+h); ctx.bezierCurveTo(x+w*0.28,y+h*0.6,x+w*0.4,y+h*0.35,x+w*0.33,y); ctx.stroke();
  ctx.fillStyle='#6b6259'; ctx.beginPath(); ctx.arc(x+w*0.18,y+h*0.16,17,0,7); ctx.fill();
  ctx.fillStyle='#8a4a34'; ctx.beginPath(); ctx.arc(x+w*0.18,y+h*0.16,7,0,7); ctx.fill();
  ctx.fillStyle='#f4ead2'; ctx.fillRect(x+w*0.56,y+h*0.30,4,h*0.2);
  const map=(wx,wz)=>[x+w/2+wx/2600*w, y+h*0.82+wz/3400*h];
  // target
  if(st.targetPos){ const [tx2,ty2]=map(st.targetPos.x,st.targetPos.z);
    ctx.strokeStyle='#ffd23e'; ctx.lineWidth=2.4;
    ctx.beginPath(); ctx.arc(tx2,ty2,7,0,7); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(tx2-11,ty2); ctx.lineTo(tx2+11,ty2);
    ctx.moveTo(tx2,ty2-11); ctx.lineTo(tx2,ty2+11); ctx.stroke(); }
  // rival courier Bima
  const [rx2,ry2]=map(st.rival.x,st.rival.z);
  ctx.fillStyle='#ff7a5c'; ctx.beginPath(); ctx.arc(rx2,ry2,5,0,7); ctx.fill();
  ctx.fillStyle='#ffd9cf'; ctx.font='700 9px system-ui'; ctx.textAlign='left';
  ctx.fillText('BIMA',rx2+8,ry2+3);
  // player arrow
  const [px,py]=map(st.x,st.z);
  ctx.save(); ctx.translate(px,py); ctx.rotate(st.hdg);
  ctx.fillStyle='#ffd23e'; ctx.beginPath();
  ctx.moveTo(0,-9); ctx.lineTo(6,7); ctx.lineTo(0,3); ctx.lineTo(-6,7); ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.restore();
  ctx.fillStyle='#9fb4c0'; ctx.font='700 10px system-ui'; ctx.textAlign='left';
  ctx.fillText('TERRACE MAP',x+10,y+16);
}
// Divert-or-push modal: <=40% of screen width, world stays visible.
export function drawDivertModal(ctx,W,H,st){
  const w=Math.min(W*0.36,460), h=168, x=W-w-24, y=H*0.30;
  ctx.save();
  ctx.shadowColor='rgba(0,0,0,0.5)'; ctx.shadowBlur=18;
  ctx.beginPath(); ctx.roundRect(x,y,w,h,14);
  ctx.fillStyle='rgba(24,18,12,0.92)'; ctx.fill();
  ctx.shadowBlur=0; ctx.strokeStyle='#ffb03a'; ctx.lineWidth=2; ctx.stroke();
  ctx.textAlign='left'; ctx.fillStyle='#ffb03a'; ctx.font='800 19px system-ui';
  ctx.fillText('⚠ ASH SQUALL AHEAD',x+20,y+34);
  ctx.fillStyle='#f2e8d8'; ctx.font='600 14px system-ui';
  ctx.fillText(`Fuel ${Math.round(st.fuel)}%  •  wind ${Math.round(st.wind)} kt gusting`,x+20,y+60);
  ctx.fillText('Push through the squall, or divert to the',x+20,y+82);
  ctx.fillText('river strip and lose the time bonus?',x+20,y+102);
  // two decision buttons
  const bw=(w-52)/2;
  ctx.fillStyle='#8a3b1e'; ctx.beginPath(); ctx.roundRect(x+20,y+118,bw,36,9); ctx.fill();
  ctx.fillStyle='#2e5d3a'; ctx.beginPath(); ctx.roundRect(x+32+bw,y+118,bw,36,9); ctx.fill();
  ctx.fillStyle='#fff6da'; ctx.font='800 14px system-ui'; ctx.textAlign='center';
  ctx.fillText('Y — PUSH ON',x+20+bw/2,y+141);
  ctx.fillText('N — DIVERT',x+32+bw+bw/2,y+141);
  ctx.restore();
  return { push:[x+20,y+118,bw,36], divert:[x+32+bw,y+118,bw,36] };
}
export function drawHelp(ctx,W,H){
  const w=520,h=CONTROLS.length*26+76,x=W/2-w/2,y=H/2-h/2;
  box(ctx,x,y,w,h,14);
  ctx.fillStyle='#ffd23e'; ctx.font='800 20px system-ui'; ctx.textAlign='left';
  ctx.fillText('FLYING THE TERRACES',x+26,y+38);
  ctx.font='600 14px system-ui';
  CONTROLS.forEach(([k,v],i)=>{ ctx.fillStyle='#ffd23e'; ctx.fillText(k,x+26,y+72+i*26);
    ctx.fillStyle='#e8f0e8'; ctx.fillText(v,x+230,y+72+i*26); });
}
// ---- hangar: airframes, 12 sorties, 18 refits, career, achievements ----
export function drawHangar(ctx,W,H,save,sel,t){
  const g=ctx.createLinearGradient(0,0,0,H);
  g.addColorStop(0,'#1c2b33'); g.addColorStop(0.55,'#2c4038'); g.addColorStop(1,'#18251e');
  ctx.fillStyle=g; ctx.fillRect(0,0,W,H);
  // hangar floor stripes + back wall ribs
  ctx.strokeStyle='rgba(255,255,255,0.05)'; ctx.lineWidth=2;
  for(let i=0;i<9;i++){ ctx.beginPath(); ctx.moveTo(W*i/8,0); ctx.lineTo(W*i/8,H*0.72); ctx.stroke(); }
  ctx.fillStyle='rgba(0,0,0,0.35)'; ctx.fillRect(0,H*0.72,W,H*0.28);
  ctx.fillStyle='#d8b13a'; ctx.fillRect(0,H*0.72,W,4);
  ctx.textAlign='left'; ctx.fillStyle='#ffd23e'; ctx.font='900 40px system-ui';
  ctx.fillText('ASH TERRACE',28,52);
  ctx.fillStyle='#e8f0e8'; ctx.font='600 15px system-ui';
  ctx.fillText('Seed courier of the crater terraces — 12 sorties • 2 airframes • 18 refits',28,76);
  const rank=RANKS.filter(r=>save.xp>=r.xp).pop();
  ctx.textAlign='right'; ctx.fillStyle='#ffd23e'; ctx.font='800 16px system-ui';
  ctx.fillText(`${rank.name}  •  ${save.xp} XP  •  ${save.credits} cr`,W-28,40);
  ctx.fillStyle='#cfe0ea'; ctx.font='600 13px system-ui';
  ctx.fillText(`Achievements ${save.ach.length}/12  •  Refits owned ${save.refits.length}/18  •  Sorties done ${save.done.length}/12`,W-28,62);
  // plane on the apron (selected airframe, big)
  const frame=AIRFRAMES[sel.frame];
  ctx.fillStyle='rgba(0,0,0,0.4)'; ctx.beginPath();
  ctx.ellipse(W*0.475,H*0.68,W*0.15,15,0,0,7); ctx.fill();
  drawPlaneChase(ctx,W*0.475,H*0.50,1.02,Math.sin(t*0.7)*0.03,0,frame,{gear:true});
  // airframe cards
  AIRFRAMES.forEach((f,i)=>{ const x=28+i*330,y=H-102,w=316,h=86;
    ctx.beginPath(); ctx.roundRect(x,y,w,h,12);
    ctx.fillStyle=i===sel.frame?'rgba(216,177,58,0.20)':'rgba(13,20,24,0.8)'; ctx.fill();
    ctx.strokeStyle=i===sel.frame?'#ffd23e':'rgba(255,255,255,0.25)'; ctx.lineWidth=i===sel.frame?2.4:1.2; ctx.stroke();
    ctx.fillStyle=f.colour; ctx.fillRect(x+14,y+14,10,64);
    ctx.textAlign='left'; ctx.fillStyle='#fff6da'; ctx.font='800 16px system-ui';
    ctx.fillText(`${i+1}  ${f.name}`,x+36,y+34);
    ctx.fillStyle='#cfe0ea'; ctx.font='600 12px system-ui';
    ctx.fillText(`${f.role} • ${f.cruise} kt • stall ${f.stall} kt`,x+36,y+54);
    ctx.fillText(`fuel ${f.fuel} • hopper ${f.hopper} • climb ${f.climb} m/s`,x+36,y+72);
  });
  // sortie list (right column)
  const sx=W-392, sy=92;
  box(ctx,sx,sy,364,H-92-118,14);
  ctx.fillStyle='#ffd23e'; ctx.font='800 15px system-ui'; ctx.textAlign='left';
  ctx.fillText('SEASON SORTIES — click to select',sx+16,sy+26);
  SORTIES.forEach((s,i)=>{ const y=sy+44+i*((H-92-118-52)/12);
    const done=save.done.includes(s.n), cur=sel.sortie===i;
    if(cur){ ctx.fillStyle='rgba(216,177,58,0.22)';
      ctx.beginPath(); ctx.roundRect(sx+8,y-15,348,24,7); ctx.fill(); }
    ctx.fillStyle=done?'#3ce06a':cur?'#ffd23e':'#e8f0e8'; ctx.font='700 13px system-ui';
    ctx.fillText(`${done?'✓':'▸'} ${s.n}. ${s.name}`,sx+16,y+2);
    ctx.textAlign='right'; ctx.fillStyle='#9fb4c0'; ctx.font='600 11.5px system-ui';
    ctx.fillText(`${s.kind} ×${s.targets} • ${s.pay}cr`,sx+348,y+2); ctx.textAlign='left';
  });
  // refit strip (bottom-left under cards? place centre column)
  const rx2=28, ry=96;
  box(ctx,rx2,ry,300,238,14);
  ctx.fillStyle='#ffd23e'; ctx.font='800 14px system-ui';
  ctx.fillText('REFITS — click to buy',rx2+14,ry+24);
  REFITS.forEach((r,i)=>{ const col=i<9?0:1, row=i%9;
    const x=rx2+14+col*146, y=ry+46+row*21;
    const owned=save.refits.includes(r.id);
    ctx.fillStyle=owned?'#3ce06a':'#e8f0e8'; ctx.font='600 10.5px system-ui';
    const label=(owned?'✓ ':'')+r.name+(owned?'':' · '+r.cost+'cr');
    ctx.fillText(label.length>27?label.slice(0,26)+'…':label,x,y);
  });
  // launch button + brief
  const s=SORTIES[sel.sortie];
  ctx.textAlign='left'; ctx.fillStyle='#f2e8d8'; ctx.font='600 14px system-ui';
  ctx.fillText(`Brief: ${s.brief}`,28,H-116);
  const bx=W-392, by=H-96, bw2=364, bh=52;
  ctx.fillStyle='#8a3b1e'; ctx.beginPath(); ctx.roundRect(bx,by,bw2,bh,12); ctx.fill();
  ctx.strokeStyle='#ffd23e'; ctx.lineWidth=2; ctx.stroke();
  ctx.fillStyle='#fff6da'; ctx.font='900 20px system-ui'; ctx.textAlign='center';
  ctx.fillText(`▶  LAUNCH SORTIE ${s.n}  (Enter)`,bx+bw2/2,by+34);
  ctx.textAlign='left'; ctx.fillStyle='#9fb4c0'; ctx.font='600 12px system-ui';
  ctx.fillText('W/S throttle • arrows/mouse fly • SPACE drop • C camera • H help',692,H-18);
  return { launch:[bx,by,bw2,bh], sortieX:sx, sortieY:sy, sortieH:H-92-118,
           refitX:rx2, refitY:ry };
}
// ---- flight-recorder debrief ----
export function drawDebrief(ctx,W,H,r,save){
  ctx.fillStyle='rgba(10,16,18,0.55)'; ctx.fillRect(0,0,W,H);
  const w=640,h=430,x=W/2-w/2,y=H/2-h/2;
  box(ctx,x,y,w,h,16);
  ctx.textAlign='left'; ctx.fillStyle='#ffd23e'; ctx.font='900 26px system-ui';
  ctx.fillText(r.title,x+30,y+46);
  ctx.fillStyle='#cfe0ea'; ctx.font='600 14px system-ui';
  ctx.fillText('FLIGHT RECORDER DEBRIEF',x+30,y+70);
  const rows=[
    ['Objectives',`${r.done}/${r.total}`],['Time',r.time+' s'],['Rival Bima',r.rival],
    ['Landing grade',r.grade],['Touchdown sink',r.sink+' m/s'],['Fuel remaining',r.fuel+'%'],
    ['Airframe damage',r.damage+'%'],['Max altitude',r.maxAlt+' m'],['Seed accuracy',r.accuracy],
    ['Credits earned','+'+r.pay+' cr'],['Career',r.rank],['Achievements',save.ach.length+'/12 unlocked'],
  ];
  rows.forEach(([k,v],i)=>{ const col=i<6?0:1, row=i%6;
    const rx3=x+30+col*310, ry3=y+112+row*38;
    ctx.fillStyle='#9fb4c0'; ctx.font='600 12px system-ui'; ctx.fillText(k.toUpperCase(),rx3,ry3);
    ctx.fillStyle='#fff6da'; ctx.font='800 19px system-ui'; ctx.fillText(String(v),rx3,ry3+22); });
  // recorder trace: altitude profile sparkline
  ctx.strokeStyle='rgba(255,233,168,0.3)'; ctx.strokeRect(x+30,y+h-92,w-60,44);
  ctx.strokeStyle='#ffd23e'; ctx.lineWidth=2.4; ctx.beginPath();
  r.trace.forEach((a,i)=>{ const px=x+34+i/(Math.max(1,r.trace.length-1))*(w-68);
    const py=y+h-52-clamp(a/700,0,1)*36; i?ctx.lineTo(px,py):ctx.moveTo(px,py); });
  ctx.stroke();
  ctx.fillStyle='#9fb4c0'; ctx.font='600 11px system-ui';
  ctx.fillText('RECORDER ALTITUDE TRACE',x+30,y+h-98);
  ctx.fillStyle='#ffd23e'; ctx.font='800 15px system-ui'; ctx.textAlign='center';
  ctx.fillText('Enter — back to hangar      R — fly it again',W/2,y+h-16);
}
export { shade, ACHIEVEMENTS };
