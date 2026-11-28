import * as THREE from './vendor/three.module.js';
import data from './data/nordschleife.json' with {type:'json'};

const line=new THREE.CatmullRomCurve3(data.points.map(p=>new THREE.Vector3(...p)),true);
// Normalize the smoothed three-dimensional centre line to the full T13 lap.
export const nordSamples=4096;
line.arcLengthDivisions=nordSamples;
const scale=20832/line.getLength();
export function nordPoint(t) {
  return line.getPoint(THREE.MathUtils.euclideanModulo(t,1)).multiplyScalar(scale);
}
const carousel=data.sections['Caracciola-Karussell'];
export function nordBank(t) {
  const metres=(t-carousel)*20832;
  return -.29*THREE.MathUtils.smoothstep(metres,-75,-43)*(1-THREE.MathUtils.smoothstep(metres,46,78));
}

export function buildNordVenue(venue,frame) {
  const count=nordSamples;
  const stations=Array.from({length:count},(_,i)=>frame(i/count));
  const samples=stations.filter((_,i)=>i%6===0).map(f=>f.p);
  const tint=new THREE.Color();
  let seed=1927;
  function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}
  function closest(x,z) {
    let distance=Infinity,best;
    for(const p of samples) {
      const d=(x-p.x)**2+(z-p.z)**2;
      if(d<distance) {distance=d;best=p;}
    }
    return {distance:Math.sqrt(distance),height:best.y};
  }

  // Index the rendered centre-line segments, including the one across the timing line.
  const roadStrips=new Map(),strip=x=>Math.floor(x/64);
  for(let i=0;i<count;i++) {
    const a=stations[i].p,b=stations[(i+1)%count].p;
    for(let k=strip(Math.min(a.x,b.x));k<=strip(Math.max(a.x,b.x));k++) {
      if(!roadStrips.has(k)) roadStrips.set(k,[]);
      roadStrips.get(k).push(i);
    }
  }
  function nearRoad(x,z,radius) {
    for(let k=strip(x-radius);k<=strip(x+radius);k++) {
      for(const i of roadStrips.get(k)??[]) {
        const a=stations[i].p,b=stations[(i+1)%count].p;
        if(z<Math.min(a.z,b.z)-radius || z>Math.max(a.z,b.z)+radius) continue;
        const dx=b.x-a.x,dz=b.z-a.z;
        const along=THREE.MathUtils.clamp(((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz),0,1);
        if((a.x+along*dx-x)**2+(a.z+along*dz-z)**2<=radius*radius) return true;
      }
    }
    return false;
  }

  // The coarse terrain sits below the road. A continuous verge meets it along
  // both sides, including on steep descents where a flat ground plane would show.
  const step=40,nx=211,nz=177,x0=-4200,z0=-3520;
  const heights=new Float32Array(nx*nz);
  const ground=new THREE.PlaneGeometry((nx-1)*step,(nz-1)*step,nx-1,nz-1);
  ground.rotateX(-Math.PI/2);
  const positions=ground.attributes.position,colors=[];
  for(let z=0;z<nz;z++)for(let x=0;x<nx;x++) {
    const wx=x0+x*step,wz=z0+z*step,near=closest(wx,wz);
    const hills=26*Math.cos(wx/260)+37*Math.sin(wz/340)+13*Math.cos((wx+wz)/166);
    const y=near.height-13+THREE.MathUtils.smoothstep(near.distance,60,380)*hills;
    const i=z*nx+x;positions.setY(i,y);heights[i]=y;
    tint.setHSL(.247+random()*.04,.22+random()*.08,.25+random()*.07);
    colors.push(tint.r,tint.g,tint.b);
  }
  ground.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));ground.computeVertexNormals();
  const terrain=new THREE.Mesh(ground,new THREE.MeshStandardMaterial({vertexColors:true,flatShading:true}));venue.add(terrain);
  function groundY(x,z) {
    const u=THREE.MathUtils.clamp((x-x0)/step,0,nx-1.001),v=THREE.MathUtils.clamp((z-z0)/step,0,nz-1.001);
    const i=Math.floor(u)+nx*Math.floor(v),a=u%1,b=v%1;
    return a+b<=1 ? heights[i]*(1-a-b)+a*heights[i+1]+b*heights[i+nx]
      : heights[i+nx+1]*(a+b-1)+(1-a)*heights[i+nx]+(1-b)*heights[i+1];
  }

  const box=new THREE.BoxGeometry(),pine=new THREE.ConeGeometry(1,1,6),beech=new THREE.IcosahedronGeometry(1,0);
  const solid=new THREE.MeshStandardMaterial({roughness:.95,flatShading:true});
  const obj=new THREE.Object3D(),forward=new THREE.Vector3(0,0,1);
  const batches=new Map();
  function instance(shape,color) {
    // Short batches allow the renderer to cull the rest of the 20 km circuit.
    const key=shape.id+'/'+Math.floor(obj.position.x/400)+'/'+Math.floor(obj.position.z/400);
    if(!batches.has(key)) batches.set(key,{shape,parts:[]});
    obj.updateMatrix();batches.get(key).parts.push([obj.matrix.clone(),color]);
  }
  function place(shape,p,w,h,d,color,yaw=0) {
    obj.position.copy(p);obj.rotation.set(0,yaw,0);obj.scale.set(w,h,d);instance(shape,color);
  }
  function beside(f,offset,height=0) {
    const p=f.p.clone().addScaledVector(f.normal,offset);p.y+=height+offset*f.bank;return p;
  }
  const grass=[],kerbs=[],kerbColors=[],concrete=[];
  function quad(list,a,b,c,d) {
    for(const p of [a,b,c,a,c,d]) list.push(p.x,p.y,p.z);
  }
  function addSurface(coords,color,vertexColors) {
    const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(coords,3));
    if(vertexColors)geo.setAttribute('color',new THREE.Float32BufferAttribute(vertexColors,3));
    geo.computeVertexNormals();
    const mesh=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({color,vertexColors:!!vertexColors,side:THREE.DoubleSide}));
    mesh.receiveShadow=true;venue.add(mesh);
  }
  // The T13 road turns away from this side of the start line. Keep the
  // whole terrace parallel to the timing line tangent, on the outside of the bend.
  const start=stations[0],yaw=Math.atan2(start.tangent.x,start.tangent.z);
  const standForward=new THREE.Vector3(Math.sin(yaw),0,Math.cos(yaw));
  const standCentre=beside(start,26);
  const roofWidth=12,roofLength=46;
  function standPoint(across,along,height) {
    const p=standCentre.clone().addScaledVector(start.normal,across).addScaledVector(standForward,along);
    p.y+=height;return p;
  }
  function tree(x,z,base,minDistance=0) {
    const h=13+random()*15,r=h*(.19+random()*.09),p=new THREE.Vector3(x,base+h*.34,z);
    if(nearRoad(x,z,Math.max(minDistance,16+r))) return;
    const dx=x-standCentre.x,dz=z-standCentre.z;
    if(Math.abs(dx*start.normal.x+dz*start.normal.z)<roofWidth/2+r+1 &&
       Math.abs(dx*standForward.x+dz*standForward.z)<roofLength/2+r+1) return;
    place(box,p,.85,h*.70,.85,0x574d3d);
    p.y=base+h*.69;
    const conifer=random()<.64;
    place(conifer?pine:beech,p,r,conifer?h:h*.38,r,conifer?0x294e40:0x527144,random()*6);
  }
  for(let i=0;i<count;i++) {
    const f=stations[i],next=stations[(i+1)%count];
    const bend=Math.abs(f.tangent.x*next.tangent.z-f.tangent.z*next.tangent.x)>.022;
    for(const side of [-1,1]) {
      const a=beside(f,side*13,-.10),b=beside(next,side*13,-.10);
      const c=beside(next,side*55),d=beside(f,side*55);
      c.y=groundY(c.x,c.z)-1;d.y=groundY(d.x,d.z)-1;quad(grass,a,b,c,d);
      if(bend) {
        quad(kerbs,beside(f,side*9.5,.078),beside(next,side*9.5,.078),beside(next,side*10.45,.078),beside(f,side*10.45,.078));
        tint.setHex(i%2?0xf1f0df:0xd04337);
        for(let j=0;j<6;j++) kerbColors.push(tint.r,tint.g,tint.b);
      }
      if(i%2===0) {
        const from=beside(f,side*12.4,.80),to=beside(stations[(i+2)%count],side*12.4,.80);
        const delta=to.clone().sub(from);
        obj.position.lerpVectors(from,to,.5);obj.scale.set(.22,.56,delta.length()+.08);
        obj.quaternion.setFromUnitVectors(forward,delta.normalize());instance(box,0xb2bdba);
        from.y-=.28;place(box,from,.28,1.15,.30,0x65706d);
      }
      if(i%2===0) {
        const verge=26+random()*21, edge=beside(f,side*55);
        const p=beside(f,side*verge);
        const y=THREE.MathUtils.lerp(a.y,groundY(edge.x,edge.z)-1,(verge-13)/42);
        tree(p.x,p.z,y-.5);
        for(const offset of [61+random()*35,103+random()*105,230+random()*110]) {
          const p=beside(f,side*offset);
          tree(p.x,p.z,groundY(p.x,p.z),58);
        }
      }
    }
    if(f.bank<-.025) {
      quad(concrete,beside(f,.7,.067),beside(next,.7,.067),beside(next,8.6,.067),beside(f,8.6,.067));
    }
  }
  addSurface(grass,0x65824e);addSurface(kerbs,0xffffff,kerbColors);addSurface(concrete,0xc0bbb0);

  // Section boards and a low covered viewing terrace at the T13 timing line.
  function board(label,f,side) {
    const cv=document.createElement('canvas');cv.width=512;cv.height=96;
    const ctx=cv.getContext('2d');ctx.fillStyle='#17352e';ctx.fillRect(0,0,512,96);
    ctx.fillStyle='#ed6551';ctx.fillRect(0,0,14,96);ctx.fillStyle='#fff8dc';
    ctx.textAlign='center';ctx.font='bold 48px sans-serif';ctx.fillText(label,260,66,465);
    const map=new THREE.CanvasTexture(cv);map.colorSpace=THREE.SRGBColorSpace;
    const sign=new THREE.Mesh(new THREE.BoxGeometry(9,1.65,.16),new THREE.MeshBasicMaterial({map}));
    sign.position.copy(beside(f,side*17.2,3.1));sign.rotation.y=Math.atan2(-f.tangent.x,-f.tangent.z);venue.add(sign);
    for(const dx of [-3,3])place(box,beside(f,side*17.2+dx,-.25),.18,5.4,.18,0x63706b);
  }
  for(const label of ['Hatzenbach','Flugplatz','Fuchsröhre','Breidscheid','Bergwerk','Caracciola-Karussell','Brünnchen','Pflanzgarten','Döttinger Höhe']) {
    board(label,frame(data.sections[label]-.002),-1);
  }
  for(let row=0;row<6;row++) {
    const h=2+row*.86;
    const p=standPoint(-4+row*1.4,0,h/2-1.5);
    p.y-=4;place(box,p,1.6,h+11,42,0xa6aeaa,yaw);p.y+=4+h/2+1.6;
    place(box,p,1.55,.32,42,row%2?0xae433d:0xd6cbbb,yaw);
    for(let seat=0;seat<24;seat++) {
      if(random()<.3) continue;
      const fan=p.clone().addScaledVector(standForward,(seat-11.5)*1.6);fan.y+=.68;
      place(box,fan,.56,.93,.59,[0x315761,0xc7b28e,0xaf4537,0x3f4b59][seat%4],yaw);
      fan.y+=.62;place(beech,fan,.24,.27,.24,0xc39c7b);
    }
  }
  for(const dz of [-18,0,18]) {
    const p=standPoint(4,dz,4);
    place(box,p,.45,12,.45,0x405552,yaw);
  }
  place(box,standPoint(0,0,10),roofWidth,.45,roofLength,0x687a78,yaw);
  for(const {shape,parts} of batches.values()) {
    const mesh=new THREE.InstancedMesh(shape,solid,parts.length);
    parts.forEach(([matrix,color],i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,tint.setHex(color));});
    venue.add(mesh);
  }
}
