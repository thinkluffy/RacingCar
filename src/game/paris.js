import * as THREE from './vendor/three.module.js';

// Street intersections in lap order, with the radius of the racing surface's
// centre line. Tangent arcs keep the inner kerbs open through the tight turns.
const junctions=[
  // The south quay straight feeds a right-left chicane and two city blocks.
  [24,-64,27],[66,-110,25],[115,-110,20],[115,-165,22],
  [179,-165,24],[198,-132,33],[228,-109,23],[228,-70,19],
  [171,-70,19],
  // Cross the east bridge squarely, then sweep around the tower district.
  [171,63,22],[216,91,25],[216,164,26],[108,164,31],
  [73,119,23],[31,119,22],[-5,166,23],[-53,166,22],
  // The two parallel streets join through a 23 m radius U-turn.
  [-53,77,23],[-99,77,23],[-99,156,22],[-160,156,26],
  [-203,119,24],[-203,83,19],[-172,60,20],
  // The west bridge leads to the final complex and back to the timing line.
  [-172,-117,21],[-225,-140,22],[-225,-181,19],[-109,-181,25],
  [-85,-144,20],[-129,-113,19],[-129,-64,22]
];
const corners=junctions.map(([x,z,radius],i)=>{
  const xy=([px,pz])=>new THREE.Vector2(px,pz);
  const at=new THREE.Vector2(x,z);
  const incoming=at.clone().sub(xy(junctions[(i+junctions.length-1)%junctions.length])).normalize();
  const outgoing=xy(junctions[(i+1)%junctions.length]).sub(at).normalize();
  const angle=Math.atan2(incoming.cross(outgoing),incoming.dot(outgoing));
  const setback=radius*Math.tan(Math.abs(angle)/2);
  const entry=at.clone().addScaledVector(incoming,-setback);
  const center=entry.clone().addScaledVector(new THREE.Vector2(-incoming.y,incoming.x),Math.sign(angle)*radius);
  const start=Math.atan2(entry.y-center.y,entry.x-center.x);
  return {entry,exit:at.clone().addScaledVector(outgoing,setback),incoming,center,radius,start,angle};
});
const route=new THREE.Path();
const lastExit=corners.at(-1).exit;
route.moveTo(lastExit.x,lastExit.y);
for(const {entry,center,radius,start,angle} of corners) {
  route.lineTo(entry.x,entry.y);
  route.absarc(center.x,center.y,radius,start,start+angle,angle<0);
}
export function parisPoint(t) {
  const point=route.getPoint(THREE.MathUtils.euclideanModulo(t,1));
  return new THREE.Vector3(point.x,.12,point.y);
}

const lampCount=Math.ceil(route.getLength()/18.5);
const lamps=Array.from({length:lampCount},(_,i)=>{
  const u=i/lampCount, point=parisPoint(u), tangent=route.getTangent(u);
  const offset=(i%2?1:-1)*13.8;
  return new THREE.Vector3(point.x+tangent.y*offset,5.95,point.z-tangent.x*offset);
});

// Bake distant pools once. Nearby lamps also cast light on moving cars.
export function lightParisRoad(road) {
  const span=512, canvas=document.createElement('canvas');
  canvas.width=canvas.height=span;
  const g=canvas.getContext('2d');
  g.fillStyle='#000';g.fillRect(0,0,span,span);
  g.globalCompositeOperation='lighter';
  for(const lamp of lamps) {
    const x=span/2+lamp.x,y=span/2+lamp.z;
    const glow=g.createRadialGradient(x,y,0,x,y,23);
    glow.addColorStop(0,'#ffe0a1');glow.addColorStop(.4,'#cda375');glow.addColorStop(1,'#000');
    g.fillStyle=glow;g.fillRect(x-23,y-23,46,46);
  }
  const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;map.channel=1;
  const p=road.geometry.attributes.position, uv=new Float32Array(p.count*2);
  for(let i=0;i<p.count;i++) {uv[2*i]=.5+p.getX(i)/span;uv[2*i+1]=.5-p.getZ(i)/span;}
  road.geometry.setAttribute('uv1',new THREE.BufferAttribute(uv,2));
  road.material.lightMap=map;road.material.lightMapIntensity=3.6;
}

export function buildParis(venue,night) {
  // Instance the façades and ironwork by shape to keep the street dense on mobile.
  const groups=new Map(), obj=new THREE.Object3D();
  const litCube=new THREE.BoxGeometry();
  const cube=new THREE.BoxGeometry(), stone=0xc6b492, slate=0x425060, iron=night?0xffb047:0x513b31;
  function instance(geo,color) {
    obj.updateMatrix();
    if(!groups.has(geo)) groups.set(geo,[]);
    groups.get(geo).push([obj.matrix.clone(),color]);
  }
  function block(x,y,z,w,h,d,color,shape=cube) {
    obj.position.set(x,y,z); obj.rotation.set(0,0,0); obj.scale.set(w,h,d);
    instance(shape,color);
  }
  const up=new THREE.Vector3(0,1,0);
  function beam(a,b,width,color) {
    const delta=new THREE.Vector3().subVectors(b,a);
    obj.position.lerpVectors(a,b,.5);obj.scale.set(width,delta.length(),width);
    obj.quaternion.setFromUnitVectors(up,delta.normalize());instance(night?litCube:cube,color);
  }
  // Stone quays enclose the Seine below street level.
  for(const side of [-1,1]) {
    block(0,-5.36,side*640,2500,10,1200,0xaaa391);
    block(0,-4.2,side*40,2200,7.5,1.6,stone);
    block(0,-.48,side*40,2200,.45,2.1,0xdbd0bc);
  }
  block(0,-7.2,0,2500,.4,82,0x438d92);
  for(let i=0;i<85;i++) {
    const z=32*Math.sin(i*31.1),x=(i*57)%900-450;
    block(x,-6.98,z,3+i%9,.02,.18,0x88b7b4);
  }
  for(const x of [-172,171]) {
    // Cut three open arches through a single bridge deck.
    const shape=new THREE.Shape(); shape.moveTo(-42,-7); shape.lineTo(-39,-7);
    for(const center of [-26,0,26]) {
      shape.lineTo(center-12,-7);shape.quadraticCurveTo(center-10,-1.3,center,-1.3);
      shape.quadraticCurveTo(center+10,-1.3,center+12,-7);
    }
    shape.lineTo(42,-7);shape.lineTo(42,-.34);shape.lineTo(-42,-.34);shape.closePath();
    const geo=new THREE.ExtrudeGeometry(shape,{depth:31,bevelEnabled:false,curveSegments:5});
    geo.translate(0,0,-15.5);geo.rotateY(-Math.PI/2);
    block(x,0,0,1,1,1,stone,geo);
    for(const side of [-1,1]) {
      block(x+side*15,.4,0,.9,1.6,83,stone);
      block(x+side*15,1.25,0,1.25,.19,83,0xe5d4b6);
    }
  }

  // Four curved lattice piers converge above two observation decks.
  const tx=83,tz=74,levels=[[0,16],[8,12.8],[19,8],[29,5.6],[41,4],[61,2.8],[82,1.25],[91,.65]];
  const towerCorners=[[-1,-1],[1,-1],[1,1],[-1,1]];
  function pier(i,level) {
    const [y,r]=levels[level],[sx,sz]=towerCorners[i];
    return new THREE.Vector3(tx+sx*r,y,tz+sz*r);
  }
  block(tx,-.12,tz,45,.4,44,0x71896e);
  for(let j=1;j<levels.length;j++) for(let i=0;i<4;i++) {
    const k=(i+1)%4,a=pier(i,j-1),b=pier(i,j),c=pier(k,j-1),d=pier(k,j);
    beam(a,b,j<4?1.45:.85,iron);
    if(j>1) {
      beam(b,d,j<4?.68:.46,iron);
      beam(a,d,.43,night?0xd98b38:iron);beam(c,b,.43,night?0xd98b38:iron);
    } else {
      const crown=b.clone().lerp(d,.5);crown.y+=5;
      beam(b,crown,.83,iron);beam(crown,d,.83,iron);
    }
  }
  for(const [y,w] of [[19,19.2],[41,11.6],[84,4.5]]) {
    block(tx,y,tz,w,1.6,w,iron,night?litCube:cube);
    block(tx,y+1,tz,w+.6,.42,w+.6,night?0xffe9af:0xb08d69,night?litCube:cube);
  }
  block(tx,95,tz,.52,9,.52,iron,night?litCube:cube);

  // Mansard roofs, paired windows, cornices and chimney pots.
  const mansard=new THREE.CylinderGeometry(.56,.71,1,4);mansard.rotateY(Math.PI/4);
  const facades=[0xe5d3b3,0xd7c7ac,0xe4ccb2,0xc9beb1];
  const roadSamples=Array.from({length:480},(_,i)=>parisPoint(i/480));
  const nearRoad=(x,z,r)=>roadSamples.some(p=>(p.x-x)**2+(p.z-z)**2<r*r);
  let serial=0;
  function house(x,z,w,d) {
    const h=14+(serial*7%14),facade=facades[serial++%4];
    block(x,h/2-.35,z,w,h,d,facade);
    block(x,h+2.1,z,w,5,d,slate,mansard);
    block(x+w*.28,h+5.2,z,1.45,3.6,1.4,0x9d7260);
    for(const side of [-1,1]) {
      const front=z+side*(d*.5+.07);
      for(let floor=3;floor<h-1;floor+=4.1) {
        for(let j=0;j<5;j++) {
          const light=(serial*31+j*7+Math.floor(floor)*17+(side+1)*5)%23;
          const on=night && light<8;
          block(x+w*(j-2)*.185,floor,front,1.42,2.42,.17,on?(light<3?0xc1a17b:0x997653):0x526267,on?litCube:cube);
        }
        if(floor===3||floor+5>h) block(x,floor-1.3,front,w+.4,.34,1.1,0xb6a78f);
      }
      for(let j=0;j<3;j++)block(x+(j-1)*w*.25,h+1.6,front-side*.9,1.9,2.35,1.4,facade);
    }
    block(x,h-.17,z,w+.7,.53,d+.6,0xe3d7c3);
  }
  for(const z of [-188,-133,-99,69,103,182,222]) {
    for(let col=-9;col<=9;col++) {
      const x=col*29+(Math.abs(z)%13),w=22+(col+10)%5,d=13;
      if(nearRoad(x,z,30)||Math.abs(x-tx)<40&&Math.abs(z-tz)<45) continue;
      house(x,z,w,d);
    }
  }
  const canopy=new THREE.IcosahedronGeometry(1,0);
  for(const side of [-1,1]) for(let x=-360;x<=360;x+=18) {
    const z=side*46;
    if(nearRoad(x,z,16)) continue;
    block(x,2.4,z,.42,5,.42,0x63594d);
    block(x,5.6,z,2.4,3.3,2.5,0x66805e,canopy);
  }
  // Face the outside-kerb chevrons back along the approach to the tighter bends.
  for(const {entry,incoming,angle} of corners) {
    if(Math.abs(angle)<Math.PI*.44) continue;
    const turn=Math.sign(angle);
    const x=entry.x+incoming.y*turn*15.5,z=entry.y-incoming.x*turn*15.5;
    const yaw=Math.atan2(-incoming.x,-incoming.y);
    const rightX=Math.cos(yaw),rightZ=-Math.sin(yaw);
    function panel(dx,y,depth,w,h,d,tilt,color,geometry) {
      obj.position.set(x+rightX*dx-incoming.x*depth,y,z+rightZ*dx-incoming.y*depth);
      obj.rotation.set(0,yaw,0);obj.rotateZ(tilt);obj.scale.set(w,h,d);instance(geometry,color);
    }
    block(x,1.1,z,.18,2.2,.18,0x566066);
    panel(0,2.5,0,3.1,1.38,.15,0,0x263039,cube);
    for(const dx of [-.68,.5]) {
      panel(dx,2.72,.1,.25,.7,.06,turn*.78,0xffca63,night?litCube:cube);
      panel(dx,2.28,.1,.25,.7,.06,-turn*.78,0xffca63,night?litCube:cube);
    }
  }
  for(const {x,z} of lamps) {
    block(x,2.8,z,.21,5.6,.21,0x354647);
    block(x,5.95,z,.62,.85,.62,night?0xfff1d1:0xffe6a6,night?litCube:cube);
    block(x,6.43,z,.81,.16,.81,0x344349);
  }
  if(night) {
    // Broken golden reflections below the tower, interspersed with dark water.
    for(let i=0;i<34;i++) {
      const z=38-i*1.95,width=1.6+2.4*(1+Math.sin(i*8.7));
      block(tx+Math.sin(i*13.7)*4,-6.94,z,width,.018,.19,i%3?0x956a39:0x54473d,litCube);
    }
    const canvas=document.createElement('canvas');canvas.width=canvas.height=64;
    const g=canvas.getContext('2d'),glow=g.createRadialGradient(32,32,0,32,32,32);
    glow.addColorStop(0,'rgba(255,246,208,.95)');glow.addColorStop(.13,'rgba(255,216,140,.65)');
    glow.addColorStop(.38,'rgba(255,180,83,.18)');glow.addColorStop(1,'rgba(255,160,65,0)');
    g.fillStyle=glow;g.fillRect(0,0,64,64);
    const halos=new THREE.BufferGeometry().setFromPoints([...lamps,new THREE.Vector3(tx,99.6,tz)]);
    const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;
    venue.add(new THREE.Points(halos,new THREE.PointsMaterial({map:texture,size:7,transparent:true,
      depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false})));
  }
  for(const [geo,parts] of groups) {
    const material=geo===litCube?new THREE.MeshBasicMaterial({toneMapped:false}):new THREE.MeshStandardMaterial({flatShading:true,roughness:.88});
    const mesh=new THREE.InstancedMesh(geo,material,parts.length);
    const tint=new THREE.Color();
    parts.forEach(([m,c],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,tint.setHex(c));});
    mesh.receiveShadow=true;venue.add(mesh);
  }

  if(!night) return;
  const localLights=Array.from({length:4},()=>{
    const light=new THREE.PointLight(0xffd59d,0,23,2);
    venue.add(light);return light;
  });
  const nearby=lamps.map(position=>({position,distance:0}));
  return function illuminateCars(position) {
    for(const lamp of nearby) lamp.distance=lamp.position.distanceToSquared(position);
    nearby.sort((a,b)=>a.distance-b.distance);
    for(let i=0;i<localLights.length;i++) {
      const lamp=nearby[i];
      localLights[i].position.copy(lamp.position);
      localLights[i].intensity=115*(1-THREE.MathUtils.smoothstep(lamp.distance,25**2,38**2));
    }
  };
}
