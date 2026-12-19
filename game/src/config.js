// ASH TERRACE — volcanic seed-courier flight game. Static data: airframes,
// 12 sorties, 18 refits, 12 achievements, 6 career ranks, weather events.
export const TITLE = 'ASH TERRACE';
export const SUBTITLE = 'Seed courier of the crater terraces';

export const AIRFRAMES = [
  { id:'terrace-mule', name:'TM-2 Terrace Mule', role:'High-wing seed hauler', cruise:118, stall:52, climb:9.5,
    turn:1.0, fuel:100, hopper:40, armour:1.0, colour:'#d8b13a', accent:'#7a4a21',
    blurb:'Slow, honest, carries a full hopper up the ash slope.' },
  { id:'crater-dart', name:'CD-7 Crater Dart', role:'Low-wing survey dart', cruise:152, stall:64, climb:13.5,
    turn:1.35, fuel:78, hopper:22, armour:0.7, colour:'#c8452c', accent:'#f2e3c9',
    blurb:'Fast and twitchy. Half the seed, twice the nerve.' },
];

// kind: rings | drop | land | pickup | thermal | race | mixed
export const SORTIES = [
  { n:1,  name:'First Furrow',        kind:'rings',   targets:5, wind:2,  gust:1, fuel:1.0, time:'day',  pay:120,
    brief:'Thread 5 survey rings over the lower terraces.' },
  { n:2,  name:'Seed the Dry Plots',  kind:'drop',    targets:4, wind:3,  gust:2, fuel:1.0, time:'day',   pay:150,
    brief:'Drop seed on 4 cracked plots (SPACE over the marker).' },
  { n:3,  name:'Clinic Strip Pickup', kind:'pickup',  targets:3, wind:4,  gust:2, fuel:0.95,time:'day',   pay:170,
    brief:'Low passes over 3 clinic roofs to snatch supply pods.' },
  { n:4,  name:'Katabatic Crosswind', kind:'rings',   targets:6, wind:11, gust:6, fuel:0.95,time:'dusk',  pay:210,
    brief:'Evening slope wind shoves you sideways through 6 rings.' },
  { n:5,  name:'Crater Thermal Survey',kind:'thermal',targets:4, wind:5,  gust:3, fuel:0.9, time:'day',   pay:230,
    brief:'Ride 4 crater thermals — gain height inside each column.' },
  { n:6,  name:'Ashfall Diversion',   kind:'mixed',   targets:5, wind:8,  gust:7, fuel:0.8, time:'ash',   pay:260,
    brief:'Ash squall closing in. Push on or divert — your call.' },
  { n:7,  name:'Night Lantern Run',   kind:'rings',   targets:6, wind:3,  gust:2, fuel:0.9, time:'night', pay:280,
    brief:'Lit rings and a lantern runway after dark.' },
  { n:8,  name:'Heavy Hopper Climb',  kind:'drop',    targets:5, wind:6,  gust:4, fuel:0.85,time:'dawn',  pay:300,
    brief:'Full hopper, thin air: seed 5 high plots without stalling.' },
  { n:9,  name:'Rival at the Ridge',  kind:'race',    targets:6, wind:7,  gust:4, fuel:0.9, time:'day',   pay:340,
    brief:'Beat rival courier Bima through 6 ridge gates.' },
  { n:10, name:'Bingo Fuel',          kind:'mixed',   targets:5, wind:9,  gust:5, fuel:0.45,time:'dusk',  pay:380,
    brief:'Half tanks. Every climb is a decision.' },
  { n:11, name:'Stormwall Survey',    kind:'rings',   targets:7, wind:14, gust:9, fuel:0.85,time:'storm', pay:430,
    brief:'Seven rings along the storm wall. Buffet is guaranteed.' },
  { n:12, name:'Harvest Dawn Final',  kind:'mixed',   targets:8, wind:10, gust:6, fuel:0.8, time:'dawn',  pay:600,
    brief:'Rings, drops and a graded landing to close the season.' },
];

export const REFITS = [
  ['Turbo-normaliser','+climb at altitude',180],['Vortex generators','-6 kt stall speed',140],
  ['Long-range tank','+30% fuel',160],['Wide hopper gate','wider seed spread',120],
  ['Ash filter intake','less engine damage in ash',150],['Heated pitot','true airspeed in storm',110],
  ['Reinforced gear','forgiving landings',130],['Flap gap seals','+lift, slower approach',120],
  ['Lightweight spar','+turn rate',190],['Prop re-pitch','+cruise speed',170],
  ['Ridge radar altimeter','terrain warning earlier',140],['Sealed canopy','less buffet shake',100],
  ['Aux fuel pump','no starvation in steep climbs',110],['Droop wingtips','steadier in gusts',130],
  ['Survey camera pod','photo targets score double',160],['Cargo hook','faster pod pickups',120],
  ['Engine armour plate','damage per-part halved',200],['Night lantern kit','brighter runway lights',90],
].map((r,i)=>({ id:'refit-'+(i+1), name:r[0], effect:r[1], cost:r[2] }));

export const ACHIEVEMENTS = [
  ['First Furrow','Finish sortie 1'],['Seed Sower','10 accurate drops'],['Ring Runner','25 rings threaded'],
  ['Greased It','Land with grade A'],['Bingo Survivor','Land under 10% fuel'],['Storm Rider','Finish sortie 11'],
  ['Thermal Dancer','Gain 300 m in one thermal'],['Rival Beaten','Beat Bima in sortie 9'],
  ['Night Owl','Finish the lantern run'],['Full Hangar','Own 9 refits'],['Both Wings','Fly both airframes'],
  ['Harvest Dawn','Finish all 12 sorties'],
].map((a,i)=>({ id:'ach-'+(i+1), name:a[0], how:a[1] }));

export const RANKS = [
  ['Terrace Hand',0],['Furrow Runner',300],['Slope Pilot',800],['Crater Courier',1500],
  ['Ashline Captain',2400],['Harvest Master',3600],
].map((r,i)=>({ name:r[0], xp:r[1], tier:i+1 }));

export const WEATHER_EVENTS = ['katabatic crosswind','ash squall','crater thermal','gust front','night lanterns','storm wall'];
export const PARTS = ['engine','wing L','wing R','tail','gear','hopper'];
export const CONTROLS = [
  ['W/S or Shift/Ctrl','throttle'],['↑/↓ or mouse Y','pitch'],['A/D or mouse X','bank & turn'],
  ['SPACE','drop seed'],['C','cockpit / chase'],['F','flaps'],['G','gear'],['B','brake'],
  ['Y / N','push on / divert'],['P','pause'],['R','restart sortie'],['H','help'],['M','mute'],
];
