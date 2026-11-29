import {createNitroBlur} from './nitro-blur.js';
import {suzukaPoint,suzukaSamples,buildSuzukaVenue} from './suzuka.js';
import {nordPoint,nordBank,nordSamples,buildNordVenue} from './nordschleife.js';
import {parisPoint,buildParis,lightParisRoad} from './paris.js';
import {coastPoint,buildCoast} from './coast.js';
import {makePaceProfile,resetRival,driveRival} from './rival-ai.js';
import {initLanguage,onLanguageChange,t} from './i18n.js?v=2';
import {alpinePoint,buildAlpineVenue} from './alpine.js';
import {buildFerrari,buildPorsche,buildLamborghini,buildAstonMartin,buildAudi} from './rivals.js';
import {grandPrixPoint,buildGrandPrixVenue} from './grand-prix.js?v=3';
import {buildMcLaren,createNitroJets} from './mclaren.js';
import * as THREE from './vendor/three.module.js';

import {createCockpit} from './cockpit.js?v=4';
import {createSkidmarks} from './skidmarks.js?v=3';
import {createEngineState} from './engine-state.js';
import {createRaceAudio} from './race-audio.js?v=9';

initLanguage();
const $ = id => document.getElementById(id);
const clamp = THREE.MathUtils.clamp;
const TAU = Math.PI * 2;
const ROAD_HALF = 9.5;
const colors = {road:0x394743, sand:0xb98561, pine:0x234e43, orange:0xff6837};
const courses = {
  canyon: {name:'Canyon Run',link:'canyonLink',laps:3,index:'01',best:'sunset-circuit-best',temperature:'24°',intro:'Race the canyon at sunset.'},
  'grand-prix': {name:'Grand Prix',link:'grandPrixLink',laps:3,index:'02',best:'sunset-grand-prix-best',temperature:'21°',intro:'Race past the grandstands and pit lane.'},
  coast: {name:'Coral Coast',link:'coastLink',laps:3,index:'04',best:'sunset-coast-best',temperature:'27°',intro:'Follow the shoreline past the lighthouse.'},
  paris: {name:'Paris Riverside',link:'parisLink',laps:3,index:'05',best:'sunset-paris-street-best',temperature:'20°',intro:'Cross the Seine beneath the Eiffel Tower.'},
  suzuka: {name:'Suzuka',link:'suzukaLink',laps:3,index:'07',best:'sunset-suzuka-best',temperature:'22°',intro:'Thread the Esses and cross the figure-eight bridge.'},
  nordschleife: {name:'Nordschleife',link:'nordLink',laps:1,index:'06',best:'sunset-nordschleife-best',temperature:'16°',intro:'Race the full northern loop through the Eifel forest.'},
  alpine: {name:'Alpine Pass',link:'alpineLink',laps:3,index:'03',best:'sunset-alpine-best',temperature:'8°',intro:'Climb the switchbacks and race down the valley.'}
};
function courseFromURL(url) {
  const id=url.searchParams.get('track');
  return Object.hasOwn(courses,id)?courses[id]:courses.canyon;
}
let parisNight=false;
let course,isGrandPrix,isCoast,isAlpine,isParis,isNord,isSuzuka,bestLapKey,gridStart;
function renderCourseInfo() {
  const name=t(course.name);
  $('courseLaps').textContent=t(course.laps===1?'1 lap':'3 laps');
  $('guideGoal').textContent=t(course.laps===1?'Beat five rivals over one lap.':'Beat five rivals over three laps.');
  $('locationName').textContent=$('trackName').textContent=name.toUpperCase();
  $('introCopy').textContent=t(parisNight?'Race the illuminated banks of the Seine.':course.intro);
  const timeButton=$('parisTime');
  timeButton.hidden=!isParis;
  const credit=$('trackCredit');
  credit.hidden=!(isNord||isSuzuka);
  if(!credit.hidden) credit.href=isSuzuka?'./data/suzuka.json':'./data/nordschleife.json';
  timeButton.textContent=(parisNight?'☾ ':'☀ ')+t(parisNight?'Night':'Day');
  timeButton.setAttribute('aria-label',t(parisNight?'Switch to daylight':'Switch to night'));
  timeButton.title=timeButton.getAttribute('aria-label');
  $('world').setAttribute('aria-label',t('{course} race circuit',{course:name}));
  $('trackIndex').textContent=course.index+' / '+String(Object.keys(courses).length).padStart(2,'0');
  $('condition').textContent=course.temperature;
  $('distance').innerHTML=`${(trackLength/1000).toFixed(2)} <span>${t('KM')}</span>`;
  renderBestLap();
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
const applyNitroBlur=createNitroBlur(renderer);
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
const venue=new THREE.Group();
scene.add(venue);
function box(w,h,d,mat,x=0,y=0,z=0,parent=venue){const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;}
function track(t){if(isSuzuka)return suzukaPoint(t);if(isNord)return nordPoint(t);if(isParis)return parisPoint(t);if(isCoast)return coastPoint(t);if(isAlpine)return alpinePoint(t);if(isGrandPrix)return grandPrixPoint(t);const a=t*TAU;return new THREE.Vector3(190*Math.cos(a)+38*Math.cos(a*2+.45),.12,139*Math.sin(a)+23*Math.sin(a*3-.3));}
function frame(t){const p=track(t);const tangent=track(t+.00015).sub(track(t-.00015)).normalize();const normal=new THREE.Vector3(tangent.z,0,-tangent.x).normalize();return {p,tangent,normal,bank:isNord?nordBank(t):0};}
let samples=720;
const routePoints=[];
const lengths=new Float64Array(nordSamples+1);
let trackLength,startDistance,startFrame,paceAt,shoulderWidth;
function measureCourse() {
  samples=isNord?nordSamples:isSuzuka?suzukaSamples:720;
  let last=track(0);
  routePoints.length=samples+1;
  routePoints[0]=last;
  for(let i=1;i<=samples;i++) {
    const point=track(i/samples);
    routePoints[i]=point;
    lengths[i]=lengths[i-1]+point.distanceTo(last);
    last=point;
  }
  trackLength=lengths[samples];
  startDistance=(isNord||isGrandPrix||isSuzuka)?0:trackLength*.02;
  startFrame=trackAt(startDistance);
  paceAt=makePaceProfile(trackLength,startDistance,trackAt,isParis?45:48);
}
function tAtDistance(distance){const d=((distance%trackLength)+trackLength)%trackLength;let lo=0,hi=samples;while(lo+1<hi){const mid=(lo+hi)>>1;if(lengths[mid]<=d)lo=mid;else hi=mid;}return (lo+(d-lengths[lo])/(lengths[lo+1]-lengths[lo]))/samples;}
function trackAt(distance,lateral=0){const f=frame(tAtDistance(distance));f.p.addScaledVector(f.normal,lateral);f.p.y+=lateral*f.bank;return f;}
const playerPosition=new THREE.Vector3();
let playerHeading=0,atTrackEdge=false;
function placePlayerOnGrid() {
  const f=trackAt(startDistance+progress,lateral);
  atTrackEdge=false;
  playerPosition.copy(f.p);
  playerHeading=Math.atan2(f.tangent.x,f.tangent.z);
}

// Project world motion onto nearby road segments for timing, elevation and collisions.
// Restricting the search to the current stretch prevents shortcuts across hairpins.
function movePlayer(distance,heading) {
  const x=playerPosition.x+Math.sin(heading)*distance;
  const z=playerPosition.z+Math.cos(heading)*distance;
  const current=startDistance+progress;
  const first=Math.floor(tAtDistance(current-24)*samples);
  let last=Math.floor(tAtDistance(current+24)*samples);
  if(last<first) last+=samples;
  let nearest=Infinity,along=0,across=0;
  for(let segment=first;segment<=last;segment++) {
    const i=segment%samples,a=routePoints[i],b=routePoints[i+1];
    const dx=b.x-a.x,dz=b.z-a.z,lengthSquared=dx*dx+dz*dz;
    if(lengthSquared===0) continue;
    const u=clamp(((x-a.x)*dx+(z-a.z)*dz)/lengthSquared,0,1);
    const ox=x-(a.x+dx*u),oz=z-(a.z+dz*u),squared=ox*ox+oz*oz;
    if(squared>=nearest) continue;
    nearest=squared;
    along=lengths[i]+u*(lengths[i+1]-lengths[i]);
    across=Math.sign(ox*dz-oz*dx)*Math.sqrt(squared);
  }
  if(Math.abs(across)>16 && Math.abs(across)>Math.abs(lateral)) {
    atTrackEdge=true;
    speed=0;
    if(collisionCooldown===0){toast('Return to the track to regain speed');collisionCooldown=2;}
    return;
  }
  progress+=THREE.MathUtils.euclideanModulo(along-current+trackLength/2,trackLength)-trackLength/2;
  if(distance>0) atTrackEdge=false;
  lateral=across;
  playerPosition.x=x;
  playerPosition.z=z;
}
function ribbon(inner,outer,mat,height=.15,start=0,end=1,segments=samples){const pos=[],uv=[],indices=[];for(let i=0;i<=segments;i++){let t=start+(end-start)*i/segments;const f=frame(t);for(const offset of [inner,outer]){const v=f.p.clone().addScaledVector(f.normal,offset);pos.push(v.x,v.y-.12+height+offset*f.bank,v.z);uv.push(i/segments,offset===inner?0:1);}if(i<segments){const n=i*2;indices.push(n,n+2,n+1,n+1,n+2,n+3);}}const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geo.setIndex(indices);geo.computeVertexNormals();const mesh=new THREE.Mesh(geo,mat);mesh.receiveShadow=true;venue.add(mesh);return mesh;}
let animateCoast,illuminateParis;
const startLights=[];
const sharedMaterials=new Set(Object.values(mats));
function clearVenue() {
  animateCoast=null;illuminateParis=null;
  const geometry=new Set(),materials=new Set(),textures=new Set();
  venue.traverse(part=>{
    if(part.geometry) geometry.add(part.geometry);
    if(part.isInstancedMesh) part.dispose();
    if(part.material && !sharedMaterials.has(part.material)) materials.add(part.material);
  });
  for(const item of materials) {
    if(item.map) textures.add(item.map);
    if(item.lightMap) textures.add(item.lightMap);
    item.dispose();
  }
  for(const item of geometry) item.dispose();
  for(const item of textures) item.dispose();
  venue.clear();
  startLights.length=0;
}
function buildVenue() {
  seed=91277;sky.position.set(0,0,0);
  sky.material.uniforms.top.value.set('#709caa');sky.material.uniforms.bottom.value.set('#efb88c');
  scene.fog.color.setHex(0xd5b28d);scene.fog.density=.00165;sun.visible=true;
  hemi.intensity=2.6;sunLight.intensity=3.4;hemi.groundColor.setHex(0x31544a);
  hemi.color.setHex(0xffe8c4);sunLight.color.setHex(0xffd0a2);
  mats.road.color.setHex(colors.road);mats.stripe.color.setHex(0xffe5b6);mats.red.color.setHex(0xc95d42);
  if(isGrandPrix || isSuzuka) {
    mats.road.color.setHex(0x414751); mats.stripe.color.setHex(0xf7f7ef); mats.red.color.setHex(0xd92d40);
    sky.material.uniforms.top.value.set('#498bb3'); sky.material.uniforms.bottom.value.set('#d5e6ed');
    scene.fog.color.setHex(0xc1d3d8); sun.visible=false;
    hemi.color.setHex(0xf2f7ff); sunLight.color.setHex(0xfff2de);
  }
  shoulderWidth=isAlpine?18:13;
  ribbon(-shoulderWidth,shoulderWidth,material(isNord||isSuzuka?0x627948:isGrandPrix?0x6a9980:0xd3ae7b),.03);
  const road=ribbon(-ROAD_HALF,ROAD_HALF,parisNight?material(0x545867):mats.road,.16);
  if(parisNight) lightParisRoad(road);
  if(!isNord && !isSuzuka)for(let i=0;i<240;i++){const s=i/240,e=(i+1)/240;for(const side of [-1,1])ribbon(Math.min(side*9.5,side*10.4),Math.max(side*9.5,side*10.4),i%2?mats.stripe:mats.red,.19,s,e,3);}
  if(!isGrandPrix && !isNord && !isSuzuka)for(let i=0;i<110;i++)ribbon(-.11,.11,mats.stripe,.18,i/110,(i+.43)/110,3);
  ribbon(-9.15,-8.95,mats.stripe,.18);ribbon(8.95,9.15,mats.stripe,.18);
  if(isParis) {
    sky.material.uniforms.top.value.set(0x82a2be); sky.material.uniforms.bottom.value.set(0xf5d7c2);
    scene.fog.color.setHex(0xe1cfc4); scene.fog.density=.0018;
    mats.road.color.setHex(0x4f5056);
    if(parisNight) {
      sky.material.uniforms.top.value.set(0x314367);sky.material.uniforms.bottom.value.set(0x7887a1);
      scene.fog.color.setHex(0x303e59);scene.fog.density=.0024;sun.visible=false;
      hemi.color.setHex(0xa8bfe6);hemi.groundColor.setHex(0x434965);hemi.intensity=.72;
      sunLight.color.setHex(0xb4c7ec);sunLight.intensity=.58;
    }
    illuminateParis=buildParis(venue,parisNight);
  } else if(isSuzuka) {
    scene.fog.density=.00115;
    buildSuzukaVenue(venue,frame);
  } else if(isNord) {
    sky.material.uniforms.top.value.set(0x7392aa);sky.material.uniforms.bottom.value.set(0xdce5de);
    scene.fog.color.setHex(0xc2d1cb);scene.fog.density=.0018;sun.visible=false;
    mats.road.color.setHex(0x474a4b);mats.stripe.color.setHex(0xf4f2e6);
    hemi.color.setHex(0xe5efef);sunLight.color.setHex(0xffefd3);
    buildNordVenue(venue,frame);
  } else if(isCoast) {
    scene.fog.color.setHex(0xc0e2df);scene.fog.density=.0011;
    sky.material.uniforms.top.value.set(0x5aafda);sky.material.uniforms.bottom.value.set(0xc5ebe6);
    hemi.color.setHex(0xfff5d9);sunLight.color.setHex(0xffefcd);
    animateCoast=buildCoast(venue);
  } else if(isAlpine) {
    scene.fog.color.setHex(0xbacbdb); scene.fog.density=.00155;
    sky.material.uniforms.top.value.set(0x457899); sky.material.uniforms.bottom.value.set(0xc9d8e0);
    hemi.color.setHex(0xe3f1ff); sunLight.color.setHex(0xffedce); sun.visible=false;
    buildAlpineVenue(venue,frame);
  } else if(isGrandPrix) {
    buildGrandPrixVenue(venue,frame,trackAt);
  } else {
  // Faceted, vertex-coloured terrain keeps the entire world genuinely three dimensional.
  const terrainGeo=new THREE.PlaneGeometry(2400,2400,75,75);terrainGeo.rotateX(-Math.PI/2);const verts=terrainGeo.attributes.position;const terrainColors=[];
  for(let i=0;i<verts.count;i++){const x=verts.getX(i),z=verts.getZ(i);const edge=Math.max(0,Math.sqrt(x*x+z*z)-290);verts.setY(i,-.35+Math.min(80,edge*.13)*(random()*.7+.3));const c=new THREE.Color().setHSL(.09+random()*.035,.26+random()*.12,.38+random()*.10);terrainColors.push(c.r,c.g,c.b);}
  terrainGeo.setAttribute('color',new THREE.Float32BufferAttribute(terrainColors,3));terrainGeo.computeVertexNormals();const terrain=new THREE.Mesh(terrainGeo,material(0xffffff,{vertexColors:true}));terrain.receiveShadow=true;venue.add(terrain);
  const centerIsland = new THREE.Mesh(new THREE.CylinderGeometry(75,95,5,12),material(0x708364));centerIsland.position.set(0,-2.5,0);centerIsland.receiveShadow=true;venue.add(centerIsland);
  const pond = new THREE.Mesh(new THREE.CircleGeometry(40,14),material(0x629a91,{metalness:.3,roughness:.35}));pond.rotation.x=-Math.PI/2;pond.position.set(12,.02,-4);pond.scale.set(1.5,.8,1);venue.add(pond);
  const nearTrack=(x,z,r=20)=>{for(let i=0;i<120;i++){const p=track(i/120);if((p.x-x)**2+(p.z-z)**2<r*r)return true;}return false;};
  const trunkGeo=new THREE.CylinderGeometry(.4,.7,4,5);const treeGeo=new THREE.ConeGeometry(4.7,12,5);const trees=new THREE.InstancedMesh(treeGeo,mats.pine,650);const trunks=new THREE.InstancedMesh(trunkGeo,mats.trunk,650);trees.castShadow=true;trunks.castShadow=true;venue.add(trees,trunks);const dummy=new THREE.Object3D();let ti=0;
  for(let i=0;i<1250&&ti<650;i++){const x=(random()-.5)*1050,z=(random()-.5)*900;if(nearTrack(x,z,19)||Math.hypot(x-12,(z+4)*1.5)<73)continue;const s=.55+random()*1.4;const base=Math.max(0,Math.sqrt(x*x+z*z)-290)*.055;dummy.position.set(x,base+6*s,z);dummy.rotation.set(0,random()*TAU,0);dummy.scale.set(s,s,s);dummy.updateMatrix();trees.setMatrixAt(ti,dummy.matrix);trees.setColorAt(ti,new THREE.Color().setHSL(.36+random()*.07,.22,.22+random()*.09));dummy.position.y=base+1.2*s;dummy.updateMatrix();trunks.setMatrixAt(ti,dummy.matrix);ti++;}trees.count=trunks.count=ti;
  const rockGeo=new THREE.DodecahedronGeometry(1,0);const rocks=new THREE.InstancedMesh(rockGeo,mats.rock,220);rocks.castShadow=true;rocks.receiveShadow=true;venue.add(rocks);let ri=0;for(let i=0;i<450&&ri<220;i++){let x=(random()-.5)*850,z=(random()-.5)*760;if(nearTrack(x,z,21))continue;const s=1+random()*9;dummy.position.set(x,s*.32-1,z);dummy.scale.set(s,s*(.5+random()),s);dummy.rotation.set(random(),random()*TAU,random()*.3);dummy.updateMatrix();rocks.setMatrixAt(ri++,dummy.matrix);}rocks.count=ri;
  for(let i=0;i<42;i++){const a=i/42*TAU,r=600+random()*350,h=100+random()*170;const geo=new THREE.ConeGeometry(100+random()*120,h,4+Math.floor(random()*3));const m=new THREE.Mesh(geo,material(new THREE.Color().setHSL(.07+random()*.04,.23,.43+random()*.13)));m.position.set(Math.cos(a)*r,h*.38,Math.sin(a)*r);m.rotation.y=random()*TAU;venue.add(m);}
  // Road furniture, chevrons, flags and a checkerboard gantry.
  for(let i=0;i<72;i++){const f=frame(i/72);for(const side of [-1,1]){const p=f.p.clone().addScaledVector(f.normal,12.2*side);const post=box(.3,1.8,.3,mats.stripe,p.x,.8,p.z);box(.34,.38,.34,mats.red,p.x,1.5,p.z);}}
  for(let i=0;i<12;i++){const f=frame((i+.3)/12);const side=i%2?1:-1;const p=f.p.clone().addScaledVector(f.normal,15*side);const g=new THREE.Group();g.position.copy(p);g.rotation.y=Math.atan2(f.tangent.x,f.tangent.z);venue.add(g);box(.25,3,.25,mats.black,0,1.5,0,g);box(2.5,1.6,.2,material(0xf1b850),0,3,0,g);for(const dx of [-.5,.5]){const b=box(.22,.9,.24,mats.black,dx,3,.04,g);b.rotation.z=-.5;}}
  }
  const gate=new THREE.Group();gate.position.copy(startFrame.p);gate.rotation.y=Math.atan2(startFrame.tangent.x,startFrame.tangent.z);gate.rotation.order="YXZ";gate.rotation.x=-Math.asin(startFrame.tangent.y);venue.add(gate);for(const x of [-12,12]){box(.65,11,.65,mats.black,x,5.5,0,gate);box(1.8,.6,1.8,mats.red,x,.3,0,gate);}box(25,2.1,.7,mats.black,0,10.5,0,gate);
  const bannerCanvas=document.createElement('canvas');bannerCanvas.width=1024;bannerCanvas.height=128;const bc=bannerCanvas.getContext('2d');bc.fillStyle='#1c3532';bc.fillRect(0,0,1024,128);bc.fillStyle='#fff1ce';bc.font='bold 55px sans-serif';bc.textAlign='center';for(let x=0;x<3;x++)for(let y=0;y<4;y++){bc.fillStyle=(x+y)%2?'#f3dfb7':'#1c3532';bc.fillRect(20+x*24,16+y*24,24,24);bc.fillRect(932+x*24,16+y*24,24,24);}const banner=new THREE.Mesh(new THREE.PlaneGeometry(24,2),new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(bannerCanvas),side:THREE.DoubleSide}));banner.position.set(0,10.5,-.37);banner.rotation.y=Math.PI;gate.add(banner);const reverseBanner=banner.clone();reverseBanner.position.z=.37;reverseBanner.rotation.y=0;gate.add(reverseBanner);
  banner.material.map.addEventListener('dispose',onLanguageChange(()=>{
    bc.fillStyle='#1c3532';bc.fillRect(100,0,824,128);
    bc.fillStyle='#fff1ce';bc.fillText(t(course===courses.canyon?'Sunset Circuit':course.name).toUpperCase(),512,84);
    banner.material.map.needsUpdate=true;
  }));
  for(let x=0;x<16;x++)for(let z=0;z<3;z++)box(19/16,.025,.65,(x+z)%2?mats.stripe:mats.black,-9.5+(x+.5)*19/16,.09,(z-1)*.65,gate);

  if(isGrandPrix) {
    box(8,1.6,.55,mats.black,0,8.6,0,gate);
    for(let i=0;i<5;i++) {
      const lamp = new THREE.Mesh(new THREE.CircleGeometry(.48,12),new THREE.MeshBasicMaterial({color:0x472b30}));
      lamp.rotation.y=Math.PI; lamp.position.set((i-2)*1.45,8.6,-.3);
      gate.add(lamp); startLights.push(lamp);
    }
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
  if(distance<=shoulderWidth) return .03;
  return -.35;
}

function settleCar(vehicle,frame,lane,heading,bodyRoll) {
  vehicle.position.copy(frame.p);
  vehicle.position.y-=.12;
  vehicle.rotation.y=heading;
  const sin=Math.sin(heading), cos=Math.cos(heading);
  const tangent=frame.tangent;
  const slope=tangent.y/(tangent.x*tangent.x+tangent.z*tangent.z);
  vehicle.rotation.order='YXZ';
  vehicle.rotation.x=-Math.atan(slope*(tangent.x*sin+tangent.z*cos));
  vehicle.rotation.z=Math.atan(slope*(tangent.x*cos-tangent.z*sin)+frame.bank*(cos*frame.normal.x-sin*frame.normal.z));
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
function makeCar(color,buildBody) {
  const root=new THREE.Group();
  const g=new THREE.Group();
  root.add(g);
  const paint=material(color,{metalness:.16,roughness:.5});
  buildBody(g,{paint,glass:mats.glass,carbon:mats.black,headlight:mats.light});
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
const car=makeCar(0xff7600,buildMcLaren);
const animateJets=createNitroJets(car.userData.body);
const reducedMotion=window.matchMedia('(prefers-reduced-motion: reduce)');
let boostStrength=0;
const opponents=[makeCar(0xc51a26,buildFerrari),makeCar(0xc7d6db,buildPorsche),
  makeCar(0x88c817,buildLamborghini),makeCar(0x00695c,buildAstonMartin),makeCar(0x2879cf,buildAudi)].map(car=>({car}));
const fieldSize=String(opponents.length+1).padStart(2,'0');
const FINISH_COAST_SECONDS = 2.4;
let finishElapsed = 0;
let finishSpeed = 0;
let state='menu',speed=0,progress=0,lateral=2.4,steer=0,drift=0,nitro=100,time=0,lap=1,lapStart=0,bestRace=Infinity,finishRank=0,countTime=0,cameraMode=0,collisionCooldown=0,toastUntil=0;
const renderCockpit = createCockpit($('cockpit'));
const skidmarks = createSkidmarks(scene);
const raceAudio = createRaceAudio();
const updateEngine=createEngineState();
let countdownBeat = null;
let goUntil = 0;

const tireSmoke=[];const smokeGeometry=new THREE.IcosahedronGeometry(.28,0);
for(let i=0;i<24;i++){const smoke=new THREE.Mesh(smokeGeometry,new THREE.MeshBasicMaterial({color:0xd6d4bc,transparent:true,opacity:0,depthWrite:false}));smoke.visible=false;scene.add(smoke);tireSmoke.push({mesh:smoke,life:0});}
let smokeClock=0,smokeIndex=0;
function updateDriftSmoke(dt){if(state==='paused')return;for(const p of tireSmoke){p.life=Math.max(0,p.life-dt);p.mesh.visible=p.life>0;if(p.life>0){p.mesh.position.y+=dt*.6;p.mesh.scale.addScalar(dt*1.3);p.mesh.material.opacity=p.life*.33;}}
smokeClock+=dt;if(state!=='racing'||Math.abs(drift)<.2||speed<12||smokeClock<.06)return;smokeClock=0;
const forward=new THREE.Vector3(Math.sin(car.rotation.y),0,Math.cos(car.rotation.y));const side=new THREE.Vector3(forward.z,0,-forward.x);
for(const sign of [-1,1]){const p=tireSmoke[smokeIndex++%tireSmoke.length];p.life=.8;p.mesh.position.copy(car.position).addScaledVector(forward,-1.6).addScaledVector(side,sign*1.3);p.mesh.position.y+=.4+1.6*Math.sin(car.rotation.x);p.mesh.scale.setScalar(1);p.mesh.visible=true;}}

let storedBest=0;
function renderBestLap() {
  $('best').innerHTML=`${storedBest?storedBest.toFixed(2):'— —'} <span>${t('SEC')}</span>`;
}
const keys=new Set();
let soundOn=true;
function syncMenuMusic() {
  const playing=state==='menu' && soundOn && !document.hidden;
  if(playing) raceAudio.start();
  // Carry the music under the first two countdown beats and leave the start signal clear.
  const starting=state==='countdown' && soundOn && !document.hidden;
  raceAudio.menu(playing,starting?2.2:.12);
}
// Browsers with autoplay restrictions unlock the same context on the first menu gesture.
addEventListener('pointerup',syncMenuMusic);
addEventListener('keydown',syncMenuMusic);
document.addEventListener('visibilitychange',syncMenuMusic);
function syncSoundLabel() {
  const label=t(soundOn?'Mute sound':'Unmute sound');
  $('sound').setAttribute('aria-label',label); $('sound').title=label+' (M)';
}
function syncPauseLabel() {
  const label=t(state==='paused'?'Resume race':'Pause race');
  $('pause').setAttribute('aria-label',label); $('pause').title=label+' (Esc)';
}
function setSound() {
  soundOn=!soundOn;
  if(soundOn && state!=='menu') raceAudio.start();
  raceAudio.mute(!soundOn);
  syncMenuMusic();
  $('sound').querySelector('span').style.display=soundOn?'none':'';
  syncSoundLabel();
}
function formatTime(t){const m=Math.floor(t/60),s=Math.floor(t%60),ms=Math.floor(t%1*1000);return `${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}.${String(ms).padStart(3,'0')}`;}
function show(id,on=true){$(id).classList.toggle('hidden',!on);}
let lastToast;
function toast(msg,values){lastToast=[msg,values];$('toast').textContent=t(msg,values);$('toast').style.opacity='1';toastUntil=performance.now()+2200;}
function resetRace(){show('finishBanner',false);finishElapsed=0;skidmarks.reset();countdownBeat=null;goUntil=0;raceAudio.stopCue();speed=0;progress=gridStart;lateral=2.4;steer=0;drift=0;placePlayerOnGrid();car.userData.boosting=false;nitro=100;time=0;lap=1;lapStart=0;bestRace=Infinity;finishRank=0;collisionCooldown=0;keys.clear();opponents.forEach((o,i)=>resetRival(o,i,((isGrandPrix||isNord||isSuzuka)?gridStart+8:8)+i*8));}
function startRace(){resetRace();state='countdown';syncMenuMusic();syncPauseLabel();countTime=3;document.body.classList.add('racing');show('intro',false);show('edition',false);show('raceHud');show('speedometer');show('touchControls');show('finish',false);show('pauseModal',false);show('help',false);if(soundOn)raceAudio.start();toast(course.laps===1?'Get ready for one lap':'Get ready for three laps');}
function pauseRace(){if(state==='racing'||state==='countdown'){stateBeforePause=state;state='paused';syncMenuMusic();raceAudio.stopCue();raceAudio.update(false,0,0,false,updateEngine(speed,false,false,false,0));keys.clear();show('pauseModal');syncPauseLabel();$('resume').focus({preventScroll:true});}else if(state==='paused')resumeRace();}
let stateBeforePause='racing';function resumeRace(){if(state!=='paused')return;state=stateBeforePause;show('pauseModal',false);syncPauseLabel();}
function home() {
  const returning=state!=='menu';
  resetRace();
  state='menu';
  syncMenuMusic();
  document.body.classList.remove('racing');
  for(const id of ['finish','pauseModal','help','raceHud','speedometer','touchControls','driftIndicator']) show(id,false);
  show('intro');
  show('edition');
  $('countdown').textContent='';
  lastToast=null;
  toastUntil=0;
  $('toast').style.opacity='0';
  for(const puff of tireSmoke){puff.life=0;puff.mesh.visible=false;}
  cameraInitialized=false;
  syncPauseLabel();
  if(returning) $('start').focus({preventScroll:true});
}
function finishRace(crossingTime=time) {
  // Capture the classification before the cars roll beyond the timing line.
  finishRank = 1 + opponents.filter(o => o.finishTime != null && o.finishTime <= crossingTime).length;
  state = 'finishing';
  finishElapsed = 0;
  finishSpeed = speed;
  keys.clear();
  car.userData.boosting = false;
  toastUntil = 0;
  show('touchControls', false);
  show('finishBanner');
  renderResults();
}

function renderResults() {
  $('finishTitle').textContent = t(finishRank === 1 ? 'You won!' : 'Race complete');
  $('resultPosition').innerHTML = '0' + finishRank + ' <span>/ '+fieldSize+'</span>';
  $('resultTime').textContent = t('Race time') + '  ' + formatTime(time);
  $('resultBest').textContent = t('Best lap') + '  ' + formatTime(bestRace);
}

function updateOpponents(dt,clock) {
  const line=course.laps*trackLength;
  const player={lane:lateral,distance:progress,speed,finishTime:state==='racing'?null:time};
  for(const rival of opponents) {
    if(rival.finishTime==null) {
      const previous=rival.distance;
      driveRival(rival,opponents,player,paceAt,dt);
      if(rival.distance>=line) {
        const fraction=(line-previous)/(rival.distance-previous);
        rival.finishTime=clock-dt+dt*fraction;
        rival.finishSpeed=rival.speed;
      } else if(state==='racing' && collisionCooldown===0 &&
                Math.abs(rival.distance-progress)<4.7 && Math.abs(rival.lane-lateral)<2.6) {
        speed*=.65;
        const nudge=lateral>rival.lane?1.3:-1.3;
        playerPosition.addScaledVector(trackAt(startDistance+progress).normal,nudge);
        lateral+=nudge;
        collisionCooldown=1.2;
        toast('Contact! Watch for traffic.');
      }
    }
    if(rival.finishTime!=null && rival.speed>0) {
      const elapsed=clamp(clock-rival.finishTime,0,FINISH_COAST_SECONDS);
      rival.speed=rival.finishSpeed*(1-elapsed/FINISH_COAST_SECONDS);
      rival.distance=line+(rival.finishSpeed+rival.speed)*.5*elapsed;
    }
  }
}

function updateFinishCoast(dt) {
  finishElapsed+=dt;
  updateOpponents(dt,time+finishElapsed);
  if(state==='finished') return;
  const remaining=Math.max(0,1-finishElapsed/FINISH_COAST_SECONDS);
  const previousSpeed = speed;
  speed = finishSpeed * remaining;
  movePlayer((previousSpeed+speed)*.5*dt,playerHeading);
  steer = THREE.MathUtils.damp(steer, 0, 5, dt);
  drift = THREE.MathUtils.damp(drift, 0, 5, dt);
  if (remaining > 0) return;
  state = 'finished';
  show('finishBanner', false);
  show('finish');
  $('finishTitle').focus({preventScroll:true});
}
$('start').onclick=startRace;$('again').onclick=startRace;$('restart').onclick=startRace;$('home').onclick=home;$('leaveRace').onclick=home;$('pause').onclick=pauseRace;$('resume').onclick=resumeRace;$('sound').onclick=setSound;$('camera').onclick=()=>{cameraMode=1-cameraMode;toast(cameraMode?'Cockpit view':'Chase view');};$('how').onclick=()=>show('help');$('closeHelp').onclick=()=>show('help',false);
const gameScreen = $('game');
const fullscreenButton = $('fullscreen');
const fullscreenElement = () => document.fullscreenElement || document.webkitFullscreenElement;
let cursorIdleTimer;

function showMovingCursor(event) {
  if (event.pointerType !== 'mouse' || fullscreenElement() !== gameScreen) return;
  gameScreen.classList.remove('cursor-hidden');
  clearTimeout(cursorIdleTimer);
  cursorIdleTimer = setTimeout(() => {
    if (fullscreenElement() === gameScreen) gameScreen.classList.add('cursor-hidden');
  }, 1500);
}
gameScreen.addEventListener('pointermove', showMovingCursor);

function onFullscreenChange() {
  clearTimeout(cursorIdleTimer);
  gameScreen.classList.toggle('cursor-hidden', fullscreenElement() === gameScreen);
  syncFullscreenButton();
}

function syncFullscreenButton() {
  const active = fullscreenElement() === gameScreen;
  const label = t(active ? 'Exit fullscreen' : 'Enter fullscreen');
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
document.addEventListener('fullscreenchange', onFullscreenChange);
document.addEventListener('webkitfullscreenchange', onFullscreenChange);
onLanguageChange(()=>{
  syncFullscreenButton();syncPauseLabel();syncSoundLabel();
  $('camera').title=t('Switch camera')+' (C)';
  if(lastToast) $('toast').textContent=t(...lastToast);
  if(goUntil) $('countdown').textContent=t('GO!');
  if(state==='finishing'||state==='finished') renderResults();
});

addEventListener('keydown',e=>{
  if(e.code==='KeyF' && !e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey) {
    e.preventDefault();
    if(!e.repeat) toggleFullscreen();
    return;
  }
  if(e.target.closest?.('.track-picker') || (e.target===$('language') && ['Enter','Space'].includes(e.code))) return;
  if((e.code==='Enter'||e.code==='Space') &&
    (e.target===fullscreenButton||e.target.closest?.('#pauseModal button')||(state==='menu'&&e.target===$('start')))) return;
  if(e.code==='Escape' && fullscreenElement()===gameScreen) return;
  if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(e.code))e.preventDefault();if(e.repeat)return;if(e.code==='Enter'&&state==='menu'&&$('help').classList.contains('hidden'))startRace();if(e.code==='Escape'){if(!$('help').classList.contains('hidden'))show('help',false);else pauseRace();}if(e.code==='KeyC')$('camera').click();if(e.code==='KeyM')setSound();keys.add(e.code);});addEventListener('keyup',e=>keys.delete(e.code));addEventListener('blur',()=>{keys.clear();if(state==='racing'||state==='countdown')pauseRace();});document.addEventListener('visibilitychange',()=>{if(document.hidden&&(state==='racing'||state==='countdown'))pauseRace();});
for(const b of document.querySelectorAll('[data-key]')){b.addEventListener('pointerdown',e=>{e.preventDefault();b.setPointerCapture(e.pointerId);keys.add(b.dataset.key);b.style.background='#fb754ac9';});const release=()=>{keys.delete(b.dataset.key);b.style.background='';};b.addEventListener('pointerup',release);b.addEventListener('pointercancel',release);b.addEventListener('lostpointercapture',release);}
const pressed=(...codes)=>codes.some(c=>keys.has(c));
const mapCtx=$('map').getContext('2d');
let mapOutline,mapPoint;
function prepareMap() {
  const count=isNord||isSuzuka?600:180;
  const points=Array.from({length:count},(_,i)=>track(i/count));
  if(isNord||isSuzuka) {
    const bounds=new THREE.Box3().setFromPoints(points);
    const center=bounds.getCenter(new THREE.Vector3());
    const scale=Math.min(448/(bounds.max.x-bounds.min.x),248/(bounds.max.z-bounds.min.z));
    mapPoint=p=>({x:240+(p.x-center.x)*scale,y:140+(p.z-center.z)*scale});
  } else mapPoint=p=>({x:240+p.x*.81,y:140+p.z*.7});
  mapOutline=new Path2D();
  points.forEach((point,i)=>{const p=mapPoint(point);if(i)mapOutline.lineTo(p.x,p.y);else mapOutline.moveTo(p.x,p.y);});
  mapOutline.closePath();
}
function drawMap(){const c=mapCtx,mp=mapPoint;c.clearRect(0,0,480,280);c.strokeStyle='#bdd0b82b';c.lineWidth=17;c.lineJoin='round';c.stroke(mapOutline);c.strokeStyle='#b9c9ad';c.lineWidth=3;c.stroke(mapOutline);const s=mp(startFrame.p);c.fillStyle='#f0dfb6';c.fillRect(s.x-4,s.y-6,8,12);for(const o of opponents){const p=mp(trackAt(startDistance+o.distance).p);c.beginPath();c.arc(p.x,p.y,4,0,TAU);c.fillStyle='#e1d5b3';c.fill();}const p=mp(playerPosition);c.beginPath();c.arc(p.x,p.y,10,0,TAU);c.fillStyle='#ff71352e';c.fill();c.beginPath();c.arc(p.x,p.y,5.5,0,TAU);c.fillStyle='#ff793f';c.fill();}
function updatePhysics(dt){collisionCooldown=Math.max(0,collisionCooldown-dt);time+=dt;
const throttle=pressed('KeyW','ArrowUp'),brake=pressed('KeyS','ArrowDown');const input=(pressed('KeyD','ArrowRight')?1:0)-(pressed('KeyA','ArrowLeft')?1:0);
const roadFrame=trackAt(startDistance+progress);
const boosting=pressed('Space')&&nitro>0&&throttle&&speed>8;
const offroad=Math.abs(lateral)>ROAD_HALF-1.2;
const drifting=pressed('ShiftLeft','ShiftRight')&&speed>12&&input!==0&&!offroad;
drift=THREE.MathUtils.damp(drift,drifting?input:0,drifting?5:7,dt);
const maxSpeed=offroad?24:boosting?76:59;
if(throttle)speed+=dt*(boosting?23:16);else speed-=dt*4;
const slopeAlongHeading=roadFrame.tangent.y*(Math.sin(playerHeading)*roadFrame.tangent.x+Math.cos(playerHeading)*roadFrame.tangent.z);
speed-=dt*9.81*slopeAlongHeading;
if(brake)speed-=dt*34;
if(drifting)speed-=dt*3;
if(speed>maxSpeed)speed-=dt*(offroad?40:16);
speed=clamp(speed,0,boosting?78:76);
// Positive yaw points screen-left. Releasing steering holds the current world heading.
steer=input===0?0:THREE.MathUtils.damp(steer,input,12,dt);
// At the boundary, throttle and steering together let the driver turn back onto the road.
const steeringSpeed=atTrackEdge && throttle?Math.max(5,speed):speed;
const turnRate=Math.min(steeringSpeed*.17,2.35)/(1+steeringSpeed*.007);
playerHeading-=steer*turnRate*(drifting?1.35:1)*dt;
const travelHeading=playerHeading+(drifting?drift*.24:0);
const previousProgress=progress;
movePlayer(speed*dt,travelHeading);
if(boosting) nitro=Math.max(0,nitro-24*dt);
else if(drifting && Math.abs(drift)>.15) nitro=Math.min(100,nitro+10*dt);
car.userData.boosting=boosting;
updateOpponents(dt,time);
const newLap=Math.max(1,Math.floor(progress/trackLength)+1);
if(newLap>lap){const lapTime=time-lapStart;bestRace=Math.min(bestRace,lapTime);lapStart=time;if(!storedBest||lapTime<storedBest){storedBest=lapTime;try{localStorage.setItem(bestLapKey,String(storedBest));}catch{}renderBestLap();}lap=newLap;if(lap>course.laps){finishRace(time-dt*(progress-course.laps*trackLength)/(progress-previousProgress));}else toast('Lap {lap} of {total} · Last lap {time}',{lap,total:course.laps,time:formatTime(lapTime)});}
if(offroad&&speed>30)$('speed').style.color='#ffb87b';else $('speed').style.color='';
}
const cameraTarget=new THREE.Vector3(),cameraForward=new THREE.Vector3(),lookTarget=new THREE.Vector3();let cameraInitialized=false;
function updateScene(dt,now){
if(animateCoast && state!=='paused') animateCoast(dt);
if(isGrandPrix) {
  const counting=state==='countdown'||(state==='paused'&&stateBeforePause==='countdown');
  const lit=counting ? Math.min(5,1+Math.floor((3-countTime)*2)) : 0;
  startLights.forEach((lamp,i)=>lamp.material.color.setHex(i<lit?0xff242c:0x472b30));
}
const cockpitView=cameraMode===1 && state!=='menu';
const f=trackAt(startDistance+progress,lateral);const heading=playerHeading;
f.p.x=playerPosition.x;f.p.z=playerPosition.z;
settleCar(car,f,lateral,heading,steer*speed*.00065);
illuminateParis?.(f.p);
for(const opponent of opponents) {
  const lane=opponent.lane;
  const path=trackAt(startDistance+opponent.distance,lane);
  settleCar(opponent.car,path,lane,Math.atan2(path.tangent.x,path.tangent.z),0);
}
if(state==='menu'){cameraTarget.copy(f.p).addScaledVector(f.tangent,-25).addScaledVector(f.normal,15);cameraTarget.y+=10.88;lookTarget.copy(f.p).addScaledVector(f.tangent,28).addScaledVector(f.normal,-10);lookTarget.y+=2.88;car.visible=true;}
else {
  const forward=cameraForward.set(Math.sin(heading),-Math.tan(car.rotation.x),Math.cos(heading)).normalize();
  if(cockpitView) {
    cameraTarget.copy(f.p).addScaledVector(forward,-.25);cameraTarget.y+=1.60;
    lookTarget.copy(f.p).addScaledVector(forward,55);lookTarget.y+=1.60;
  } else {
    cameraTarget.copy(f.p).addScaledVector(forward,-12.5-speed*.05);cameraTarget.y+=6.18+speed*.025;
    lookTarget.copy(f.p).addScaledVector(forward,18+speed*.18);lookTarget.y+=1.38;
  }
  car.visible=!cockpitView;
}
const factor=cameraInitialized?1-Math.exp(-dt*(state==='menu'?2:7)):1;camera.position.lerp(cameraTarget,factor);camera.lookAt(lookTarget);cameraInitialized=true;
const boosting=state==='racing' && car.userData.boosting;
boostStrength=state==='racing' ? THREE.MathUtils.damp(boostStrength,boosting?1:0,boosting?13:9,dt) : 0;
animateJets(cockpitView?0:boostStrength,speed,reducedMotion.matches?0:time);
camera.fov=56+(reducedMotion.matches?0:boostStrength*(cockpitView?12:15));
camera.updateProjectionMatrix();
sunLight.position.copy(f.p).add(new THREE.Vector3(-110,200,-120));sunLight.target.position.copy(f.p);
const driving=state==='racing' || state==='finishing';
const engineState=updateEngine(speed,state==='racing' && pressed('KeyW','ArrowUp'),boosting,driving,dt);
$('speed').textContent=String(Math.round(speed*3.6)).padStart(3,'0');$('gear').textContent=engineState.gear;$('nitroFill').style.width=`${nitro}%`;$('nitroLabel').textContent=`${Math.round(nitro)}%`;$('timer').textContent=formatTime(time);$('lap').innerHTML=`0${Math.min(course.laps,lap)}<span>/ ${String(course.laps).padStart(2,'0')}</span>`;const rank=finishRank||1+opponents.filter(o=>o.finishTime!==null&&o.finishTime!==undefined||o.distance>progress).length;$('position').innerHTML=`0${rank}<span>/ ${fieldSize}</span>`;
const sliding=state==='racing' && speed>12 && Math.abs(lateral)<ROAD_HALF-1.6 &&
  pressed('ShiftLeft','ShiftRight') && Math.abs(drift)>.15;
skidmarks.update(car,sliding,time,!cockpitView);
raceAudio.update(driving && soundOn,speed,sliding?Math.abs(drift):0,boosting,engineState);
show('driftIndicator',state==='racing'&&Math.abs(drift)>.2);renderCockpit(cockpitView, Math.round(speed*3.6),engineState,nitro,steer*.65+drift*.25);updateDriftSmoke(dt);
if(now>toastUntil)$('toast').style.opacity='0';
drawMap();
if(isNord||isSuzuka) sky.position.copy(camera.position);
renderer.render(scene,camera);
applyNitroBlur(reducedMotion.matches?0:boostStrength,speed,cockpitView,time);
}
function selectCourse(url) {
  const next=courseFromURL(url);
  const night=next===courses.paris && url.searchParams.get('time')!=='day';
  if(course!==next || parisNight!==night) {
    parisNight=night;
    if(course) $(course.link).removeAttribute('aria-current');
    clearVenue();
    course=next;
    isGrandPrix=course===courses['grand-prix'];
    isCoast=course===courses.coast;
    isParis=course===courses.paris;
    isAlpine=course===courses.alpine;
    isNord=course===courses.nordschleife;
    isSuzuka=course===courses.suzuka;
    gridStart=(isGrandPrix||isNord||isSuzuka)?-8*(opponents.length+1):-12;
    bestLapKey=course.best;
    storedBest=0;
    try { storedBest=Number(localStorage.getItem(bestLapKey))||0; } catch {}
    measureCourse();
    prepareMap();
    buildVenue();
    $(course.link).setAttribute('aria-current','page');
    renderCourseInfo();
  }
  home();
}

// Keep the document and its fullscreen element mounted when following a circuit link.
for(const link of document.querySelectorAll('.track-picker a, a.brand')) {
  link.addEventListener('click',event=>{
    if(event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
    event.preventDefault();
    const url=new URL(link.href);
    if(url.href!==location.href) history.pushState(null,'',url);
    selectCourse(url);
  });
}
$('parisTime').addEventListener('click',()=>{
  const url=new URL(location.href);
  if(parisNight) url.searchParams.set('time','day');
  else url.searchParams.delete('time');
  history.pushState(null,'',url);
  selectCourse(url);
});
addEventListener('popstate',()=>selectCourse(new URL(location.href)));
selectCourse(new URL(location.href));
onLanguageChange(renderCourseInfo);
let previous=performance.now();function animate(now){requestAnimationFrame(animate);const dt=Math.min((now-previous)/1000,.05);previous=now;if(state==='countdown'){countTime-=dt;const beat=Math.max(0,Math.ceil(countTime));
if(beat!==countdownBeat) {
  countdownBeat=beat;
  $('countdown').textContent=beat || t('GO!');
  if(soundOn)raceAudio.countdown(beat===0);
}
if(countTime<=0){state='racing';goUntil=.5;toast('W / ↑ Accelerate · Shift to drift · Space to boost');}}if(state==='racing'){const steps=Math.ceil(dt/.016);for(let i=0;i<steps&&state==='racing';i++)updatePhysics(dt/steps);if(goUntil && time>=goUntil){goUntil=0;$('countdown').textContent='';}}else if(state==='finishing'||state==='finished'){updateFinishCoast(dt);}updateScene(dt,now);}requestAnimationFrame(animate);
function resize() {
  const {clientWidth: width, clientHeight: height} = gameScreen;
  if (!width || !height) return;
  renderer.setSize(width,height,false);
  camera.aspect=width/height;
  camera.updateProjectionMatrix();
}
new ResizeObserver(resize).observe(gameScreen);
resize();
