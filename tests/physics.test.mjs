import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import {grandPrixPoint} from '../dist/grand-prix.js';
import * as THREE from '../dist/vendor/three.module.js';
// Exercise the actual game update functions without requiring a WebGL renderer.
const source=readFileSync(new URL('../dist/game.js',import.meta.url),'utf8');
const extract=(from,to)=>source.slice(source.indexOf(from),source.indexOf(to,source.indexOf(from)));
for (const isGrandPrix of [false,true]) verifyCircuit(isGrandPrix);

function verifyCircuit(isGrandPrix) {
const elements=new Map();
const visible=new Map();
const context=vm.createContext({THREE,Math,console,isGrandPrix,grandPrixPoint,localStorage:{setItem(){}},$:id=>{if(!elements.has(id))elements.set(id,{style:{},textContent:'',innerHTML:'',focus(){}});return elements.get(id);},toast(){},show(id,on=true){visible.set(id,on)}});
vm.runInContext(`
const bestLapKey=isGrandPrix?"sunset-grand-prix-best":"sunset-circuit-best";
const clamp=THREE.MathUtils.clamp, TAU=Math.PI*2, ROAD_HALF=9.5, TOTAL_LAPS=3;
${extract('function track(t)', 'function ribbon(')}
${extract('const startDistance=', 'const startFrame=')}
let speed=0,progress=-12,lateral=0,steer=0,drift=0,lateralVelocity=0,nitro=100,time=0,lap=1,lapStart=0,bestRace=Infinity,storedBest=0,finishRank=0,collisionCooldown=0,state='racing';
const FINISH_COAST_SECONDS=2.4;let finishElapsed=0,finishSpeed=0,toastUntil=0;
const keys=new Set();
const car={userData:{flame:{visible:false,scale:{z:1}}}};
const opponents=[{distance:8,lane:-4.5,speed:43.2,finishTime:null},{distance:16,lane:3.5,speed:44.8,finishTime:null},{distance:24,lane:-2,speed:46.1,finishTime:null}];
const pressed=(...codes)=>codes.some(c=>keys.has(c));
${extract('function formatTime(t)', 'function show(')}
${extract('function finishRace()', "$('start').onclick")}
${extract('function updatePhysics(dt)', 'const cameraTarget=')}
`,context);
const run=s=>vm.runInContext(s,context);
run("keys.add('KeyW'); for(let i=0;i<120;i++)updatePhysics(1/60)");assert(run('speed')>20,'Throttle accelerates');
const baseline=run('lateral');
run("keys.clear();keys.add('ArrowRight');for(let i=0;i<20;i++)updatePhysics(1/60)");assert(run('lateral')<baseline,'Right input moves toward screen-right (negative track normal)');
const afterRight=run('lateral');
run("keys.clear();keys.add('ArrowLeft');for(let i=0;i<40;i++)updatePhysics(1/60)");assert(run('lateral')>afterRight,'Left input moves toward screen-left');
run("lateral=0;keys.clear();keys.add('KeyW');keys.add('Space');for(let i=0;i<90;i++)updatePhysics(1/60)");assert(run('nitro')<70,'Boost consumes nitro');assert(run('speed')>55,'Boost increases speed');
const afterBoost=run('nitro');
run("keys.clear();keys.add('KeyS');for(let i=0;i<180;i++)updatePhysics(1/60)");assert.equal(run('speed'),0,'Braking stops car');assert.equal(run('nitro'),afterBoost,'Braking does not charge nitro');
run("speed=59;lateral=14;keys.clear();keys.add('KeyW');for(let i=0;i<60;i++)updatePhysics(1/60)");assert(run('speed')<40,'Off-road slows car');

// Drift is distinct from nitro and releases back to normal grip.
run("speed=38;lateral=0;steer=0;drift=0;lateralVelocity=0;nitro=50;progress=300;keys.clear();keys.add('ShiftLeft');keys.add('ArrowRight');for(let i=0;i<20;i++)updatePhysics(1/60)");
assert(run('drift')>.5,'Shift plus right steering engages drift');assert(run('nitro')>50,'Drift restores nitro');assert(run('lateral')<0,'Drift preserves right steering direction');
const afterDrift=run('nitro');
run("keys.clear();for(let i=0;i<60;i++)updatePhysics(1/60)");assert.equal(run('nitro'),afterDrift,'Coasting does not charge nitro');assert(Math.abs(run('drift'))<.01,'Releasing Shift recovers grip');
run("speed=38;lateral=0;steer=0;drift=0;lateralVelocity=0;keys.clear();keys.add('ShiftRight');keys.add('ArrowLeft');for(let i=0;i<20;i++)updatePhysics(1/60)");assert(run('drift')<-.5,'Right Shift supports left drift');assert(run('lateral')>0,'Left drift preserves direction');
run("speed=30;lateral=0;steer=0;drift=0;lateralVelocity=0;keys.clear();keys.add('KeyW');keys.add('Space');updatePhysics(1/60)");assert(run('speed')>30,'Space boosts without braking');

run(`progress=-12;lateral=0;speed=0;time=0;lap=1;lapStart=0;state='racing';
for(let i=0;i<16000&&state==='racing';i++){
keys.clear();keys.add('KeyW');
if(lateral>0.15)keys.add('ArrowRight');else if(lateral<-.15)keys.add('ArrowLeft');
updatePhysics(1/60);
}`);
assert.equal(run('state'),'finishing','Three laps start the finish coast');
const atLine=run('({time,progress,speed,finishRank,bestRace})');
assert.equal(visible.get('finishBanner'),true);
run('for(let i=0;i<60;i++)updateFinishCoast(1/60)');
assert.notEqual(visible.get('finish'),true,'Results should wait while the car coasts');
assert(run('speed')<atLine.speed && run('progress')>atLine.progress,'Car rolls forward and slows');
run('for(let i=0;i<100 && state==="finishing";i++)updateFinishCoast(1/60)');
assert.equal(run('state'),'finished');
assert.equal(visible.get('finish'),true);
assert.equal(visible.get('finishBanner'),false);
for(const key of ['time','finishRank','bestRace']) assert.equal(run(key),atLine[key]);
assert(run('bestRace')>0&&Number.isFinite(run('bestRace')),'Lap time recorded');assert(run('finishRank')>=1&&run('finishRank')<=4,'Valid ranking');
run("state='racing';progress=trackLength*3+.3;opponents[0].finishTime=1;opponents[0].distance=trackLength*3+.01;opponents[1].distance=0;opponents[2].distance=0;opponents[1].finishTime=null;opponents[2].finishTime=null;finishRace()");assert.equal(run('finishRank'),2,'An already-finished rival stays ahead');
console.log(isGrandPrix?'Grand Prix':'Canyon Run','PASS: acceleration, both steering directions, drift and release, Space nitro, brake, off-road, three-lap finish, lap timing and finished-rival ranking.');
}
