import {grandPrixPoint,buildGrandPrixVenue} from './grand-prix.js';
import {buildMcLaren} from './mclaren.js';
import * as THREE from './vendor/three.module.js';

import {createCockpit} from './cockpit.js?v=2';
import {createSkidmarks} from './skidmarks.js?v=2';
import {createRaceAudio} from './race-audio.js?v=3';

const $ = id => document.getElementById(id);
const clamp = THREE.MathUtils.clamp;
const TAU = Math.PI * 2;
const ROAD_HALF = 9.5;
const TOTAL_LAPS = 3;
const colors = {road:0x394743, sand:0xb98561, pine:0x234e43, orange:0xff6837};
const isGrandPrix = new URLSearchParams(location.search).get('track') === 'grand-prix';
const trackName = isGrandPrix ? 'Grand Prix' : 'Canyon Run';
const bestLapKey = isGrandPrix ? 'sunset-grand-prix-best' : 'sunset-circuit-best';
const gridStart = isGrandPrix ? -32 : -12;
const trackLink = $(isGrandPrix ? 'grandPrixLink' : 'canyonLink');
trackLink.setAttribute('aria-current','page');
$('locationName').textContent = $('trackName').textContent = trackName.toUpperCase();
$('trackIndex').textContent = isGrandPrix ? '02 / 02' : '01 / 02';
if(isGrandPrix) {
  $('world').setAttribute('aria-label','Grand Prix race circuit');
  $('introCopy').textContent = 'Race past the grandstands and pit lane.';
  $('condition').textContent = '21°';
}
let renderer;
try {
  renderer = new THREE.WebGLRenderer({canvas:$('world'),antialias:true,powerPreference:'high-performance'});
} catch { $('loadError').classList.remove('hidden'); throw new Error('WebGL unavailable'); }
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.7));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.18;
const scene = new THREE.Scene();
scene.background = new THREE.Color(0xe9b18b);
scene.fog = new THREE.FogExp2(0xd5b28d, .00165);
const camera = new THREE.PerspectiveCamera(56,innerWidth/innerHeight,.3,2400);
const hemi = new THREE.HemisphereLight(0xffe8c4,0x31544a,2.6);scene.add(hemi);
const sunLight = new THREE.DirectionalLight(0xffd0a2,3.4);
sunLight.position.set(-180,260,-230);sunLight.castShadow=true;
sunLight.shadow.mapSize.set(2048,2048);
Object.assign(sunLight.shadow.camera,{left:-120,right:120,top:120,bottom:-120,near:1,far:700});
sunLight.shadow.bias=-.0006;scene.add(sunLight);scene.add(sunLight.target);
const sky = new THREE.Mesh(new THREE.SphereGeometry(2100,32,18),new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,uniforms:{top:{value:new THREE.Color('#709caa')},bottom:{value:new THREE.Color('#efb88c')}},vertexShader:'varying vec3 vPosition; void main(){vPosition=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',fragmentShader:'uniform vec3 top;uniform vec3 bottom;varying vec3 vPosition;void main(){float h=normalize(vPosition).y;gl_FragColor=vec4(mix(bottom,top,smoothstep(-0.05,0.65,h)),1.0);}'}));scene.add(sky);
const sun = new THREE.Mesh(new THREE.SphereGeometry(82,32,16),new THREE.MeshBasicMaterial({color:0xffe0a1,fog:false}));sun.position.set(-550,230,1000);scene.add(sun);
let seed=91277;function random(){seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;}
function material(color,extras={}){return new THREE.MeshStandardMaterial({color,roughness:.9,flatShading:true,...extras});}
const mats = {road:material(colors.road), stripe:material(0xffe5b6),red:material(0xc95d42),ground:material(0xad8960),rock:material(0xad7659),darkrock:material(0x795e4f),trunk:material(0x654e3b),pine:material(0x315b48),pineLight:material(0x4b6c4b),tire:material(0x17282b),rim:material(0xadbfaf),glass:material(0x264b51,{metalness:.3,roughness:.25}),black:material(0x243433),light:material(0xffebaf,{emissive:0xffbe74,emissiveIntensity:.6})};
function box(w,h,d,mat,x=0,y=0,z=0,parent=scene){const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;}
function track(t){if(isGrandPrix)return grandPrixPoint(t);const a=t*TAU;return new THREE.Vector3(190*Math.cos(a)+38*Math.cos(a*2+.45),.12,139*Math.sin(a)+23*Math.sin(a*3-.3));}
function frame(t){const p=track(t);const tangent=track(t+.00015).sub(track(t-.00015)).normalize();const normal=new THREE.Vector3(tangent.z,0,-tangent.x);return {p,tangent,normal};}
const samples=720, lengths=[0];let trackLength=0;for(let i=1;i<=samples;i++){trackLength+=track(i/samples).distanceTo(track((i-1)/samples));lengths.push(trackLength);}
function tAtDistance(distance){const d=((distance%trackLength)+trackLength)%trackLength;let lo=0,hi=samples;while(lo+1<hi){const mid=(lo+hi)>>1;if(lengths[mid]<=d)lo=mid;else hi=mid;}return (lo+(d-lengths[lo])/(lengths[lo+1]-lengths[lo]))/samples;}
function trackAt(distance,lateral=0){const f=frame(tAtDistance(distance));return {...f,p:f.p.addScaledVector(f.normal,lateral)};}
function ribbon(inner,outer,mat,height=.15,start=0,end=1,segments=samples){const pos=[],uv=[],indices=[];for(let i=0;i<=segments;i++){let t=start+(end-start)*i/segments;const f=frame(t);for(const offset of [inner,outer]){const v=f.p.clone().addScaledVector(f.normal,offset);pos.push(v.x,height,v.z);uv.push(i/segments,offset===inner?0:1);}if(i<segments){const n=i*2;indices.push(n,n+2,n+1,n+1,n+2,n+3);}}const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geo.setIndex(indices);geo.computeVertexNormals();const mesh=new THREE.Mesh(geo,mat);mesh.receiveShadow=true;scene.add(mesh);return mesh;}
if(isGrandPrix) {
  mats.road.color.setHex(0x414751); mats.stripe.color.setHex(0xf7f7ef); mats.red.color.setHex(0xd92d40);
  sky.material.uniforms.top.value.set('#498bb3'); sky.material.uniforms.bottom.value.set('#d5e6ed');
  scene.fog.color.setHex(0xc1d3d8); sun.visible=false;
  hemi.color.setHex(0xf2f7ff); sunLight.color.setHex(0xfff2de);
}
ribbon(-13,13,material(isGrandPrix?0x6a9980:0xd3ae7b),.03);ribbon(-ROAD_HALF,ROAD_HALF,mats.road,.16);
for(let i=0;i<240;i++){const s=i/240,e=(i+1)/240;for(const side of [-1,1])ribbon(Math.min(side*9.5,side*10.4),Math.max(side*9.5,side*10.4),i%2?mats.stripe:mats.red,.19,s,e,3);}
if(!isGrandPrix)for(let i=0;i<110;i++)ribbon(-.11,.11,mats.stripe,.18,i/110,(i+.43)/110,3);
ribbon(-9.15,-8.95,mats.stripe,.18);ribbon(8.95,9.15,mats.stripe,.18);
if(isGrandPrix) {
  buildGrandPrixVenue(scene,frame,trackAt);
} else {
// Faceted, vertex-coloured terrain keeps the entire world genuinely three dimensional.
const terrainGeo=new THREE.PlaneGeometry(2400,2400,75,75);terrainGeo.rotateX(-Math.PI/2);const verts=terrainGeo.attributes.position;const terrainColors=[];
for(let i=0;i<verts.count;i++){const x=verts.getX(i),z=verts.getZ(i);const edge=Math.max(0,Math.sqrt(x*x+z*z)-290);verts.setY(i,-.35+Math.min(80,edge*.13)*(random()*.7+.3));const c=new THREE.Color().setHSL(.09+random()*.035,.26+random()*.12,.38+random()*.10);terrainColors.push(c.r,c.g,c.b);}
terrainGeo.setAttribute('color',new THREE.Float32BufferAttribute(terrainColors,3));terrainGeo.computeVertexNormals();const terrain=new THREE.Mesh(terrainGeo,material(0xffffff,{vertexColors:true}));terrain.receiveShadow=true;scene.add(terrain);
const centerIsland = new THREE.Mesh(new THREE.CylinderGeometry(75,95,5,12),material(0x708364));centerIsland.position.set(0,-2.5,0);centerIsland.receiveShadow=true;scene.add(centerIsland);
const pond = new THREE.Mesh(new THREE.CircleGeometry(40,14),material(0x629a91,{metalness:.3,roughness:.35}));pond.rotation.x=-Math.PI/2;pond.position.set(12,.02,-4);pond.scale.set(1.5,.8,1);scene.add(pond);
const nearTrack=(x,z,r=20)=>{for(let i=0;i<120;i++){const p=track(i/120);if((p.x-x)**2+(p.z-z)**2<r*r)return true;}return false;};
const trunkGeo=new THREE.CylinderGeometry(.4,.7,4,5);const treeGeo=new THREE.ConeGeometry(4.7,12,5);const trees=new THREE.InstancedMesh(treeGeo,mats.pine,650);const trunks=new THREE.InstancedMesh(trunkGeo,mats.trunk,650);trees.castShadow=true;trunks.castShadow=true;scene.add(trees,trunks);const dummy=new THREE.Object3D();let ti=0;
for(let i=0;i<1250&&ti<650;i++){const x=(random()-.5)*1050,z=(random()-.5)*900;if(nearTrack(x,z,19)||Math.hypot(x-12,(z+4)*1.5)<73)continue;const s=.55+random()*1.4;const base=Math.max(0,Math.sqrt(x*x+z*z)-290)*.055;dummy.position.set(x,base+6*s,z);dummy.rotation.set(0,random()*TAU,0);dummy.scale.set(s,s,s);dummy.updateMatrix();trees.setMatrixAt(ti,dummy.matrix);trees.setColorAt(ti,new THREE.Color().setHSL(.36+random()*.07,.22,.22+random()*.09));dummy.position.y=base+1.2*s;dummy.updateMatrix();trunks.setMatrixAt(ti,dummy.matrix);ti++;}trees.count=trunks.count=ti;
const rockGeo=new THREE.DodecahedronGeometry(1,0);const rocks=new THREE.InstancedMesh(rockGeo,mats.rock,220);rocks.castShadow=true;rocks.receiveShadow=true;scene.add(rocks);let ri=0;for(let i=0;i<450&&ri<220;i++){let x=(random()-.5)*850,z=(random()-.5)*760;if(nearTrack(x,z,21))continue;const s=1+random()*9;dummy.position.set(x,s*.32-1,z);dummy.scale.set(s,s*(.5+random()),s);dummy.rotation.set(random(),random()*TAU,random()*.3);dummy.updateMatrix();rocks.setMatrixAt(ri++,dummy.matrix);}rocks.count=ri;
for(let i=0;i<42;i++){const a=i/42*TAU,r=600+random()*350,h=100+random()*170;const geo=new THREE.ConeGeometry(100+random()*120,h,4+Math.floor(random()*3));const m=new THREE.Mesh(geo,material(new THREE.Color().setHSL(.07+random()*.04,.23,.43+random()*.13)));m.position.set(Math.cos(a)*r,h*.38,Math.sin(a)*r);m.rotation.y=random()*TAU;scene.add(m);}
// Road furniture, chevrons, flags and a checkerboard gantry.
for(let i=0;i<72;i++){const f=frame(i/72);for(const side of [-1,1]){const p=f.p.clone().addScaledVector(f.normal,12.2*side);const post=box(.3,1.8,.3,mats.stripe,p.x,.8,p.z);box(.34,.38,.34,mats.red,p.x,1.5,p.z);}}
for(let i=0;i<12;i++){const f=frame((i+.3)/12);const side=i%2?1:-1;const p=f.p.clone().addScaledVector(f.normal,15*side);const g=new THREE.Group();g.position.copy(p);g.rotation.y=Math.atan2(f.tangent.x,f.tangent.z);scene.add(g);box(.25,3,.25,mats.black,0,1.5,0,g);box(2.5,1.6,.2,material(0xf1b850),0,3,0,g);for(const dx of [-.5,.5]){const b=box(.22,.9,.24,mats.black,dx,3,.04,g);b.rotation.z=-.5;}}
}
const startDistance=isGrandPrix?0:trackLength*.02;const startFrame=trackAt(startDistance);const gate=new THREE.Group();gate.position.copy(startFrame.p);gate.rotation.y=Math.atan2(startFrame.tangent.x,startFrame.tangent.z);scene.add(gate);for(const x of [-12,12]){box(.65,11,.65,mats.black,x,5.5,0,gate);box(1.8,.6,1.8,mats.red,x,.3,0,gate);}box(25,2.1,.7,mats.black,0,10.5,0,gate);
const bannerCanvas=document.createElement('canvas');bannerCanvas.width=1024;bannerCanvas.height=128;const bc=bannerCanvas.getContext('2d');bc.fillStyle='#1c3532';bc.fillRect(0,0,1024,128);bc.fillStyle='#fff1ce';bc.font='bold 55px sans-serif';bc.textAlign='center';bc.fillText(isGrandPrix?'GRAND PRIX':'SUNSET CIRCUIT',512,84);for(let x=0;x<3;x++)for(let y=0;y<4;y++){bc.fillStyle=(x+y)%2?'#f3dfb7':'#1c3532';bc.fillRect(20+x*24,16+y*24,24,24);bc.fillRect(932+x*24,16+y*24,24,24);}const banner=new THREE.Mesh(new THREE.PlaneGeometry(24,2),new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(bannerCanvas),side:THREE.DoubleSide}));banner.position.set(0,10.5,-.37);banner.rotation.y=Math.PI;gate.add(banner);const reverseBanner=banner.clone();reverseBanner.position.z=.37;reverseBanner.rotation.y=0;gate.add(reverseBanner);
for(let x=0;x<16;x++)for(let z=0;z<3;z++)box(19/16,.025,.65,(x+z)%2?mats.stripe:mats.black,-9.5+(x+.5)*19/16,.09,(z-1)*.65,gate);
const startLights = [];
if(isGrandPrix) {
  box(8,1.6,.55,mats.black,0,8.6,0,gate);
  for(let i=0;i<5;i++) {
    const lamp = new THREE.Mesh(new THREE.CircleGeometry(.48,12),new THREE.MeshBasicMaterial({color:0x472b30}));
    lamp.rotation.y=Math.PI; lamp.position.set((i-2)*1.45,8.6,-.3);
    gate.add(lamp); startLights.push(lamp);
  }
}
// The tire profile has a flat contact face at its lowest point.
const tireRadius = .59;
const tireGeometry = new THREE.CylinderGeometry(tireRadius,tireRadius,.40,16,1,false,Math.PI/16);
tireGeometry.rotateZ(Math.PI/2);
const axleHeight = tireRadius*Math.cos(Math.PI/16);
const hubGeometry = new THREE.CylinderGeometry(.31,.31,.415,8);
hubGeometry.rotateZ(Math.PI/2);
const contactGeometry = new THREE.PlaneGeometry(.71,.98);
contactGeometry.rotateX(-Math.PI/2);
const contactCanvas = document.createElement('canvas');
contactCanvas.width=contactCanvas.height=64;
const ink=contactCanvas.getContext('2d');
const falloff=ink.createRadialGradient(32,32,4,32,32,31);
falloff.addColorStop(0,'rgba(10,12,10,.75)');
falloff.addColorStop(.5,'rgba(10,12,10,.45)');
falloff.addColorStop(1,'rgba(10,12,10,0)');
ink.fillStyle=falloff;
ink.fillRect(0,0,64,64);
const contactMaterial = new THREE.MeshBasicMaterial({
  map:new THREE.CanvasTexture(contactCanvas),transparent:true,depthWrite:false,
  polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2
});

function surfaceHeight(offset) {
  const distance=Math.abs(offset);
  if(distance<=ROAD_HALF) return .16;
  if(distance<=10.4) return .19;
  if(distance<=13) return .03;
  return -.35;
}

function settleCar(vehicle,frame,lane,heading,bodyRoll) {
  vehicle.position.copy(frame.p);
  vehicle.position.y=0;
  vehicle.rotation.y=heading;
  const sin=Math.sin(heading), cos=Math.cos(heading);
  let heightSum=0;
  for(const {axle,contact} of vehicle.userData.wheels) {
    const {x,z}=axle.position;
    const across=(x*cos+z*sin)*frame.normal.x+(z*cos-x*sin)*frame.normal.z;
    const ground=surfaceHeight(lane+across);
    axle.position.y=ground+axleHeight;
    contact.position.y=ground+.005;
    heightSum+=ground;
  }
  vehicle.userData.body.position.y=heightSum/4-.14;
  vehicle.userData.body.rotation.z=bodyRoll;
}
function buildRivalBody(g,paint) {
  box(2.65,.65,4.8,paint,0,.9,0,g);box(2.8,.24,4.6,paint,0,.64,0,g);box(2.15,.65,2.2,paint,0,1.53,-.25,g);const windshield=box(2.05,.53,.12,mats.glass,0,1.55,.87,g);windshield.rotation.x=-.25;box(2.03,.46,.1,mats.glass,0,1.53,-1.37,g);for(const x of [-1.09,1.09])box(.025,.48,1.65,mats.glass,x,1.55,-.22,g);box(2.15,.14,2.1,paint,0,1.91,-.28,g);box(.34,.02,1.3,mats.black,0,1.24,1.55,g);box(2.5,.18,.45,mats.black,0,.6,2.28,g);for(const x of [-.93,.93]){box(.58,.22,.09,mats.light,x,1.02,2.43,g);box(.55,.18,.08,material(0xe74326,{emissive:0xff3010,emissiveIntensity:.5}),x,1.02,-2.43,g);}for(const x of [-.9,.9])box(.12,.5,.12,mats.black,x,1.35,-1.95,g);box(3,.12,.7,paint,0,1.62,-2.1,g);
}

function makeCar(color,player=false) {
  const root=new THREE.Group();
  const g=new THREE.Group();
  root.add(g);
  const paint=material(color,{metalness:.16,roughness:.5});
  if(player) buildMcLaren(g,{paint,glass:mats.glass,carbon:mats.black,headlight:mats.light});
  else buildRivalBody(g,paint);
  const flame=new THREE.Group();for(const x of (player?[-.62,.62]:[-.8,.8])){const mesh=new THREE.Mesh(new THREE.ConeGeometry(.22,2,5),new THREE.MeshBasicMaterial({color:0x8ce9fc}));mesh.rotation.x=-Math.PI/2;mesh.position.set(x,player?.85:.64,player?-3.78:-3.15);flame.add(mesh);}flame.visible=false;g.add(flame);root.userData.flame=flame;
  root.userData.body=g;
  root.userData.wheels=[];
  for(const x of [-1.38,1.38]) {
    for(const z of [-1.5,1.55]) {
      const axle=new THREE.Group();
      axle.position.set(x,0,z);
      const tire=new THREE.Mesh(tireGeometry,mats.tire);
      tire.castShadow=true;
      axle.add(tire);
      const hub=new THREE.Mesh(hubGeometry,mats.rim);
      axle.add(hub);
      const contact=new THREE.Mesh(contactGeometry,contactMaterial);
      contact.position.set(x,0,z);
      root.add(axle,contact);
      root.userData.wheels.push({axle,contact});
    }
  }
  scene.add(root);
  return root;
}
const car=makeCar(0xff7600,true);
const opponents=[{car:makeCar(0xc5dfc8),distance:8,lane:-4.5,speed:43.2},{car:makeCar(0xe6b952),distance:15,lane:3.5,speed:44.8},{car:makeCar(0x547e96),distance:23,lane:-2,speed:46.1}];
const FINISH_COAST_SECONDS = 2.4;
let finishElapsed = 0;
let finishSpeed = 0;
let state='menu',speed=0,progress=gridStart,lateral=2.4,steer=0,drift=0,lateralVelocity=0,nitro=100,time=0,lap=1,lapStart=0,bestRace=Infinity,finishRank=0,countTime=0,cameraMode=0,collisionCooldown=0,toastUntil=0;
const renderCockpit = createCockpit($('cockpit'));
const skidmarks = createSkidmarks(scene);
const raceAudio = createRaceAudio();
let countdownBeat = null;
let goUntil = 0;

const tireSmoke=[];const smokeGeometry=new THREE.IcosahedronGeometry(.28,0);
for(let i=0;i<24;i++){const smoke=new THREE.Mesh(smokeGeometry,new THREE.MeshBasicMaterial({color:0xd6d4bc,transparent:true,opacity:0,depthWrite:false}));smoke.visible=false;scene.add(smoke);tireSmoke.push({mesh:smoke,life:0});}
let smokeClock=0,smokeIndex=0;
function updateDriftSmoke(dt){if(state==='paused')return;for(const p of tireSmoke){p.life=Math.max(0,p.life-dt);p.mesh.visible=p.life>0;if(p.life>0){p.mesh.position.y+=dt*.6;p.mesh.scale.addScalar(dt*1.3);p.mesh.material.opacity=p.life*.33;}}
smokeClock+=dt;if(state!=='racing'||Math.abs(drift)<.2||speed<12||smokeClock<.06)return;smokeClock=0;
const forward=new THREE.Vector3(Math.sin(car.rotation.y),0,Math.cos(car.rotation.y));const side=new THREE.Vector3(forward.z,0,-forward.x);
for(const sign of [-1,1]){const p=tireSmoke[smokeIndex++%tireSmoke.length];p.life=.8;p.mesh.position.copy(car.position).addScaledVector(forward,-1.6).addScaledVector(side,sign*1.3);p.mesh.position.y=.4;p.mesh.scale.setScalar(1);p.mesh.visible=true;}}

let storedBest=0;try{storedBest=Number(localStorage.getItem(bestLapKey))||0;}catch{}
$('best').innerHTML=storedBest?`${storedBest.toFixed(2)} <span>SEC</span>`:'— — <span>SEC</span>';
$('distance').innerHTML=`${(trackLength/1000).toFixed(2)} <span>KM</span>`;
const keys=new Set();
let soundOn=true;
function setSound() {
  soundOn=!soundOn;
  if(soundOn) raceAudio.start();
  raceAudio.mute(!soundOn);
  $('sound').querySelector('span').style.display=soundOn?'none':'';
  $('sound').setAttribute('aria-label',soundOn?'Mute sound':'Unmute sound');
}
function formatTime(t){const m=Math.floor(t/60),s=Math.floor(t%60),ms=Math.floor(t%1*1000);return `${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}.${String(ms).padStart(3,'0')}`;}
function show(id,on=true){$(id).classList.toggle('hidden',!on);}
function toast(msg){$('toast').textContent=msg;$('toast').style.opacity='1';toastUntil=performance.now()+2200;}
function resetRace(){show('finishBanner',false);finishElapsed=0;skidmarks.reset();countdownBeat=null;goUntil=0;raceAudio.stopCue();speed=0;progress=gridStart;lateral=2.4;steer=0;drift=0;lateralVelocity=0;car.userData.flame.visible=false;nitro=100;time=0;lap=1;lapStart=0;bestRace=Infinity;finishRank=0;collisionCooldown=0;keys.clear();opponents.forEach((o,i)=>{o.distance=isGrandPrix?-24+i*8:8+i*8;o.finishTime=null;});}
function startRace(){resetRace();$('pause').setAttribute('aria-label','Pause race');state='countdown';countTime=3;document.body.classList.add('racing');show('intro',false);show('edition',false);show('raceHud');show('speedometer');show('touchControls');show('finish',false);show('pauseModal',false);show('help',false);if(soundOn)raceAudio.start();toast('Get ready for three laps');}
function pauseRace(){if(state==='racing'||state==='countdown'){stateBeforePause=state;state='paused';raceAudio.stopCue();raceAudio.update(false,0,0);keys.clear();show('pauseModal');$('pause').setAttribute('aria-label','Resume race');}else if(state==='paused')resumeRace();}
let stateBeforePause='racing';function resumeRace(){if(state!=='paused')return;state=stateBeforePause;show('pauseModal',false);$('pause').setAttribute('aria-label','Pause race');}
function home(){resetRace();state='menu';document.body.classList.remove('racing');show('finish',false);show('pauseModal',false);show('intro');show('edition');show('raceHud',false);show('speedometer',false);show('touchControls',false);$('countdown').textContent='';}
function finishRace() {
  // Capture the classification before the cars roll beyond the timing line.
  finishRank = 1 + opponents.filter(o => o.finishTime != null || o.distance > progress).length;
  state = 'finishing';
  finishElapsed = 0;
  finishSpeed = speed;
  keys.clear();
  car.userData.flame.visible = false;
  toastUntil = 0;
  show('touchControls', false);
  show('finishBanner');
  $('finishTitle').textContent = finishRank === 1 ? 'You won!' : 'Race complete';
  $('resultPosition').innerHTML = '0' + finishRank + ' <span>/ 04</span>';
  $('resultTime').textContent = 'Race time  ' + formatTime(time);
  $('resultBest').textContent = 'Best lap  ' + formatTime(bestRace);
}

function updateFinishCoast(dt) {
  finishElapsed = Math.min(finishElapsed + dt, FINISH_COAST_SECONDS);
  const remaining = 1 - finishElapsed / FINISH_COAST_SECONDS;
  const previousSpeed = speed;
  speed = finishSpeed * remaining;
  progress += (previousSpeed + speed) * .5 * dt;
  steer = THREE.MathUtils.damp(steer, 0, 5, dt);
  drift = THREE.MathUtils.damp(drift, 0, 5, dt);
  for (const opponent of opponents) opponent.distance += opponent.speed * remaining * dt;
  if (remaining > 0) return;
  state = 'finished';
  show('finishBanner', false);
  show('finish');
  $('finishTitle').focus({preventScroll:true});
}
$('start').onclick=startRace;$('again').onclick=startRace;$('restart').onclick=startRace;$('home').onclick=home;$('pause').onclick=pauseRace;$('resume').onclick=resumeRace;$('sound').onclick=setSound;$('camera').onclick=()=>{cameraMode=1-cameraMode;toast(cameraMode?'Cockpit view':'Chase view');};$('how').onclick=()=>show('help');$('closeHelp').onclick=()=>show('help',false);
const gameScreen = $('game');
const fullscreenButton = $('fullscreen');
const fullscreenElement = () => document.fullscreenElement || document.webkitFullscreenElement;

function syncFullscreenButton() {
  const active = fullscreenElement() === gameScreen;
  const label = active ? 'Exit fullscreen' : 'Enter fullscreen';
  fullscreenButton.classList.toggle('is-fullscreen', active);
  fullscreenButton.setAttribute('aria-label', label);
  fullscreenButton.title = label + ' (F)';
}

async function toggleFullscreen() {
  try {
    if (fullscreenElement() === gameScreen) {
      const exit = document.exitFullscreen || document.webkitExitFullscreen;
      await exit.call(document);
    } else {
      const enter = gameScreen.requestFullscreen || gameScreen.webkitRequestFullscreen;
      if (!enter) {
        toast('This browser does not support fullscreen.');
        return;
      }
      await enter.call(gameScreen);
    }
  } catch {
    toast('Open the game in a separate browser window for fullscreen.');
  }
  syncFullscreenButton();
}

fullscreenButton.addEventListener('click', event => {
  if(event.detail > 0) fullscreenButton.blur();
  toggleFullscreen();
});
document.addEventListener('fullscreenchange', syncFullscreenButton);
document.addEventListener('webkitfullscreenchange', syncFullscreenButton);
syncFullscreenButton();

addEventListener('keydown',e=>{
  if(e.code==='KeyF' && !e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey) {
    e.preventDefault();
    if(!e.repeat) toggleFullscreen();
    return;
  }
  if(e.target.closest?.('.track-picker')) return;
  if(e.target===fullscreenButton && (e.code==='Enter' || e.code==='Space')) return;
  if(e.code==='Escape' && fullscreenElement()===gameScreen) return;
  if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(e.code))e.preventDefault();if(e.repeat)return;if(e.code==='Enter'&&state==='menu'&&$('help').classList.contains('hidden'))startRace();if(e.code==='Escape'){if(!$('help').classList.contains('hidden'))show('help',false);else pauseRace();}if(e.code==='KeyC')$('camera').click();if(e.code==='KeyM')setSound();keys.add(e.code);});addEventListener('keyup',e=>keys.delete(e.code));addEventListener('blur',()=>{keys.clear();if(state==='racing'||state==='countdown')pauseRace();});document.addEventListener('visibilitychange',()=>{if(document.hidden&&(state==='racing'||state==='countdown'))pauseRace();});
for(const b of document.querySelectorAll('[data-key]')){b.addEventListener('pointerdown',e=>{e.preventDefault();b.setPointerCapture(e.pointerId);keys.add(b.dataset.key);b.style.background='#fb754ac9';});const release=()=>{keys.delete(b.dataset.key);b.style.background='';};b.addEventListener('pointerup',release);b.addEventListener('pointercancel',release);b.addEventListener('lostpointercapture',release);}
const pressed=(...codes)=>codes.some(c=>keys.has(c));
const mapCtx=$('map').getContext('2d');
function drawMap(){const c=mapCtx;c.clearRect(0,0,480,280);const mp=p=>({x:240+p.x*.81,y:140+p.z*.7});c.beginPath();for(let i=0;i<=180;i++){let p=mp(track(i/180));if(i===0)c.moveTo(p.x,p.y);else c.lineTo(p.x,p.y);}c.strokeStyle='#bdd0b82b';c.lineWidth=17;c.lineJoin='round';c.stroke();c.strokeStyle='#b9c9ad';c.lineWidth=3;c.stroke();const s=mp(startFrame.p);c.fillStyle='#f0dfb6';c.fillRect(s.x-4,s.y-6,8,12);for(const o of opponents){const p=mp(trackAt(startDistance+o.distance).p);c.beginPath();c.arc(p.x,p.y,4,0,TAU);c.fillStyle='#e1d5b3';c.fill();}const p=mp(trackAt(startDistance+progress).p);c.beginPath();c.arc(p.x,p.y,10,0,TAU);c.fillStyle='#ff71352e';c.fill();c.beginPath();c.arc(p.x,p.y,5.5,0,TAU);c.fillStyle='#ff793f';c.fill();}
function updatePhysics(dt){collisionCooldown=Math.max(0,collisionCooldown-dt);time+=dt;
const throttle=pressed('KeyW','ArrowUp'),brake=pressed('KeyS','ArrowDown');const input=(pressed('KeyD','ArrowRight')?1:0)-(pressed('KeyA','ArrowLeft')?1:0);
const boosting=pressed('Space')&&nitro>0&&throttle&&speed>8;
const offroad=Math.abs(lateral)>ROAD_HALF-1.2;
const drifting=pressed('ShiftLeft','ShiftRight')&&speed>12&&input!==0&&!offroad;
drift=THREE.MathUtils.damp(drift,drifting?input:0,drifting?5:7,dt);
const maxSpeed=offroad?24:boosting?76:59;
if(throttle)speed+=dt*(boosting?23:16);else speed-=dt*4;
if(brake)speed-=dt*34;
if(drifting)speed-=dt*3;
if(speed>maxSpeed)speed-=dt*(offroad?40:16);
speed=clamp(speed,0,boosting?78:76);
steer=THREE.MathUtils.damp(steer,input,9,dt);
// frame.normal points screen-left when looking along the driving direction.
const targetSlide=steer*(2+speed*.16)*Math.min(speed/5,1)*(drifting?1.45:1);
lateralVelocity=THREE.MathUtils.damp(lateralVelocity,targetSlide,drifting?2.8:10,dt);
lateral-=lateralVelocity*dt;
// A little outward pressure rewards lifting off the throttle through sharper corners.
const f=trackAt(startDistance+progress),nf=trackAt(startDistance+progress+5);const cross=f.tangent.z*nf.tangent.x-f.tangent.x*nf.tangent.z;
lateral-=cross*speed*speed*dt*.013;
if(Math.abs(lateral)>16){lateral=clamp(lateral,-16,16);speed*=Math.pow(.3,dt);if(collisionCooldown===0){toast('Return to the track to regain speed');collisionCooldown=2;}}
progress+=speed*dt;
if(boosting) nitro=Math.max(0,nitro-24*dt);
else if(drifting && Math.abs(drift)>.15) nitro=Math.min(100,nitro+10*dt);
car.userData.flame.visible=boosting;car.userData.flame.scale.z=.75+Math.random()*.5;
for(let i=0;i<opponents.length;i++){const o=opponents[i];if(o.distance>=TOTAL_LAPS*trackLength)continue;const wobble=Math.sin(time*.35+i)*1.1;o.distance+=o.speed*(1+.045*Math.sin(time*.6+i))*dt;if(o.distance>=TOTAL_LAPS*trackLength)o.finishTime=time;const delta=o.distance-progress;if(Math.abs(delta)<4.7&&Math.abs(o.lane+wobble-lateral)<2.6&&collisionCooldown===0){speed*=.65;lateral+=lateral>o.lane?1.3:-1.3;collisionCooldown=1.2;toast('Contact! Watch for traffic.');}}
const newLap=Math.max(1,Math.floor(progress/trackLength)+1);
if(newLap>lap){const lapTime=time-lapStart;bestRace=Math.min(bestRace,lapTime);lapStart=time;if(!storedBest||lapTime<storedBest){storedBest=lapTime;try{localStorage.setItem(bestLapKey,String(storedBest));}catch{}$('best').innerHTML=`${storedBest.toFixed(2)} <span>SEC</span>`;}lap=newLap;if(lap>TOTAL_LAPS){finishRace();}else toast(`Lap ${lap} of ${TOTAL_LAPS} · Last lap ${formatTime(lapTime)}`);}
if(offroad&&speed>30)$('speed').style.color='#ffb87b';else $('speed').style.color='';
}
const cameraTarget=new THREE.Vector3(),lookTarget=new THREE.Vector3();let cameraInitialized=false;
function updateScene(dt,now){
if(isGrandPrix) {
  const counting=state==='countdown'||(state==='paused'&&stateBeforePause==='countdown');
  const lit=counting ? Math.min(5,1+Math.floor((3-countTime)*2)) : 0;
  startLights.forEach((lamp,i)=>lamp.material.color.setHex(i<lit?0xff242c:0x472b30));
}
const cockpitView=cameraMode===1 && state!=='menu';
const f=trackAt(startDistance+progress,lateral);const heading=Math.atan2(f.tangent.x,f.tangent.z)-steer*.12-drift*.48;
settleCar(car,f,lateral,heading,steer*speed*.00065);
for(const [index,opponent] of opponents.entries()) {
  const lane=opponent.lane+Math.sin(time*.35+index)*1.1;
  const path=trackAt(startDistance+opponent.distance,lane);
  settleCar(opponent.car,path,lane,Math.atan2(path.tangent.x,path.tangent.z),0);
}
if(state==='menu'){cameraTarget.copy(f.p).addScaledVector(f.tangent,-25).addScaledVector(f.normal,15);cameraTarget.y=11;lookTarget.copy(f.p).addScaledVector(f.tangent,28).addScaledVector(f.normal,-10);lookTarget.y=3;car.visible=true;}
else if(cockpitView){cameraTarget.copy(f.p).addScaledVector(f.tangent,-.25);cameraTarget.y=1.72;lookTarget.copy(f.p).addScaledVector(f.tangent,55).addScaledVector(f.normal,(steer*.12+drift*.48)*30);lookTarget.y=1.72;car.visible=false;}
else{cameraTarget.copy(f.p).addScaledVector(f.tangent,-12.5-speed*.05);cameraTarget.y=6.3+speed*.025;lookTarget.copy(f.p).addScaledVector(f.tangent,18+speed*.18);lookTarget.y=1.5;car.visible=true;}
const factor=cameraInitialized?1-Math.exp(-dt*(state==='menu'?2:7)):1;camera.position.lerp(cameraTarget,factor);camera.lookAt(lookTarget);cameraInitialized=true;
const targetFov=state==='racing'&&car.userData.flame.visible?66:56;camera.fov=THREE.MathUtils.damp(camera.fov,targetFov,3,dt);camera.updateProjectionMatrix();
sunLight.position.copy(f.p).add(new THREE.Vector3(-110,200,-120));sunLight.target.position.copy(f.p);
$('speed').textContent=String(Math.round(speed*3.6)).padStart(3,'0');$('gear').textContent=speed<1?'N':Math.min(6,1+Math.floor(speed/13));$('nitroFill').style.width=`${nitro}%`;$('nitroLabel').textContent=`${Math.round(nitro)}%`;$('timer').textContent=formatTime(time);$('lap').innerHTML=`0${Math.min(TOTAL_LAPS,lap)}<span>/ 03</span>`;const rank=finishRank||1+opponents.filter(o=>o.finishTime!==null&&o.finishTime!==undefined||o.distance>progress).length;$('position').innerHTML=`0${rank}<span>/ 04</span>`;
const sliding=state==='racing' && speed>12 && Math.abs(lateral)<ROAD_HALF-1.6 &&
  pressed('ShiftLeft','ShiftRight') && Math.abs(drift)>.15;
skidmarks.update(car,sliding,time,!cockpitView);
raceAudio.update((state==='racing' || state==='finishing') && soundOn,speed,sliding?Math.abs(drift):0);
show('driftIndicator',state==='racing'&&Math.abs(drift)>.2);renderCockpit(cockpitView, Math.round(speed*3.6), $('gear').textContent,nitro,steer*.65+drift*.25);updateDriftSmoke(dt);
if(now>toastUntil)$('toast').style.opacity='0';drawMap();renderer.render(scene,camera);}
resetRace();
let previous=performance.now();function animate(now){requestAnimationFrame(animate);const dt=Math.min((now-previous)/1000,.05);previous=now;if(state==='countdown'){countTime-=dt;const beat=Math.max(0,Math.ceil(countTime));
if(beat!==countdownBeat) {
  countdownBeat=beat;
  $('countdown').textContent=beat || 'GO!';
  if(soundOn)raceAudio.countdown(beat===0);
}
if(countTime<=0){state='racing';goUntil=.5;toast('W / ↑ Accelerate · Shift to drift · Space to boost');}}if(state==='racing'){const steps=Math.ceil(dt/.016);for(let i=0;i<steps&&state==='racing';i++)updatePhysics(dt/steps);if(goUntil && time>=goUntil){goUntil=0;$('countdown').textContent='';}}else if(state==='finishing'){updateFinishCoast(dt);}updateScene(dt,now);}requestAnimationFrame(animate);
function resize() {
  const {clientWidth: width, clientHeight: height} = gameScreen;
  if (!width || !height) return;
  renderer.setSize(width,height,false);
  camera.aspect=width/height;
  camera.updateProjectionMatrix();
}
new ResizeObserver(resize).observe(gameScreen);
resize();
