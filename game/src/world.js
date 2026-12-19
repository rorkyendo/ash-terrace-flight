// Pseudo-3D world: projected triangle terrain mesh (terraced paddies, ash
// slopes, crater cone, river), 3 parallax ridge layers, fog gradient,
// moving cloud shadows, water reflection streaks, runway, rings, plots.
export const VOLCANO = { x:-680, z:-2950, r:1180, h:640 };
export const RUNWAY = { x:60, z0:-1500, z1:-1980, w:46, alt:118 };
export const clamp=(v,a,b)=>v<a?a:v>b?b:v;
export const lerp=(a,b,t)=>a+(b-a)*t;
export function rng(seed){ let s=seed>>>0||1; return ()=>{ s=(s*1664525+1013904223)>>>0; return s/4294967296; }; }
const noise=(x,z)=>Math.sin(x*0.0016+Math.sin(z*0.0011)*2.1)*0.55+Math.sin(z*0.0023+x*0.0007)*0.3+Math.sin((x-z)*0.0009)*0.35;

export function terrainHeight(x,z){
  // valley floor rising toward the volcano; river channel carved along x≈-260
  let h = 40 + clamp((-z-300)/2600,0,1)*150 + noise(x,z)*46;
  const side = clamp((Math.abs(x)-420)/900,0,1); h += side*side*260;         // valley walls
  const dv = Math.hypot(x-VOLCANO.x, z-VOLCANO.z);
  if (dv < VOLCANO.r){ const t=1-dv/VOLCANO.r; h += Math.pow(t,1.6)*VOLCANO.h; if(dv<230) h -= (230-dv)*1.15; } // cone + crater bowl
  const river = Math.exp(-Math.pow((x+260+Math.sin(z*0.0016)*90)/85,2));
  h = lerp(h, 26, river*0.85);
  // terraces: quantise gentle slopes into paddy steps
  if (h>45 && h<330 && side<0.75){ const step=14; h = lerp(h, Math.round(h/step)*step, 0.72); }
  // flatten the runway bench
  const rx=clamp((Math.abs(x-RUNWAY.x))/(RUNWAY.w*2.6),0,1);
  const rz = z<RUNWAY.z0+120 && z>RUNWAY.z1-160 ? 0 : 1;
  if (rz===0) h = lerp(RUNWAY.alt, h, Math.pow(rx,1.5));
  return h;
}
export function groundKind(x,z,h){
  const dv=Math.hypot(x-VOLCANO.x,z-VOLCANO.z);
  if (h<34) return 'water';
  if (dv<820 && h>300) return 'ash';
  if (h>430) return 'rock';
  if (h>=45 && h<330) return 'paddy';
  return 'grass';
}
const PALETTES = {
  dawn:{ sky:['#27435f','#d98a56','#f2c98d'], fog:[206,168,138], sun:'#ffd9a0' },
  day:{ sky:['#3a7ca5','#9fd0e8','#e8f2e4'], fog:[190,216,224], sun:'#fff3d0' },
  dusk:{ sky:['#33355e','#c96f4a','#f0b27a'], fog:[214,164,138], sun:'#ffb27a' },
  ash:{ sky:['#4a4440','#8a7a68','#c9b498'], fog:[178,158,132], sun:'#e8d9b8' },
  storm:{ sky:['#2c3542','#5d6d7a','#9db0ac'], fog:[140,158,160], sun:'#cfd8d2' },
  night:{ sky:['#0b1226','#1d2c4a','#33507a'], fog:[40,58,92], sun:'#e8ecf4' },
};
export function palette(time){ return PALETTES[time]||PALETTES.day; }
function mix(c,fog,t){ return `rgb(${Math.round(lerp(c[0],fog[0],t))},${Math.round(lerp(c[1],fog[1],t))},${Math.round(lerp(c[2],fog[2],t))})`; }
function baseColour(kind,x,z,h,level){
  if(kind==='water') return [58,116,140];
  if(kind==='ash'){ const v=118+((level*37)%26); return [v,v-8,v-22]; }
  if(kind==='rock') return [96,88,84];
  if(kind==='paddy'){ const g=[[66,128,52],[88,152,58],[52,118,74],[116,162,64],[78,142,82]][Math.abs(level)%5];
    return ((x+z)/180|0)%3===0 ? [176,150,70] : g; } // dry gold plots among green
  return [104,140,78];
}

export class Camera {
  constructor(w,h){ this.w=w; this.h=h; this.f=h*1.15; }
  project(cam, x,y,z){
    const fx=Math.sin(cam.hdg), fz=-Math.cos(cam.hdg), rx=Math.cos(cam.hdg), rz=Math.sin(cam.hdg);
    const dx=x-cam.x, dz=z-cam.z, depth=dx*fx+dz*fz;
    if (depth<6) return null;
    const cx=dx*rx+dz*rz, cy=y-cam.y;
    return { x:this.w/2 + cx/depth*this.f, y:this.h*0.46 - (cy/depth + cam.pitch*0.55)*this.f, depth, s:this.f/depth };
  }
}

export function drawSky(ctx,W,H,time,hdg,t){
  const p=palette(time), g=ctx.createLinearGradient(0,0,0,H*0.62);
  g.addColorStop(0,p.sky[0]); g.addColorStop(0.62,p.sky[1]); g.addColorStop(1,p.sky[2]);
  ctx.fillStyle=g; ctx.fillRect(0,0,W,H);
  // sun / moon with halo
  const sx=W*0.78-((hdg*180/Math.PI)%360)*1.4, sy=H*(time==='night'?0.16:0.2);
  const halo=ctx.createRadialGradient(sx,sy,4,sx,sy,H*0.34);
  halo.addColorStop(0,p.sun); halo.addColorStop(0.12,p.sun+'88'); halo.addColorStop(1,'transparent');
  ctx.fillStyle=halo; ctx.fillRect(sx-H*0.34,sy-H*0.34,H*0.68,H*0.68);
  ctx.fillStyle=p.sun; ctx.beginPath(); ctx.arc(sx,sy,time==='night'?13:19,0,7); ctx.fill();
  if(time==='night'){ const r=rng(77); ctx.fillStyle='#dfe8ff';
    for(let i=0;i<90;i++){ ctx.globalAlpha=0.35+r()*0.6; ctx.fillRect(r()*W,r()*H*0.4,1.6,1.6);} ctx.globalAlpha=1; }
  // 3 parallax ridge layers
  const layers=[[0.335,22,'rgba(70,92,104,0.42)',0.6],[0.375,30,'rgba(52,78,72,0.55)',1.1],[0.415,40,'rgba(38,62,52,0.68)',1.8]];
  for(const [base,amp,col,par] of layers){
    ctx.fillStyle=col; ctx.beginPath(); ctx.moveTo(0,H*base+amp);
    for(let x=0;x<=W;x+=16){ const a=(x/W*9+hdg*par*3);
      ctx.lineTo(x, H*base - Math.abs(Math.sin(a)*0.7+Math.sin(a*2.7)*0.3)*amp); }
    ctx.lineTo(W,H*base+amp); ctx.lineTo(0,H*base+amp); ctx.closePath(); ctx.fill();
  }
  // drifting cloud banks (soft ellipses, 2 depths)
  ctx.fillStyle = time==='storm'||time==='ash' ? 'rgba(70,66,62,0.42)' : 'rgba(255,250,240,0.34)';
  const r=rng(1234);
  for(let i=0;i<14;i++){ const cx=((r()*1.4-0.2)*W + t*(4+i))%(W+240)-120, cy=H*(0.05+r()*0.20), s=30+r()*58;
    ctx.beginPath(); ctx.ellipse(cx,cy,s,s*0.26,0,0,7); ctx.ellipse(cx+s*0.5,cy+6,s*0.6,s*0.2,0,0,7); ctx.fill(); }
}

export function drawTerrain(ctx,cam,camera,time,t){
  const p=palette(time), fx=Math.sin(cam.hdg), fz=-Math.cos(cam.hdg), rx=Math.cos(cam.hdg), rz=Math.sin(cam.hdg);
  const rows=[]; let d=36;
  for(let i=0;i<30;i++){ rows.push(d); d*=1.17; } // to ~4000 m
  const cols=[]; for(let i=-11;i<=11;i++) cols.push(i/11);
  const grid=rows.map(depth=>cols.map(c=>{
    const lat=c*(depth*1.25+60), x=cam.x+fx*depth+rx*lat, z=cam.z+fz*depth+rz*lat;
    const h=terrainHeight(x,z), pr=camera.project(cam,x,h,z);
    return pr&&{...pr,wx:x,wz:z,h};
  }));
  for(let i=rows.length-2;i>=0;i--){
    for(let j=0;j<cols.length-1;j++){
      const a=grid[i][j],b=grid[i][j+1],c=grid[i+1][j+1],e=grid[i+1][j];
      if(!a||!b||!c||!e) continue;
      const mx=(a.wx+c.wx)/2, mz=(a.wz+c.wz)/2, mh=(a.h+c.h)/2, kind=groundKind(mx,mz,mh);
      const slope=clamp(((c.h+e.h)-(a.h+b.h))/Math.max(20,rows[i+1]-rows[i]),-1,1);
      let col=baseColour(kind,mx,mz,mh,Math.round(mh/14));
      const shade=0.82+slope*0.34+(kind==='water'?Math.sin(t*2+mx*0.05)*0.05:0);
      col=col.map(v=>clamp(v*shade,0,255));
      if(time==='night') col=col.map(v=>v*0.42);
      if(time==='dusk'||time==='dawn') col=[col[0]*1.06,col[1]*0.9,col[2]*0.78];
      const fogT=clamp(1-Math.exp(-rows[i]/2100),0,0.88);
      ctx.fillStyle=mix(col,p.fog,fogT);
      ctx.beginPath(); ctx.moveTo(a.x,a.y); ctx.lineTo(b.x,b.y); ctx.lineTo(c.x,c.y); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(a.x,a.y); ctx.lineTo(c.x,c.y); ctx.lineTo(e.x,e.y); ctx.closePath(); ctx.fill();
    }
  }
  // moving cloud shadows on the ground
  ctx.fillStyle='rgba(20,34,30,0.20)';
  const r=rng(555);
  for(let i=0;i<7;i++){ const depth=260+r()*1500, lat=(r()-0.5)*depth*1.6 + Math.sin(t*0.05+i)*80;
    const x=cam.x+fx*depth+rx*lat, z=cam.z+fz*depth+rz*lat;
    const pr=camera.project(cam,x,terrainHeight(x,z)+2,z); if(!pr) continue;
    ctx.beginPath(); ctx.ellipse(pr.x,pr.y,pr.s*130,pr.s*34,0,0,7); ctx.fill(); }
  // river reflection streaks (sun glitter on water)
  ctx.strokeStyle=time==='night'?'rgba(190,210,255,0.5)':'rgba(255,240,200,0.55)'; ctx.lineWidth=2;
  for(let i=0;i<26;i++){ const z=cam.z-140-i*95, x=-260+Math.sin(z*0.0016)*90+Math.sin(i*7.3)*26;
    const pr=camera.project(cam,x,30,z); if(!pr) continue;
    const w=pr.s*(14+((i*13)%22)); ctx.beginPath(); ctx.moveTo(pr.x-w/2,pr.y); ctx.lineTo(pr.x+w/2,pr.y); ctx.stroke(); }
}

export function drawRunway(ctx,cam,camera,time){
  const pts=[[RUNWAY.x-RUNWAY.w/2,RUNWAY.z0],[RUNWAY.x+RUNWAY.w/2,RUNWAY.z0],[RUNWAY.x+RUNWAY.w/2,RUNWAY.z1],[RUNWAY.x-RUNWAY.w/2,RUNWAY.z1]]
    .map(([x,z])=>camera.project(cam,x,RUNWAY.alt+1,z));
  if(pts.some(p=>!p)) return;
  ctx.fillStyle=time==='night'?'#2c3138':'#5d5a52';
  ctx.beginPath(); pts.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y)); ctx.closePath(); ctx.fill();
  ctx.strokeStyle='#f4ead2'; ctx.lineWidth=2;
  for(let i=0;i<9;i++){ const z=lerp(RUNWAY.z0-30,RUNWAY.z1+30,i/8);
    const a=camera.project(cam,RUNWAY.x,RUNWAY.alt+2,z), b=camera.project(cam,RUNWAY.x,RUNWAY.alt+2,z-26);
    if(a&&b){ ctx.beginPath(); ctx.moveTo(a.x,a.y); ctx.lineTo(b.x,b.y); ctx.stroke(); } }
  // threshold + lantern edge lights (PAPI-style pair)
  for(let i=0;i<=10;i++){ const z=lerp(RUNWAY.z0,RUNWAY.z1,i/10);
    for(const s of[-1,1]){ const pr=camera.project(cam,RUNWAY.x+s*(RUNWAY.w/2+5),RUNWAY.alt+3,z); if(!pr) continue;
      ctx.fillStyle=time==='night'||time==='dusk'?'#ffd97a':'#fff6da';
      ctx.beginPath(); ctx.arc(pr.x,pr.y,Math.max(1.4,pr.s*2.4),0,7); ctx.fill(); } }
}

export function drawRing(ctx,pr,radiusM,active,done,t){
  if(!pr) return; const r=Math.max(6,radiusM*pr.s);
  ctx.save(); ctx.translate(pr.x,pr.y);
  ctx.strokeStyle=done?'rgba(120,220,150,0.85)':active?'#ffd23e':'rgba(255,210,62,0.45)';
  ctx.lineWidth=active?5:3; ctx.setLineDash(active?[14,8]:[]); ctx.lineDashOffset=-t*40;
  ctx.beginPath(); ctx.arc(0,0,r,0,7); ctx.stroke(); ctx.setLineDash([]);
  ctx.strokeStyle='rgba(60,40,10,0.65)'; ctx.lineWidth=1.5;
  ctx.beginPath(); ctx.arc(0,0,r+4,0,7); ctx.stroke();
  if(active){ ctx.fillStyle='#ffd23e'; const bob=Math.sin(t*3)*4;
    ctx.beginPath(); ctx.moveTo(0,-r-16+bob); ctx.lineTo(-8,-r-28+bob); ctx.lineTo(8,-r-28+bob); ctx.closePath(); ctx.fill(); }
  ctx.restore();
}
export function drawPlotMarker(ctx,pr,active,done,t,label){
  if(!pr) return; const r=Math.max(8,34*pr.s);
  ctx.save(); ctx.translate(pr.x,pr.y); ctx.scale(1,0.34);
  ctx.strokeStyle=done?'#7ee2a0':active?'#ffd23e':'rgba(255,210,62,0.5)'; ctx.lineWidth=4;
  ctx.beginPath(); ctx.arc(0,0,r,0,7); ctx.stroke();
  ctx.beginPath(); ctx.arc(0,0,r*(0.55+0.1*Math.sin(t*3)),0,7); ctx.stroke(); ctx.restore();
  if(label&&pr.depth<900){ ctx.fillStyle='rgba(16,24,20,0.72)';
    const w=ctx.measureText(label).width+14; ctx.fillRect(pr.x-w/2,pr.y-r*0.34-24,w,17);
    ctx.fillStyle='#ffe9a8'; ctx.font='600 11px system-ui'; ctx.textAlign='center';
    ctx.fillText(label,pr.x,pr.y-r*0.34-12); }
}
export function drawThermal(ctx,pr,t){
  if(!pr) return; const r=Math.max(10,46*pr.s), hgt=r*3.4;
  ctx.save(); ctx.translate(pr.x,pr.y);
  for(let i=0;i<4;i++){ const yy=-((t*46+i*54)%hgt), rr=r*(0.45+(-yy/hgt)*0.75);
    ctx.strokeStyle=`rgba(255,244,214,${0.5+yy/hgt*0.35})`; ctx.lineWidth=3;
    ctx.beginPath(); ctx.ellipse(0,yy,rr,rr*0.24,0,Math.PI*0.08,Math.PI*0.92); ctx.stroke(); }
  ctx.restore();
}
export function drawVillage(ctx,cam,camera,time){
  // stilt houses + clinic roofs scattered on the valley floor (seeded, fixed)
  const r=rng(2026);
  for(let i=0;i<46;i++){ const x=(r()-0.5)*1500, z=-260-r()*2300;
    if(Math.abs(x-RUNWAY.x)<90&&z<RUNWAY.z0+80&&z>RUNWAY.z1-80) continue;
    const h=terrainHeight(x,z); if(h<36||h>300) continue;
    const pr=camera.project(cam,x,h,z); if(!pr||pr.depth>1700) continue;
    const s=pr.s, w=16*s, hh=11*s; if(w<2) continue;
    ctx.fillStyle=time==='night'?'#3a3f4a':'#e8dcc2'; ctx.fillRect(pr.x-w/2,pr.y-hh,w,hh);
    ctx.fillStyle=i%7===0?'#b8402e':'#7a4a2c';
    ctx.beginPath(); ctx.moveTo(pr.x-w*0.62,pr.y-hh); ctx.lineTo(pr.x,pr.y-hh-8*s); ctx.lineTo(pr.x+w*0.62,pr.y-hh); ctx.closePath(); ctx.fill();
    if(time==='night'){ ctx.fillStyle='#ffd97a'; ctx.fillRect(pr.x-2*s,pr.y-hh*0.62,3.4*s,3.4*s); }
  }
}
