import * as THREE from './vendor/three.module.js';

// The south face climbs to a pair of switchbacks before the long valley descent.
const bends=[[-151,-81],[-172,-19],[-181,54],[-151,116],[-85,148],[-22,144],
  [13,114],[1,91],[-66,89],[-89,68],[-68,48],[16,47],[74,73],[134,112],
  [176,95],[188,40],[152,8],[95,-21],[82,-65],[123,-110],[112,-147],
  [46,-161],[-16,-130],[-63,-119],[-108,-145],[-148,-127]];
const route=new THREE.CatmullRomCurve3(bends.map(([x,z])=>new THREE.Vector3(x,0,z)),true);
function hillside(x,z) { return 28+.17*z+6*Math.sin(x/84)+4*Math.cos(z/53); }
export function alpinePoint(t) {
  const p=route.getPoint(THREE.MathUtils.euclideanModulo(t,1));
  p.y=hillside(p.x,p.z)+.12;
  return p;
}

export function buildAlpineVenue(scene,frame) {
  let seed=88213;
  function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}
  const samples=Array.from({length:460},(_,i)=>alpinePoint(i/460));
  function clearance(x,z) {
    let squared=Infinity;
    for(const p of samples) squared=Math.min(squared,(x-p.x)**2+(z-p.z)**2);
    return Math.sqrt(squared);
  }
  function terrainHeight(x,z) {
    const blend=THREE.MathUtils.smoothstep(clearance(x,z),21,78);
    return hillside(x,z)-6+blend*(13*Math.sin(x/45)*Math.cos(z/64)-11);
  }
  const ground=new THREE.PlaneGeometry(1200,1020,145,124);
  ground.rotateX(-Math.PI/2);
  const verts=ground.attributes.position, colors=[],tint=new THREE.Color();
  for(let i=0;i<verts.count;i++) {
    const x=verts.getX(i), z=verts.getZ(i), y=terrainHeight(x,z);
    verts.setY(i,y);
    tint.setHSL(.23+.04*random(),.16+.09*random(),.29+.06*random()+.0005*y);
    colors.push(tint.r,tint.g,tint.b);
  }
  ground.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));ground.computeVertexNormals();
  const terrain=new THREE.Mesh(ground,new THREE.MeshStandardMaterial({vertexColors:true,flatShading:true}));
  terrain.receiveShadow=true; scene.add(terrain);

  // Join the raised road shoulder to the hillside, including the outside of tight bends.
  const banks=[];
  for(const side of [-1,1]) {
    let previous;
    for(let i=0;i<=460;i++) {
      const {p,normal}=frame(i/460);
      const inner=p.clone().addScaledVector(normal,side*18);
      const outer=p.clone().addScaledVector(normal,side*24);
      inner.y-=.10; outer.y=terrainHeight(outer.x,outer.z)-1;
      if(previous)for(const v of [previous[0],inner,outer,previous[0],outer,previous[1]])banks.push(...v.toArray());
      previous=[inner,outer];
    }
  }
  const bankGeo=new THREE.BufferGeometry();
  bankGeo.setAttribute('position',new THREE.Float32BufferAttribute(banks,3));bankGeo.computeVertexNormals();
  scene.add(new THREE.Mesh(bankGeo,new THREE.MeshStandardMaterial({color:0x817d61,side:THREE.DoubleSide,flatShading:true})));

  // Both layers share each peak's outline so its snow cap follows the rock faces.
  const rock=new THREE.MeshStandardMaterial({color:0x69798a,flatShading:true});
  const snow=new THREE.MeshStandardMaterial({color:0xe2edf0,flatShading:true});
  for(let i=0;i<32;i++){
    const a=i*2*Math.PI/32, r=680+random()*220, h=180+random()*260, w=125+random()*90;
    const peak=new THREE.Group();peak.position.set(r*Math.cos(a),-70,r*Math.sin(a));peak.rotation.y=random()*4;
    const foot=new THREE.Mesh(new THREE.CylinderGeometry(w*.32,w,h*.68,6),rock);foot.position.y=h*.34;
    const cap=new THREE.Mesh(new THREE.ConeGeometry(w*.32,h*.32,6),snow);cap.position.y=h*.84;
    peak.add(foot,cap);scene.add(peak);
  }
  const dummy=new THREE.Object3D(), foliage=new THREE.InstancedMesh(new THREE.ConeGeometry(1,1,6),new THREE.MeshStandardMaterial({color:0x315850,flatShading:true}),960);
  let count=0;
  for(let i=0;i<1200&&count<foliage.count;i++){
    const x=(random()-.5)*840,z=(random()-.5)*750;
    if(clearance(x,z)<25)continue;
    const h=8+random()*13;dummy.position.set(x,terrainHeight(x,z)+h*.49,z);
    dummy.rotation.y=random()*6;dummy.scale.set(h*.23,h,h*.23);dummy.updateMatrix();
    foliage.setMatrixAt(count++,dummy.matrix);
  }
  foliage.count=count;scene.add(foliage);
  const rails=[],posts=[];
  const up=new THREE.Vector3(0,0,1);
  for(let i=0;i<250;i++) {
    for(const side of [-1,1]){
      const a=frame(i/250),b=frame((i+1)/250);
      const p=a.p.addScaledVector(a.normal,side*17.8),q=b.p.addScaledVector(b.normal,side*17.8);
      dummy.position.copy(p);dummy.position.y+=.52;dummy.quaternion.identity();
      dummy.scale.set(.22,1.18,.22);dummy.updateMatrix();posts.push(dummy.matrix.clone());
      const delta=q.clone().sub(p);
      dummy.position.lerpVectors(p,q,.5);dummy.position.y+=.91;
      dummy.scale.set(.19,.32,delta.length()+.04);dummy.quaternion.setFromUnitVectors(up,delta.normalize());
      dummy.updateMatrix();rails.push(dummy.matrix.clone());
    }
  }
  for(const [matrices,color] of [[rails,0xaebcc0],[posts,0x515c61]]) {
    const batch=new THREE.InstancedMesh(new THREE.BoxGeometry(),new THREE.MeshStandardMaterial({color}),matrices.length);
    matrices.forEach((matrix,i)=>batch.setMatrixAt(i,matrix));scene.add(batch);
  }
}
