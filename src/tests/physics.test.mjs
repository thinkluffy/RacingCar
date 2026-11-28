import {makePaceProfile,resetRival,driveRival} from '../game/rival-ai.js';
import {verifyNordScenery} from './nord-venue.test.mjs';
import {nordPoint,nordBank,nordSamples} from '../game/nordschleife.js';
import {buildParis,parisPoint} from '../game/paris.js';
import {buildCoast,coastPoint} from '../game/coast.js';
import { t } from '../game/i18n.js';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import {alpinePoint} from '../game/alpine.js';
import {grandPrixPoint} from '../game/grand-prix.js';
import * as THREE from '../game/vendor/three.module.js';
// Exercise the actual game update functions without requiring a WebGL renderer.
const source=readFileSync(new URL('../game/game.js',import.meta.url),'utf8');
const extract=(from,to)=>source.slice(source.indexOf(from),source.indexOf(to,source.indexOf(from)));
for (const id of ['canyon','grand-prix','alpine','coast','paris','nordschleife']) verifyCircuit(id);

function verifyCircuit(id) {
const isCoast=id==='coast',isGrandPrix=id==='grand-prix',isAlpine=id==='alpine';
const elements=new Map();
const visible=new Map();
const context=vm.createContext({THREE,Math,console,t,isNord:id==='nordschleife',nordPoint,nordBank,nordSamples,isParis:id==='paris',parisPoint,isCoast,coastPoint,makePaceProfile,resetRival,driveRival,renderBestLap(){},isAlpine,alpinePoint,isGrandPrix,grandPrixPoint,localStorage:{setItem(){}},$:id=>{if(!elements.has(id))elements.set(id,{style:{},textContent:'',innerHTML:'',focus(){}});return elements.get(id);},toast(){},show(id,on=true){visible.set(id,on)}});
vm.runInContext(`
const bestLapKey=isGrandPrix?"sunset-grand-prix-best":"sunset-circuit-best";
const clamp=THREE.MathUtils.clamp, TAU=Math.PI*2, ROAD_HALF=9.5;
${extract('const courses =', 'function courseFromURL')}
const course=courses[${JSON.stringify(id)}];
${extract('function track(t)', 'function ribbon(')}
measureCourse();
let speed=0,progress=-12,lateral=0,steer=0,drift=0,lateralVelocity=0,nitro=100,time=0,lap=1,lapStart=0,bestRace=Infinity,storedBest=0,finishRank=0,collisionCooldown=0,state='racing';
const fieldSize='06';
const FINISH_COAST_SECONDS=2.4;let finishElapsed=0,finishSpeed=0,toastUntil=0;
const keys=new Set();
const car={userData:{boosting:false}};
const opponents=Array.from({length:5},()=>({}));opponents.forEach((o,i)=>resetRival(o,i,(isGrandPrix?-40:8)+i*8));
const pressed=(...codes)=>codes.some(c=>keys.has(c));
${extract('function formatTime(t)', 'function show(')}
${extract('function finishRace(', "$('start').onclick")}
${extract('function updatePhysics(dt)', 'const cameraTarget=')}
`,context);
const run=s=>vm.runInContext(s,context);
const expectedLaps=id==='nordschleife'?1:3;
assert.equal(run('course.laps'),expectedLaps);
if(id==='nordschleife') {
  verifyNordScenery(run('frame'));
  assert(Math.abs(run('trackLength')-20832)<1,'Full T13 lap length in metres');
  const distance=run('Array.from({length:1000},(_,i)=>i*trackLength/1000).find(d=>trackAt(d).bank<-.28)');
  assert(Number.isFinite(distance),'Karussell includes a sustained bank');
  const crossfall=run(`trackAt(${distance},8).p.y-trackAt(${distance},-8).p.y`);
  assert(crossfall < -4.4,'Vehicles and the road use the same banked inner lane');
}
// Compare the full field against the previous constant-pace drivers over the configured race distance.
const timings=run(`(()=>{
  const field=Array.from({length:5},()=>({})),legacy=[{},{},{}],base=[43.2,44.8,46.1];
  field.forEach((o,i)=>resetRival(o,i,(isGrandPrix?-40:8)+i*8));
  legacy.forEach((o,i)=>o.distance=field[i].distance);
  const parked={distance:-1000,lane:0,speed:0},dt=1/60,end=course.laps*trackLength;
  for(let tick=1;tick<Math.max(18000,course.laps*trackLength/36*60);tick++){
    const clock=tick*dt;
    field.forEach(o=>{if(o.finishTime!=null)return;driveRival(o,field,parked,paceAt,dt);if(o.distance>=end)o.finishTime=clock;});
    legacy.forEach((o,i)=>{if(o.finishTime!=null)return;o.distance+=base[i]*(1+.045*Math.sin(clock*.6+i))*dt;if(o.distance>=end)o.finishTime=clock;});
    if(legacy.every(o=>o.finishTime)&&field.every(o=>o.finishTime))break;
  }
  return field.map((o,i)=>[legacy[i]?.finishTime??null,o.finishTime]);
})()`);
console.log(id,`${expectedLaps}-lap rival times (before / after)`,timings.map(pair=>pair.filter(n=>n!=null).map(n=>n.toFixed(1)).join('/')).join(', '));
for(const [oldTime,newTime] of timings)assert(newTime>0 && (oldTime===null || newTime<oldTime*.98),'All five rivals finish and the original three retain their pace');
// Keep traffic out of the control checks so contact cannot mask the boost gain.
run('opponents.forEach(o=>o.distance+=trackLength/2)');
run("keys.add('KeyW'); for(let i=0;i<120;i++)updatePhysics(1/60)");assert(run('speed')>20,'Throttle accelerates');
const baseline=run('lateral');
run("keys.clear();keys.add('ArrowRight');for(let i=0;i<20;i++)updatePhysics(1/60)");assert(run('lateral')<baseline,'Right input moves toward screen-right (negative track normal)');
const afterRight=run('lateral');
run("keys.clear();keys.add('ArrowLeft');for(let i=0;i<40;i++)updatePhysics(1/60)");assert(run('lateral')>afterRight,'Left input moves toward screen-left');
const preBoostSpeed=run('speed');
run("lateral=0;keys.clear();keys.add('KeyW');keys.add('Space');for(let i=0;i<90;i++)updatePhysics(1/60)");assert(run('nitro')<70,'Boost consumes nitro');assert(isAlpine ? run('speed')>preBoostSpeed+23 : run('speed')>55,'Boost increases speed');
assert.equal(run('car.userData.boosting'),true,'Spray starts with active nitro');
const afterBoost=run('nitro');
run("keys.clear();keys.add('KeyS');for(let i=0;i<180;i++)updatePhysics(1/60)");assert.equal(run('speed'),0,'Braking stops car');assert.equal(run('nitro'),afterBoost,'Braking does not charge nitro');
run("speed=59;lateral=14;keys.clear();keys.add('KeyW');for(let i=0;i<60;i++)updatePhysics(1/60)");assert(run('speed')<40,'Off-road slows car');

assert.equal(run('car.userData.boosting'),false,'Spray stops after boost is released');
run("speed=40;nitro=0;keys.clear();keys.add('KeyW');keys.add('Space');updatePhysics(1/60)");
assert.equal(run('car.userData.boosting'),false,'An empty tank cannot produce a jet');

// Drift is distinct from nitro and releases back to normal grip.
run("speed=38;lateral=0;steer=0;drift=0;lateralVelocity=0;nitro=50;progress=(isCoast||isParis)?0:300;keys.clear();keys.add('ShiftLeft');keys.add('ArrowRight');for(let i=0;i<20;i++)updatePhysics(1/60)");
assert(run('drift')>.5,'Shift plus right steering engages drift');assert(run('nitro')>50,'Drift restores nitro');assert(run('lateral')<0,'Drift preserves right steering direction');
const afterDrift=run('nitro');
run("keys.clear();for(let i=0;i<60;i++)updatePhysics(1/60)");assert.equal(run('nitro'),afterDrift,'Coasting does not charge nitro');assert(Math.abs(run('drift'))<.01,'Releasing Shift recovers grip');
run("speed=38;lateral=0;steer=0;drift=0;lateralVelocity=0;keys.clear();keys.add('ShiftRight');keys.add('ArrowLeft');for(let i=0;i<20;i++)updatePhysics(1/60)");assert(run('drift')<-.5,'Right Shift supports left drift');assert(run('lateral')>0,'Left drift preserves direction');
run("speed=30;lateral=0;steer=0;drift=0;lateralVelocity=0;keys.clear();keys.add('KeyW');keys.add('Space');updatePhysics(1/60)");assert(run('speed')>30,'Space boosts without braking');

run(`progress=-12;lateral=0;speed=0;time=0;lap=1;lapStart=0;state='racing';
for(let i=0;i<Math.max(16000,course.laps*trackLength/32*60)&&state==='racing';i++){
keys.clear();keys.add('KeyW');
if(lateral>0.15)keys.add('ArrowRight');else if(lateral<-.15)keys.add('ArrowLeft');
updatePhysics(1/60);
}`);
assert.equal(run('state'),'finishing','The final lap starts the finish coast');
const atLine=run('({time,progress,speed,finishRank,bestRace})');
const finishDistance=expectedLaps*run('trackLength');
assert(atLine.progress>=finishDistance && atLine.progress<finishDistance+2,'Finish on the configured lap');
assert.equal(visible.get('finishBanner'),true);
run('for(let i=0;i<60;i++)updateFinishCoast(1/60)');
assert.notEqual(visible.get('finish'),true,'Results should wait while the car coasts');
assert(run('speed')<atLine.speed && run('progress')>atLine.progress,'Car rolls forward and slows');
run('for(let i=0;i<100 && state==="finishing";i++)updateFinishCoast(1/60)');
assert.equal(run('state'),'finished');
assert.equal(visible.get('finish'),true);
assert.equal(visible.get('finishBanner'),false);
for(const key of ['time','finishRank','bestRace']) assert.equal(run(key),atLine[key]);
assert(run('bestRace')>0&&Number.isFinite(run('bestRace')),'Lap time recorded');assert(run('finishRank')>=1&&run('finishRank')<=6,'Valid ranking');
run("state='racing';progress=course.laps*trackLength+.3;opponents[0].finishTime=1;opponents[0].distance=course.laps*trackLength+.01;opponents.slice(1).forEach(o=>{o.distance=0;o.finishTime=null;});finishRace()");assert.equal(run('finishRank'),2,'An already-finished rival stays ahead');
run("opponents.forEach(o=>o.finishTime=time-1);finishRace()");
assert.equal(run('finishRank'),6,'All five rivals can finish ahead of the player');
// A rival crossing before the player must brake independently, including across substeps.
run(`opponents.forEach((o,i)=>resetRival(o,i,0));time=80;progress=0;
  opponents[0].distance=course.laps*trackLength-.4;opponents[0].speed=55;updatePhysics(1/60);`);
const crossing=run('({...opponents[0]})');
assert(crossing.finishTime>80 && crossing.finishTime<run('time'));
run('for(let i=0;i<30;i++)updatePhysics(1/60)');
assert(run('opponents[0].distance')>crossing.distance+10);
assert(run('opponents[0].speed')<crossing.speed && run('opponents[0].speed')>0);
// A trailing rival can still cross after the player's results are visible.
run(`finishRace();opponents[1].distance=course.laps*trackLength-220;opponents[1].speed=50;
  for(let i=0;i<540;i++)updateFinishCoast(1/60);`);
assert.equal(run('state'),'finished');
assert(run('opponents[1].finishTime')>run('time+FINISH_COAST_SECONDS'));
assert.equal(run('opponents[0].finishTime'),crossing.finishTime);
for(const i of [0,1]){
  const rival=run(`opponents[${i}]`);
  assert.equal(rival.speed,0);
  assert(Math.abs(rival.distance-run('course.laps*trackLength')-rival.finishSpeed*1.2)<1e-6);
}
assert.equal(run('finishRank'),2);
const parked=run('opponents[0].distance');run('updateFinishCoast(.05)');
assert.equal(run('opponents[0].distance'),parked);
// Both cars cross in one simulation step; the player's earlier crossing wins.
run(`state='racing';lap=course.laps;time=100;speed=55;lateral=0;progress=course.laps*trackLength-.1;
  opponents.forEach((o,i)=>resetRival(o,i,0));opponents[0].distance=course.laps*trackLength-.6;
  opponents[0].speed=56;keys.clear();updatePhysics(1/60);`);
assert.equal(run('finishRank'),1);
assert(run('opponents[0].finishTime')<run('time'));
console.log(id,'PASS: acceleration, both steering directions, drift and release, Space nitro, brake, off-road, finish distance, lap timing and independent rival finish coasts.');
}

// The venue and route must agree even when a new street replaces an old one.
const parisVenue=new THREE.Group();
buildParis(parisVenue,false);
const roadSamples=Array.from({length:960},(_,i)=>parisPoint(i/960));
for(const p of roadSamples) {
  if(Math.abs(p.z)<42) assert(Math.min(Math.abs(p.x+172),Math.abs(p.x-171))+13<15.5,
    'The Paris shoulders must fit between the bridge parapets');
}
const matrix=new THREE.Matrix4(), bounds=new THREE.Box3();
for(const mesh of parisVenue.children.filter(child=>child.isInstancedMesh)) {
  mesh.geometry.computeBoundingBox();
  for(let i=0;i<mesh.count;i++) {
    mesh.getMatrixAt(i,matrix);
    bounds.copy(mesh.geometry.boundingBox).applyMatrix4(matrix);
    if(bounds.max.y<.1 || bounds.min.y>2.3) continue;
    for(const p of roadSamples) {
      const dx=Math.max(0,bounds.min.x-p.x,p.x-bounds.max.x);
      const dz=Math.max(0,bounds.min.z-p.z,p.z-bounds.max.z);
      assert(dx*dx+dz*dz>9.5**2,'Paris street furniture must clear the full racing surface');
    }
  }
}

// Check the horizontal footprint of each tilted trunk and each rotated frond.
const coastVenue=new THREE.Group();
buildCoast(coastVenue);
coastVenue.updateMatrixWorld(true);
const coastSegments=Array.from({length:720},(_,i)=>new THREE.Line3(coastPoint(i/720),coastPoint((i+1)/720)));
const vertex=new THREE.Vector3(),centre=new THREE.Vector3(),nearestPoint=new THREE.Vector3();
let coastPalmParts=0;
for(const mesh of coastVenue.children) {
  if(!mesh.isInstancedMesh && mesh.geometry?.parameters?.radiusTop!==.39) continue;
  for(let i=0;i<(mesh.isInstancedMesh?mesh.count:1);i++) {
    if(mesh.isInstancedMesh) {
      mesh.getMatrixAt(i,matrix);
      matrix.premultiply(mesh.matrixWorld);
    } else matrix.copy(mesh.matrixWorld);
    centre.setFromMatrixPosition(matrix);
    centre.y=coastSegments[0].start.y;
    let radius=0;
    const vertices=mesh.geometry.attributes.position;
    for(let j=0;j<vertices.count;j++) {
      vertex.fromBufferAttribute(vertices,j).applyMatrix4(matrix);
      radius=Math.max(radius,Math.hypot(vertex.x-centre.x,vertex.z-centre.z));
    }
    for(const segment of coastSegments) {
      segment.closestPointToPoint(centre,true,nearestPoint);
      assert(centre.distanceTo(nearestPoint)>13+radius,'Coral Coast palm overlaps the road or shoulder at '+centre.toArray());
    }
    coastPalmParts++;
  }
}
assert.equal(coastPalmParts,12*(1+8),'Check all twelve trunks and their fronds');
