import * as THREE from './vendor/three.module.js';

const bends=[[-130,-62],[-45,-62],[55,-62],[131,-62],[163,-49],[171,-24],
  [171,25],[167,56],[143,87],[159,118],[135,146],[68,145],[28,119],
  [-20,125],[-65,147],[-137,139],[-164,108],[-145,79],[-165,52],
  [-172,26],[-172,-25],[-172,-55],[-152,-66]];
const route=new THREE.CatmullRomCurve3(bends.map(([x,z])=>new THREE.Vector3(x,.12,z)),true);
export function parisPoint(t) { return route.getPoint(THREE.MathUtils.euclideanModulo(t,1)); }

export function buildParis(venue) {
  // Instance the façades and ironwork by shape to keep the street dense on mobile.
  const groups=new Map(), obj=new THREE.Object3D();
  const cube=new THREE.BoxGeometry(), stone=0xc6b492, slate=0x425060, iron=0x513b31;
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
    obj.quaternion.setFromUnitVectors(up,delta.normalize());instance(cube,color);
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
  const corners=[[-1,-1],[1,-1],[1,1],[-1,1]];
  function pier(i,level) {
    const [y,r]=levels[level],[sx,sz]=corners[i];
    return new THREE.Vector3(tx+sx*r,y,tz+sz*r);
  }
  block(tx,-.12,tz,45,.4,44,0x71896e);
  for(let j=1;j<levels.length;j++) for(let i=0;i<4;i++) {
    const k=(i+1)%4,a=pier(i,j-1),b=pier(i,j),c=pier(k,j-1),d=pier(k,j);
    beam(a,b,j<4?1.45:.85,iron);
    if(j>1) {
      beam(b,d,j<4?.68:.46,iron);
      beam(a,d,.43,iron);beam(c,b,.43,iron);
    } else {
      const crown=b.clone().lerp(d,.5);crown.y+=5;
      beam(b,crown,.83,iron);beam(crown,d,.83,iron);
    }
  }
  for(const [y,w] of [[19,19.2],[41,11.6],[84,4.5]]) {
    block(tx,y,tz,w,1.6,w,iron);block(tx,y+1,tz,w+.6,.42,w+.6,0xb08d69);
  }
  block(tx,95,tz,.52,9,.52,iron);

  // Mansard roofs, paired windows, cornices and chimney pots.
  const mansard=new THREE.CylinderGeometry(.56,.71,1,4);mansard.rotateY(Math.PI/4);
  const facades=[0xe5d3b3,0xd7c7ac,0xe4ccb2,0xc9beb1];
  const roadSamples=route.getPoints(240);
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
        for(let j=0;j<5;j++) block(x+w*(j-2)*.185,floor,front,1.42,2.42,.17,0x526267);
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
  for(let i=0;i<58;i++) {
    const u=i/58,p=parisPoint(u),t=route.getTangent(u);
    const side=i%2?1:-1;
    const x=p.x+t.z*13.8*side,z=p.z-t.x*13.8*side;
    block(x,2.8,z,.21,5.6,.21,0x354647);block(x,5.95,z,.62,.85,.62,0xffe6a6);
    block(x,6.43,z,.81,.16,.81,0x344349);
  }
  for(const [geo,parts] of groups) {
    const mesh=new THREE.InstancedMesh(geo,new THREE.MeshStandardMaterial({flatShading:true,roughness:.88}),parts.length);
    const tint=new THREE.Color();
    parts.forEach(([m,c],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,tint.setHex(c));});
    mesh.receiveShadow=true;venue.add(mesh);
  }
}
