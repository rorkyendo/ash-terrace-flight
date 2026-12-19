// Aircraft rendering: detailed chase-view plane (no cartoon eyes — panel
// lines, rivets, canopy glass, prop blur, hopper, gear) and a lit cockpit
// with 8 working gauges.
import { clamp, lerp } from './world.js';

export function drawPlaneChase(ctx,x,y,scale,bank,pitch,frame,opts={}){
  const s=scale, col=frame.colour, acc=frame.accent;
  ctx.save(); ctx.translate(x,y); ctx.rotate(bank*0.85); ctx.scale(s,s*(1-Math.abs(pitch)*0.35));
  // ground shadow handled by caller; prop blur disc behind nose (seen over shoulder)
  // wings (high-wing Mule / low-wing Dart differ by frame id)
  const wy = frame.id==='terrace-mule' ? -26 : 8;
  const wingGrad=ctx.createLinearGradient(-190,0,190,0);
  wingGrad.addColorStop(0,shade(col,-34)); wingGrad.addColorStop(0.5,shade(col,16)); wingGrad.addColorStop(1,shade(col,-34));
  ctx.fillStyle=wingGrad;
  wing(ctx,-196,wy,196,wy,26);                       // main wing
  ctx.fillStyle=acc; wing(ctx,-196,wy, -158,wy,26); wing(ctx,158,wy,196,wy,26); // tip stripes
  // aileron deflection with bank
  ctx.fillStyle='rgba(0,0,0,0.28)';
  ctx.fillRect(-188,wy+13,64,4+bank*7); ctx.fillRect(124,wy+13,64,4-bank*7);
  // tailplane + fin
  ctx.fillStyle=shade(col,-12); wing(ctx,-74,64,74,64,17);
  ctx.fillStyle=acc;
  ctx.beginPath(); ctx.moveTo(-6,66); ctx.lineTo(0,6); ctx.lineTo(13,2); ctx.lineTo(16,66); ctx.closePath(); ctx.fill();
  ctx.fillStyle='#f4ead2'; ctx.font='700 13px system-ui'; ctx.textAlign='center';
  ctx.fillText(frame.id==='terrace-mule'?'TM-2':'CD-7',5,44);
  // fuselage (tapered, shaded)
  const fg=ctx.createLinearGradient(-30,0,30,0);
  fg.addColorStop(0,shade(col,-42)); fg.addColorStop(0.38,shade(col,22));
  fg.addColorStop(0.62,col); fg.addColorStop(1,shade(col,-48));
  ctx.fillStyle=fg;
  ctx.beginPath();
  ctx.moveTo(0,-88); ctx.bezierCurveTo(27,-78,31,-30,27,18);
  ctx.bezierCurveTo(24,52,13,74,0,78); ctx.bezierCurveTo(-13,74,-24,52,-27,18);
  ctx.bezierCurveTo(-31,-30,-27,-78,0,-88); ctx.closePath(); ctx.fill();
  // cheatline + panel lines + rivets
  ctx.strokeStyle=acc; ctx.lineWidth=5;
  ctx.beginPath(); ctx.moveTo(-27,-6); ctx.quadraticCurveTo(0,4,27,-6); ctx.stroke();
  ctx.strokeStyle='rgba(40,26,12,0.35)'; ctx.lineWidth=1.2;
  for(const yy of[-58,-34,22,46]){ ctx.beginPath(); ctx.moveTo(-26+Math.abs(yy)*0.12,yy);
    ctx.quadraticCurveTo(0,yy+7,26-Math.abs(yy)*0.12,yy); ctx.stroke(); }
  ctx.fillStyle='rgba(40,26,12,0.4)';
  for(let i=0;i<9;i++){ ctx.fillRect(-24+i*6,-36,1.6,1.6); ctx.fillRect(-24+i*6,20,1.6,1.6); }
  // canopy glass with sky reflection
  const cg=ctx.createLinearGradient(-18,-72,18,-18);
  cg.addColorStop(0,'#bfe0ea'); cg.addColorStop(0.45,'#3d6a80'); cg.addColorStop(1,'#16242e');
  ctx.fillStyle=cg;
  ctx.beginPath(); ctx.moveTo(0,-74); ctx.bezierCurveTo(17,-66,19,-38,14,-20);
  ctx.lineTo(-14,-20); ctx.bezierCurveTo(-19,-38,-17,-66,0,-74); ctx.closePath(); ctx.fill();
  ctx.strokeStyle='rgba(20,16,10,0.7)'; ctx.lineWidth=2; ctx.stroke();
  ctx.fillStyle='rgba(255,255,255,0.5)';
  ctx.beginPath(); ctx.ellipse(-7,-56,4.5,13,-0.35,0,7); ctx.fill();
  // seed hopper belly + spreader
  ctx.fillStyle=shade(acc,6);
  ctx.beginPath(); ctx.moveTo(-17,26); ctx.lineTo(17,26); ctx.lineTo(11,54); ctx.lineTo(-11,54); ctx.closePath(); ctx.fill();
  ctx.fillStyle='rgba(0,0,0,0.35)'; ctx.fillRect(-13,50,26,4);
  // gear legs + wheels (when down)
  if(opts.gear!==false){ ctx.strokeStyle='#2c2c30'; ctx.lineWidth=4;
    for(const sx of[-1,1]){ ctx.beginPath(); ctx.moveTo(sx*16,34); ctx.lineTo(sx*30,64); ctx.stroke();
      ctx.fillStyle='#17181c'; ctx.beginPath(); ctx.ellipse(sx*31,70,7,10,0,0,7); ctx.fill();
      ctx.fillStyle='#9aa0a6'; ctx.beginPath(); ctx.arc(sx*31,70,3,0,7); ctx.fill(); } }
  // exhaust stubs + nav lights
  ctx.fillStyle='#4a4038'; ctx.fillRect(-29,-64,6,12); ctx.fillRect(23,-64,6,12);
  ctx.fillStyle='#ff4a3c'; ctx.beginPath(); ctx.arc(-196,wy+8,4,0,7); ctx.fill();
  ctx.fillStyle='#3ce06a'; ctx.beginPath(); ctx.arc(196,wy+8,4,0,7); ctx.fill();
  ctx.fillStyle='#fff6da'; ctx.beginPath(); ctx.arc(0,78,3.4,0,7); ctx.fill();
  // damage smoke / fire cues
  if(opts.smoke){ ctx.fillStyle='rgba(50,48,46,0.45)';
    for(let i=0;i<6;i++){ ctx.beginPath(); ctx.arc(10+i*9,-70-i*13,7+i*3.4,0,7); ctx.fill(); } }
  ctx.restore();
}
function wing(ctx,x0,y0,x1,y1,chord){
  ctx.beginPath();
  ctx.moveTo(x0,y0); ctx.lineTo(x1,y1); ctx.lineTo(x1-Math.sign(x1)*8,y1+chord);
  ctx.lineTo(x0+Math.sign(x0)*8,y0+chord); ctx.closePath(); ctx.fill();
}
export function shade(hex,amt){
  const n=parseInt(hex.slice(1),16);
  const r=clamp((n>>16)+amt,0,255), g=clamp((n>>8&255)+amt,0,255), b=clamp((n&255)+amt,0,255);
  return `rgb(${r},${g},${b})`;
}

// ---- cockpit: glareshield, pillars, nose + prop arc, 8 lit gauges ----
export const GAUGE_NAMES=['AIRSPEED','ALTITUDE','HEADING','VERT SPEED','RPM','FUEL','ENGINE','WIND'];
export function drawCockpit(ctx,W,H,st,frame,t){
  const panelY=H*0.60;
  // nose + spinning prop arc ahead
  ctx.save();
  ctx.fillStyle=shade(frame.colour,-18);
  ctx.beginPath(); ctx.moveTo(W*0.425,H*0.66); ctx.quadraticCurveTo(W*0.5,H*0.36,W*0.575,H*0.66);
  ctx.lineTo(W*0.60,H*0.72); ctx.lineTo(W*0.40,H*0.72); ctx.closePath(); ctx.fill();
  ctx.strokeStyle='rgba(30,20,10,0.4)'; ctx.lineWidth=2;
  ctx.beginPath(); ctx.moveTo(W*0.5,H*0.44); ctx.lineTo(W*0.5,H*0.70); ctx.stroke();
  ctx.fillStyle='rgba(240,238,230,0.16)';
  ctx.beginPath(); ctx.ellipse(W*0.5,H*0.47,W*0.155,H*0.20,0,0,7); ctx.fill();
  ctx.strokeStyle='rgba(240,238,230,0.35)'; ctx.lineWidth=3;
  const a=t*38; ctx.beginPath();
  ctx.moveTo(W*0.5-Math.cos(a)*W*0.15,H*0.47-Math.sin(a)*H*0.19);
  ctx.lineTo(W*0.5+Math.cos(a)*W*0.15,H*0.47+Math.sin(a)*H*0.19); ctx.stroke();
  ctx.restore();
  // windshield pillars
  ctx.fillStyle='#23272c';
  ctx.beginPath(); ctx.moveTo(0,H); ctx.lineTo(0,H*0.18); ctx.lineTo(W*0.075,panelY); ctx.lineTo(W*0.10,H); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(W,H); ctx.lineTo(W,H*0.18); ctx.lineTo(W*0.925,panelY); ctx.lineTo(W*0.90,H); ctx.closePath(); ctx.fill();
  // panel
  const pg=ctx.createLinearGradient(0,panelY,0,H);
  pg.addColorStop(0,'#333a41'); pg.addColorStop(0.14,'#242a30'); pg.addColorStop(1,'#14181d');
  ctx.fillStyle=pg; ctx.fillRect(W*0.06,panelY,W*0.88,H-panelY);
  ctx.fillStyle='#0e1114'; ctx.fillRect(W*0.06,panelY,W*0.88,7); // glareshield lip
  ctx.strokeStyle='rgba(255,255,255,0.10)'; ctx.lineWidth=1;
  ctx.strokeRect(W*0.075,panelY+12,W*0.85,H-panelY-22);
  // attitude ball centre-top of panel
  drawAttitude(ctx,W*0.5,panelY+(H-panelY)*0.34,(H-panelY)*0.27,st);
  // 8 gauges: 4 left, 4 right of attitude
  const vals=[
    {v:st.speed,max:200,unit:'kt',txt:Math.round(st.speed)+''},
    {v:st.alt%1000,max:1000,unit:'m',txt:Math.round(st.alt)+''},
    {v:st.hdgDeg,max:360,unit:'deg',txt:String(Math.round(st.hdgDeg)).padStart(3,'0')},
    {v:st.vsi+10,max:20,unit:'m/s',txt:(st.vsi>=0?'+':'')+st.vsi.toFixed(1)},
    {v:st.rpm,max:2700,unit:'rpm',txt:Math.round(st.rpm)+''},
    {v:st.fuel,max:100,unit:'%',txt:Math.round(st.fuel)+'%'},
    {v:st.engine,max:100,unit:'%',txt:Math.round(st.engine)+'%'},
    {v:Math.abs(st.wind)+10,max:30,unit:'kt',txt:Math.round(st.wind)+''},
  ];
  const gy=panelY+(H-panelY)*0.36, gr=(H-panelY)*0.235;
  const xs=[0.135,0.225,0.315,0.395,0.605,0.685,0.775,0.865];
  vals.forEach((g,i)=>drawGauge(ctx,W*xs[i],gy,gr,GAUGE_NAMES[i],g,st));
  // annunciator strip: warnings lit
  const warns=[];
  if(st.stall) warns.push(['STALL','#ff5a3c']);
  if(st.fuel<25) warns.push(['BINGO FUEL','#ffb03a']);
  if(st.terrainWarn) warns.push(['TERRAIN','#ff5a3c']);
  if(st.gear) warns.push(['GEAR DN','#3ce06a']);
  if(st.flaps) warns.push(['FLAPS','#7ac2ff']);
  ctx.font='700 12px system-ui'; ctx.textAlign='center';
  warns.forEach(([txt,col],i)=>{
    const x=W*0.5+(i-(warns.length-1)/2)*118, y=H-16;
    ctx.fillStyle='rgba(10,12,14,0.85)'; ctx.fillRect(x-54,y-13,108,19);
    ctx.strokeStyle=col; ctx.lineWidth=1.4; ctx.strokeRect(x-54,y-13,108,19);
    ctx.fillStyle=col; ctx.fillText(txt,x,y+1);
  });
  // yoke
  ctx.save(); ctx.translate(W*0.5,H*0.965); ctx.rotate(st.bank*0.7);
  ctx.strokeStyle='#101317'; ctx.lineWidth=11; ctx.lineCap='round';
  ctx.beginPath(); ctx.moveTo(-64,-16); ctx.quadraticCurveTo(0,16,64,-16); ctx.stroke();
  ctx.strokeStyle='#3a424b'; ctx.lineWidth=4;
  ctx.beginPath(); ctx.moveTo(-64,-16); ctx.quadraticCurveTo(0,16,64,-16); ctx.stroke();
  ctx.restore();
}
function drawAttitude(ctx,x,y,r,st){
  ctx.save(); ctx.beginPath(); ctx.arc(x,y,r,0,7); ctx.clip();
  ctx.translate(x,y); ctx.rotate(-st.bank);
  const py=clamp(st.pitch*2.2,-1,1)*r*0.8;
  ctx.fillStyle='#5d94b8'; ctx.fillRect(-r*1.6,-r*1.6+py,r*3.2,r*1.6);
  ctx.fillStyle='#7a5c38'; ctx.fillRect(-r*1.6,py,r*3.2,r*1.6);
  ctx.fillStyle='#f4ead2'; ctx.fillRect(-r*1.6,py-1.5,r*3.2,3);
  ctx.restore();
  ctx.strokeStyle='#0c0e11'; ctx.lineWidth=4; ctx.beginPath(); ctx.arc(x,y,r,0,7); ctx.stroke();
  ctx.strokeStyle='#ffd23e'; ctx.lineWidth=3.4; ctx.lineCap='round';
  ctx.beginPath(); ctx.moveTo(x-r*0.55,y); ctx.lineTo(x-r*0.16,y); ctx.lineTo(x,y+r*0.14);
  ctx.lineTo(x+r*0.16,y); ctx.lineTo(x+r*0.55,y); ctx.stroke();
  ctx.fillStyle='#cfe0ea'; ctx.font='600 10px system-ui'; ctx.textAlign='center';
  ctx.fillText('ATTITUDE',x,y+r+14);
}
function drawGauge(ctx,x,y,r,name,g,st){
  const warn=(name==='FUEL'&&st.fuel<25)||(name==='ENGINE'&&st.engine<55);
  ctx.fillStyle='#0d1013'; ctx.beginPath(); ctx.arc(x,y,r,0,7); ctx.fill();
  ctx.strokeStyle=warn?'#ff8a3c':'#4a545e'; ctx.lineWidth=2.4; ctx.stroke();
  // lit dial glow
  const glow=ctx.createRadialGradient(x,y,r*0.1,x,y,r);
  glow.addColorStop(0,'rgba(255,214,140,0.20)'); glow.addColorStop(1,'rgba(255,214,140,0)');
  ctx.fillStyle=glow; ctx.beginPath(); ctx.arc(x,y,r,0,7); ctx.fill();
  for(let i=0;i<=10;i++){ const a=Math.PI*0.75+i/10*Math.PI*1.5;
    ctx.strokeStyle=i>=9?'#ff6a4a':'#cfe0ea'; ctx.lineWidth=i%5===0?2.4:1.2;
    ctx.beginPath();
    ctx.moveTo(x+Math.cos(a)*r*0.78,y+Math.sin(a)*r*0.78);
    ctx.lineTo(x+Math.cos(a)*r*0.92,y+Math.sin(a)*r*0.92); ctx.stroke(); }
  const frac=clamp(g.v/g.max,0,1), a=Math.PI*0.75+frac*Math.PI*1.5;
  ctx.strokeStyle=warn?'#ff8a3c':'#ffd23e'; ctx.lineWidth=3; ctx.lineCap='round';
  ctx.beginPath(); ctx.moveTo(x-Math.cos(a)*r*0.16,y-Math.sin(a)*r*0.16);
  ctx.lineTo(x+Math.cos(a)*r*0.8,y+Math.sin(a)*r*0.8); ctx.stroke();
  ctx.fillStyle='#e8eef2'; ctx.beginPath(); ctx.arc(x,y,r*0.11,0,7); ctx.fill();
  ctx.fillStyle='#9fb4c0'; ctx.font='600 9px system-ui'; ctx.textAlign='center';
  ctx.fillText(name,x,y+r*0.52);
  ctx.fillStyle=warn?'#ffb03a':'#ffe9a8'; ctx.font='700 13px system-ui';
  ctx.fillText(g.txt,x,y+r+15);
}
export { lerp };
