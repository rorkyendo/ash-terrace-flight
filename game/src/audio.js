// Procedural WebAudio: engine, wind, chimes, warnings. No audio files.
export class AudioEngine {
  constructor(){ this.ctx=null; this.muted=false; }
  start(){
    if(this.ctx) { this.ctx.resume(); return; }
    try{
      const C=new (window.AudioContext||window.webkitAudioContext)();
      this.ctx=C; this.master=C.createGain(); this.master.gain.value=0.5;
      this.master.connect(C.destination);
      this.engine=C.createOscillator(); this.engine.type='sawtooth';
      this.engineFilter=C.createBiquadFilter(); this.engineFilter.type='lowpass';
      this.engineFilter.frequency.value=420;
      this.engineGain=C.createGain(); this.engineGain.gain.value=0.0;
      this.engine.connect(this.engineFilter).connect(this.engineGain).connect(this.master);
      this.engine.start();
      const buf=C.createBuffer(1,C.sampleRate*2,C.sampleRate), d=buf.getChannelData(0);
      let last=0; for(let i=0;i<d.length;i++){ const w=Math.random()*2-1; last=(last+0.04*w)/1.04; d[i]=last*3.2; }
      this.wind=C.createBufferSource(); this.wind.buffer=buf; this.wind.loop=true;
      this.windFilter=C.createBiquadFilter(); this.windFilter.type='bandpass';
      this.windFilter.frequency.value=640;
      this.windGain=C.createGain(); this.windGain.gain.value=0.0;
      this.wind.connect(this.windFilter).connect(this.windGain).connect(this.master);
      this.wind.start();
    }catch(e){ /* audio unavailable: game stays silent */ }
  }
  update(throttle,speed,stall){
    if(!this.ctx) return; const t=this.ctx.currentTime;
    this.engine.frequency.setTargetAtTime(52+throttle*86+(stall?Math.sin(t*30)*7:0),t,0.08);
    this.engineGain.gain.setTargetAtTime(this.muted?0:0.05+throttle*0.075,t,0.1);
    this.windGain.gain.setTargetAtTime(this.muted?0:Math.min(0.16,speed/900),t,0.15);
    this.windFilter.frequency.setTargetAtTime(420+speed*3.4,t,0.2);
  }
  tone(freq,dur,type='sine',vol=0.16,slide=0){
    if(!this.ctx||this.muted) return; const C=this.ctx,t=C.currentTime;
    const o=C.createOscillator(),g=C.createGain();
    o.type=type; o.frequency.setValueAtTime(freq,t);
    if(slide) o.frequency.exponentialRampToValueAtTime(Math.max(30,freq+slide),t+dur);
    g.gain.setValueAtTime(vol,t); g.gain.exponentialRampToValueAtTime(0.001,t+dur);
    o.connect(g).connect(this.master); o.start(t); o.stop(t+dur+0.02);
  }
  chime(){ this.tone(880,0.16,'sine',0.14); setTimeout(()=>this.tone(1318,0.22,'sine',0.12),90); }
  drop(){ this.tone(620,0.4,'sine',0.12,-420); }
  thud(){ this.tone(74,0.3,'sine',0.3,-30); }
  warn(){ this.tone(1180,0.12,'square',0.06); }
  fanfare(){ [523,659,784,1046].forEach((f,i)=>setTimeout(()=>this.tone(f,0.34,'triangle',0.15),i*130)); }
}
