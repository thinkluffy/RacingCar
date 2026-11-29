import * as THREE from './vendor/three.module.js';
import data from './data/suzuka.json' with {type:'json'};

export const suzukaSamples=1536;
export const suzukaCrossing=data.crossing;
const course=new THREE.CatmullRomCurve3(data.points.map(p=>new THREE.Vector3(...p)),true);
course.arcLengthDivisions=suzukaSamples;
const scale=5807/course.getLength();
export function suzukaPoint(t) {
  return course.getPoint(THREE.MathUtils.euclideanModulo(t,1)).multiplyScalar(scale);
}

export function buildSuzukaVenue(venue,frame) {
  const count=suzukaSamples;
  const frames=Array.from({length:count},(_,i)=>frame(i/count));
  const bridgeStart=Math.floor(data.crossing.over*count)-11;
  const bridgeEnd=bridgeStart+23;
  const landStations=frames.filter((_,i)=>i%4===0 && (i<bridgeStart-6 || i>bridgeEnd+6));
  function nearestLand(x,z) {
    let closest=Infinity,point;
    for(const f of landStations) {
      const d=(f.p.x-x)**2+(f.p.z-z)**2;
      if(d<closest){closest=d;point=f.p;}
    }
    return {y:point.y,distance:Math.sqrt(closest)};
  }
  const box=new THREE.BoxGeometry(),crown=new THREE.IcosahedronGeometry(1,0);
  const material=new THREE.MeshStandardMaterial({roughness:.92,flatShading:true});
  const dummy=new THREE.Object3D(),batches=new Map(),tint=new THREE.Color();
  const forward=new THREE.Vector3(0,0,1);
  function instance(shape,color) {
    const key=shape.id+'/'+Math.floor(dummy.position.x/240)+'/'+Math.floor(dummy.position.z/240);
    if(!batches.has(key)) batches.set(key,{shape,parts:[]});
    dummy.updateMatrix();batches.get(key).parts.push([dummy.matrix.clone(),color]);
  }
  function block(p,w,h,d,color,yaw=0) {
    dummy.position.copy(p);dummy.scale.set(w,h,d);dummy.rotation.set(0,yaw,0);instance(box,color);
  }
  function beam(a,b,w,h,color) {
    const dir=b.clone().sub(a);
    dummy.position.lerpVectors(a,b,.5);dummy.scale.set(w,h,dir.length()+.06);
    dummy.quaternion.setFromUnitVectors(forward,dir.normalize());instance(box,color);
  }
  function side(f,x,height=0) {
    const p=f.p.clone().addScaledVector(f.normal,x);p.y+=height;return p;
  }
  const area=new THREE.Box3().setFromPoints(frames.map(f=>f.p));
  const centre=area.getCenter(new THREE.Vector3());
  const terrain=new THREE.PlaneGeometry(3600,2350,180,118);
  terrain.rotateX(-Math.PI/2);terrain.translate(centre.x,0,centre.z);
  const verts=terrain.attributes.position,shades=[];
  function groundHeight(x,z) {
    const near=nearestLand(x,z);
    const hills=10*Math.sin(x*.012)*Math.cos(z*.009)+15*Math.cos(x*.004+z*.006);
    return near.y-4+THREE.MathUtils.smoothstep(near.distance,60,210)*hills;
  }
  for(let i=0;i<verts.count;i++) {
    const x=verts.getX(i),z=verts.getZ(i);verts.setY(i,groundHeight(x,z));
    tint.setHSL(.233+.016*Math.cos(z*.042),.27,.39+.022*Math.sin(x*.023+z*.017));shades.push(tint.r,tint.g,tint.b);
  }
  terrain.setAttribute('color',new THREE.Float32BufferAttribute(shades,3));terrain.computeVertexNormals();
  const ground=new THREE.Mesh(terrain,new THREE.MeshStandardMaterial({vertexColors:true,flatShading:true}));
  ground.receiveShadow=true;venue.add(ground);

  const surface=[],colors=[];
  function quad(a,b,c,d,color) {
    tint.setHex(color);
    for(const p of [a,b,c,a,c,d]){surface.push(p.x,p.y,p.z);colors.push(tint.r,tint.g,tint.b);}
  }
  for(let i=0;i<count;i++) {
    const f=frames[i],g=frames[(i+1)%count];
    const onBridge=i>=bridgeStart && i<bridgeEnd;
    const turning=Math.abs(f.tangent.x*g.tangent.z-f.tangent.z*g.tangent.x)>.017;
    if(onBridge) {
      // The underside is a visible solid span over the Degner exit.
      quad(side(f,-17,-1.25),side(g,-17,-1.25),side(g,17,-1.25),side(f,17,-1.25),0x66737b);
      for(const offset of [-11,0,11]) beam(side(f,offset,-1.47),side(g,offset,-1.47),.46,.55,0x647e80);
      if((i-bridgeStart)%4===0) beam(side(f,-16.8,-1.56),side(f,16.8,-1.56),.48,.43,0x80938e);
    }
    for(const sign of [-1,1]) {
      if(turning) quad(side(f,9.5*sign,.075),side(g,9.5*sign,.075),side(g,10.6*sign,.075),side(f,10.6*sign,.075),i%2?0xf7f0df:0xc6403a);
      const a=side(f,17*sign,-.13),b=side(g,17*sign,-.13);
      quad(side(f,12.9*sign,-.12),side(g,12.9*sign,-.12),b,a,onBridge?0x929798:0x69815c);
      if(onBridge) {
        quad(a,b,side(g,17*sign,-1.55),side(f,17*sign,-1.55),0x397a72);
        beam(side(f,16.9*sign,.80),side(g,16.9*sign,.80),.24,.72,0xe0e5dd);
        block(side(f,16.9*sign,.4),.34,1.15,.3,0x56716e);
      } else {
        const c=side(g,24*sign),d=side(f,24*sign);
        c.y=groundHeight(c.x,c.z)-1;d.y=groundHeight(d.x,d.z)-1;
        quad(a,b,c,d,0x79945f);
        if(i%4===0) {
          const next=frames[(i+4)%count];
          beam(side(f,17.5*sign,.55),side(next,17.5*sign,.55),.25,.62,0xc1ccc8);
          block(side(f,17.5*sign,.32),.32,1.1,.35,0x727e7a);
        }
      }
    }
  }
  for(const i of [bridgeStart,bridgeEnd]) {
    const f=frames[i],yaw=Math.atan2(f.tangent.x,f.tangent.z);
    const height=Math.max(12,f.p.y-groundHeight(f.p.x,f.p.z)+9);
    block(side(f,0,-height/2-.18),34,height,2,0x9b9e94,yaw);
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(surface,3));
  geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));geo.computeVertexNormals();
  const roadFurniture=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide}));
  roadFurniture.receiveShadow=true;venue.add(roadFurniture);

  // Pit garages and covered seating follow the slope of the home straight.
  const seatColors=[0xefeee0,0xd85a4d,0x5388a4];
  for(let bay=-8;bay<=12;bay++) {
    const f=frame(bay*12/5807),yaw=Math.atan2(f.tangent.x,f.tangent.z);
    block(side(f,-32,1),16,14,12.1,0xe2e0cf,yaw);
    block(side(f,-23.8,2.2),.5,4.4,9.8,0x425363,yaw);
    block(side(f,-23.8,6.5),.55,2.1,11.6,0x7099a4,yaw);
    block(side(f,-31,8.3),19,.6,12.2,0x313e4b,yaw);
    for(let row=0;row<5;row++) {
      block(side(f,24+row*1.7,row*.92-1.6),1.8,4+row*.45,12.1,0xb5b7a8,yaw);
      block(side(f,24+row*1.7,row*1.145+.53),1.8,.28,11.9,seatColors[(bay+9+row)%3],yaw);
      for(let seat=0;seat<8;seat++) {
        const pattern=(bay+10)*13+row*19+seat*7;
        if(pattern%5<2) continue;
        const fan=side(f,24+row*1.7,row*1.145+1.13).addScaledVector(f.tangent,(seat-3.5)*1.45);
        block(fan,.55,.91,.51,[0x394763,0xe9b54d,0xb73d35,0xdde3d9][pattern%4],yaw);
        fan.y+=.59;block(fan,.32,.34,.32,0xcba58a,yaw);
      }
    }
    block(side(f,32.5,4.1),.45,10,.45,0x64737b,yaw);
    block(side(f,28.5,9.2),14,.45,12.3,0xf1f0db,yaw);
  }

  // Suzuka's wheel rises beyond the grandstand near the final sector.
  const wheelFrame=frame(.98),hub=side(wheelFrame,115,29);
  const rim=new THREE.Vector3(wheelFrame.tangent.x,0,wheelFrame.tangent.z).normalize();
  const gondolaColors=[0xe85d50,0x4e9eb3,0xf5bc58,0x69a179];
  function wheelPoint(angle,depth=0) {
    const p=hub.clone().addScaledVector(rim,24*Math.cos(angle)).addScaledVector(wheelFrame.normal,depth);
    p.y+=24*Math.sin(angle);return p;
  }
  for(const depth of [-2.3,2.3]) {
    const axle=hub.clone().addScaledVector(wheelFrame.normal,depth);
    for(const foot of [-11,11]) {
      const p=axle.clone().addScaledVector(rim,foot).addScaledVector(wheelFrame.normal,depth);
      p.y=groundHeight(p.x,p.z)-1;beam(p,axle,1.5,1.5,0xd85545);
    }
    for(let k=0;k<24;k++) {
      const angle=k*Math.PI/12,p=wheelPoint(angle,depth);
      beam(p,wheelPoint(angle+Math.PI/12,depth),.5,.5,0xf9f5df);
      if(k%2===0)beam(axle,p,.26,.26,0xece5d8);
      if(depth>0){const cabin=wheelPoint(angle);cabin.y-=1.7;block(cabin,2.4,2.4,2.5,gondolaColors[k%4]);}
    }
  }

  let seed=1962;
  function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}
  for(let i=0;i<2100;i++) {
    const x=area.min.x-100+random()*(area.max.x-area.min.x+200);
    const z=area.min.z-100+random()*(area.max.z-area.min.z+200);
    if(nearestLand(x,z).distance<80 || Math.hypot(x-hub.x,z-hub.z)<45 ||
       Math.hypot(x-frames[bridgeStart].p.x,z-frames[bridgeStart].p.z)<130) continue;
    const y=groundHeight(x,z),h=8+random()*9;
    dummy.position.set(x,y+h*.48,z);dummy.scale.set(h*.44,h*.59,h*.48);dummy.rotation.set(0,random()*6,0);
    instance(crown,i%2?0x406c53:0x547b52);
  }
  for(const {shape,parts} of batches.values()) {
    const mesh=new THREE.InstancedMesh(shape,material,parts.length);
    parts.forEach(([matrix,color],i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,tint.setHex(color));});
    venue.add(mesh);
  }
}
