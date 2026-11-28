import {onLanguageChange,t} from './i18n.js?v=2';
import * as THREE from './vendor/three.module.js';

// The timing line sits in the middle of the pit straight, with room behind it for the grid.
const corners = [[-178,0],[-178,85],[-170,130],[-133,153],[-74,145],[-38,104],
  [9,105],[65,147],[137,136],[184,78],[171,40],[124,12],[139,-29],
  [190,-68],[177,-119],[113,-139],[66,-103],[23,-109],[-5,-148],
  [-99,-151],[-158,-125],[-178,-78]];
const course = new THREE.CatmullRomCurve3(corners.map(([x,z]) => new THREE.Vector3(x,.12,z)),true);
export function grandPrixPoint(t) {
  return course.getPoint(THREE.MathUtils.euclideanModulo(t,1));
}

export function buildGrandPrixVenue(scene, frame, trackAt) {
  // Batch the seats, spectators, garage shutters and safety barriers into one draw call.
  const blocks = [], transform = new THREE.Object3D();
  function block(x,y,z,w,h,d,color,yaw=0) {
    transform.position.set(x,y,z);
    transform.rotation.set(0,yaw,0);
    transform.scale.set(w,h,d);
    transform.updateMatrix();
    blocks.push([transform.matrix.clone(),color]);
  }
  function sign(text,x,y,z,w,h,yaw,background='#112536') {
    const canvas=document.createElement('canvas');
    canvas.width=768; canvas.height=96;
    const ctx=canvas.getContext('2d');
    const texture=new THREE.CanvasTexture(canvas); texture.colorSpace=THREE.SRGBColorSpace;
    function draw(){
      ctx.fillStyle=background; ctx.fillRect(0,0,768,96);
    ctx.fillStyle='#ffffff'; ctx.textAlign='center'; ctx.font='italic bold 60px sans-serif';
      ctx.fillText(t(text),384,69,710);texture.needsUpdate=true;
    }
    if(text==='PIT LANE') texture.addEventListener('dispose',onLanguageChange(draw)); else draw();
    const mesh=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map:texture}));
    mesh.position.set(x,y,z); mesh.rotation.y=yaw; scene.add(mesh);
  }
  block(0,-.56,0,2300,.42,2300,0x72995f);
  // Pit apron, two-storey garages, glazed hospitality suite and pit wall.
  block(-150,.03,0,25,.18,149,0x6e7780);
  block(-140,3.8,0,12,7.6,144,0xe1e6e8);
  block(-145.95,6.35,0,.2,1.75,142,0x345566);
  block(-141,8.1,0,14,.6,146,0x253647);
  const liveries=[0xea303d,0xf38729,0x257ccc,0x21aca0];
  for(let i=0;i<16;i++) {
    const z=-66+i*8.8;
    block(-146.1,2,z,.3,3.85,7.4,0x364654);
    block(-146.5,4.25,z,.7,.65,7.9,liveries[i%4]);
    block(-151,.16,z,7,.04,.16,0xffd157);
  }
  block(-161,.6,0,.6,1.2,140,0xeff2f0);
  sign('PIT LANE',-146.25,6.3,5,23,1.7,-Math.PI/2);
  // Tiered covered grandstands look onto the grid.
  const crowd=[0xf6e5bd,0xce4149,0x387fae,0xffa454,0x354657,0xc1d8db];
  for(const z of [-44,0,44,88]){
    for(let row=0;row<6;row++){
      const x=-199-row*1.55, h=1.1+row*.94;
      block(x,h/2,z,1.65,h,41,0xb1b9be);
      block(x,h+.18,z,1,.32,40,row%2?0xc73940:0x284f70);
      for(let seat=0;seat<27;seat++){
        const hash=(seat*37+row*23+seat*row*7+Math.abs(z))%103;
        if(hash%8===0)continue;
        const sz=z-19+seat*1.45;
        block(x,h+.7,sz,.58,.85,.64,crowd[hash%crowd.length]);
        block(x,h+1.28,sz,.38,.36,.38,hash%3?0xc48d68:0x815842);
      }
    }
    for(const end of [-19,19])block(-208,5,z+end,.45,10,.45,0x384b55);
    block(-202.8,10.1,z,14,.4,43,0xe4e9e9);
    block(-195.8,10,z,.22,.68,43,0xc53a44);
  }
  // Continuous perimeter walls follow the racing line around the entire lap.
  for(let i=0;i<260;i++){
    const a=frame(i/260),b=frame((i+1)/260);
    for(const side of [-1,1]){
      const p=a.p.clone().addScaledVector(a.normal,side*18.8);
      const q=b.p.clone().addScaledVector(b.normal,side*18.8);
      // Open the pit lane on the infield side of the main straight.
      if(side===1 && p.x<-150 && Math.abs(p.z)<75)continue;
      const yaw=Math.atan2(q.x-p.x,q.z-p.z);
      block((p.x+q.x)/2,.61,(p.z+q.z)/2,.55,1.22,p.distanceTo(q)+.12,
        Math.floor(i/5)%4===0?0xd43b44:0xe4e8ea,yaw);
    }
  }
  for(let i=0;i<8;i++){
    const lane=[-2,3.5,-4.5,2.4][i%4];
    const {p,tangent,normal}=trackAt(-8*(i+1)+3,lane);
    const yaw=Math.atan2(tangent.x,tangent.z);
    block(p.x,.205,p.z,3.7,.03,.16,0xf3f4ea,yaw);
    for(const side of [-1,1]){
      const end=p.clone().addScaledVector(normal,side*1.8).addScaledVector(tangent,-.6);
      block(end.x,.205,end.z,.14,.03,1.2,0xf3f4ea,yaw);
    }
  }
  for(let i=0;i<3;i++){
    const f=frame(.085+i*.014),p=f.p.clone().addScaledVector(f.normal,-15);
    const yaw=Math.atan2(-f.tangent.x,-f.tangent.z);
    block(p.x,1.15,p.z,.22,2.3,.22,0x41494e);
    sign(String(150-i*50),p.x,2.5,p.z,3.6,1.55,yaw);
  }
  const fixtures=new THREE.InstancedMesh(new THREE.BoxGeometry(),new THREE.MeshStandardMaterial({roughness:.88}),blocks.length);
  const tint=new THREE.Color();
  blocks.forEach(([matrix,color],i)=>{fixtures.setMatrixAt(i,matrix);fixtures.setColorAt(i,tint.setHex(color));});
  fixtures.castShadow=true; fixtures.receiveShadow=true; scene.add(fixtures);
}
