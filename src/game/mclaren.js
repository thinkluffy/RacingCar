import * as THREE from './vendor/three.module.js';

// Keep the jet roots at the pipe mouths as the plumes expand and contract.
export function createNitroJets(body) {
  const profile=[
    [.08,0,0xffffff,1], [.15,.32,0xc5faff,1], [.24,.9,0x41cfff,.92],
    [.18,1.6,0x328aff,.65], [.12,2.4,0x5565ff,.38], [.005,3.3,0x6274ff,0]
  ];
  const shape=new THREE.LatheGeometry(profile.map(([r,d])=>new THREE.Vector2(r,d)),8);
  const rgba=[];
  for(let i=0;i<shape.attributes.position.count;i++) {
    const [,,hex,alpha]=profile[i%profile.length];
    const color=new THREE.Color(hex);
    rgba.push(color.r,color.g,color.b,alpha);
  }
  shape.setAttribute('color',new THREE.Float32BufferAttribute(rgba,4));
  shape.rotateX(-Math.PI/2);
  const plume=new THREE.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,toneMapped:false});
  const halo=plume.clone();
  halo.blending=THREE.AdditiveBlending;
  halo.opacity=.28;
  const jets=[-.62,.62].map(x=>{
    const jet=new THREE.Mesh(shape,plume);
    jet.position.set(x,.85,-2.79);
    const glow=new THREE.Mesh(shape,halo);
    glow.scale.set(1.6,1.6,1.14);
    jet.add(glow);
    body.add(jet);
    return jet;
  });
  return function animateJets(strength,speed,time) {
    for(let i=0;i<jets.length;i++) {
      const jet=jets[i];
      jet.visible=strength>.012;
      if(!jet.visible) continue;
      const pulse=Math.sin(time*35+i*2)*.09+Math.sin(time*17+i)*.06;
      const width=(1+pulse)*Math.sqrt(strength);
      jet.scale.set(width,width,strength*(1+speed/135-pulse));
    }
  };
}

// Sections run from tail to nose. The rear wheels share the same contact rig as the race physics.
export function buildMcLaren(body, {paint, glass, carbon, headlight}) {
  body.name = 'McLaren 720S';
  const brakeLight = new THREE.MeshBasicMaterial({color:0xff3327, toneMapped:false});
  const metal = new THREE.MeshStandardMaterial({color:0x667071, metalness:.65, roughness:.38});

  function surface(rows, material, closed=false) {
    const vertices=[];
    const triangle=(a,b,c)=>vertices.push(...a,...b,...c);
    for(let i=1;i<rows.length;i++) {
      const rear=rows[i-1], front=rows[i];
      const sides=closed ? rear.length : rear.length-1;
      for(let j=0;j<sides;j++) {
        const k=(j+1)%rear.length;
        triangle(rear[j],front[j],rear[k]);
        triangle(rear[k],front[j],front[k]);
      }
    }
    if(closed) {
      const rear=rows[0], front=rows.at(-1);
      for(let i=1;i<rear.length-1;i++) {
        triangle(rear[0],rear[i],rear[i+1]);
        triangle(front[0],front[i+1],front[i]);
      }
    }
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
    geometry.computeVertexNormals();
    const skin=material.clone();
    skin.side=THREE.DoubleSide;
    const part=new THREE.Mesh(geometry,skin);
    part.castShadow=true; part.receiveShadow=true; body.add(part);
  }

  // Outer sills rise over each wheel, then taper into the carbon splitters.
  const sections=[
    [-2.65,1.18,1.06,.60],[-2.44,1.45,1.22,.44],[-2.14,1.52,1.30,.50],
    [-1.98,1.55,1.35,1.12],[-1.5,1.57,1.39,1.34],[-1.02,1.53,1.27,1.12],
    [-.85,1.42,1.10,.46],[.30,1.39,1.04,.44],[.90,1.51,1.21,.48],
    [1.07,1.53,1.33,1.12],[1.55,1.55,1.36,1.33],[2.03,1.5,1.24,1.12],
    [2.19,1.45,1.05,.42],[2.70,1.14,.76,.39]
  ];
  const rings=sections.map(([z,w,top,sill])=>[
    [-w*.77,.43,z],[-w,sill,z],[-w*.93,top,z],[-w*.53,top-.08,z],
    [0,top-.11,z],[w*.53,top-.08,z],[w*.93,top,z],[w,sill,z],[w*.77,.43,z]
  ]);
  surface(rings,paint,true);
  const canopy=[
    [-1.65,.68,1.25,1.30],[-.82,.99,1.17,1.76],[-.38,1.02,1.13,1.82],
    [.22,.98,1.11,1.80],[1.12,.90,1.13,1.23]
  ];
  surface(canopy.map(([z,w,base,roof])=>[
    [-w,base,z],[-w*.73,roof-.055,z],[-w*.53,roof,z],
    [w*.53,roof,z],[w*.73,roof-.055,z],[w,base,z]
  ]),glass,true);
  surface([[-.79,1.78],[-.38,1.84],[.22,1.82]].map(([z,h])=>
    [[-.52,h,z],[.52,h,z]]),paint);

  for(const side of [-1,1]) {
    // The light blades follow the shoulders and wrap around the rear corners.
    const ribbon=(points,thickness,material)=>surface(points.map(([x,y,z])=>
      [[side*x,y,z],[side*x,y-thickness,z]]),material);
    ribbon([[.24,1.02,-2.67],[.97,1.075,-2.67],[1.33,1.13,-2.53],[1.455,1.15,-2.40]],.32,carbon);
    ribbon([[.30,1.038,-2.685],[.96,1.096,-2.685],[1.34,1.153,-2.55],[1.46,1.17,-2.41]],.045,brakeLight);
    ribbon([[.73,.79,2.69],[1.11,.84,2.62],[1.32,.98,2.38]],.23,carbon);
    ribbon([[.77,.805,2.70],[1.12,.86,2.63],[1.32,.995,2.39]],.043,headlight);
    ribbon([[1.43,.65,.52],[1.45,.94,-.37],[1.48,1.08,-.84]],.19,carbon);
    surface([[-2.42,1.04,1.17],[-1.91,.98,1.31],[-.8,.79,1.72]].map(([z,x,y])=>
      [[side*x,y,z],[side*(x+.16),y-.045,z]]),paint);
    const mirror=new THREE.Mesh(new THREE.IcosahedronGeometry(1,0),paint);
    mirror.scale.set(.20,.095,.17); mirror.position.set(side*1.32,1.40,.52); body.add(mirror);
    const pipe=new THREE.Mesh(new THREE.CylinderGeometry(.102,.12,.19,12),metal);
    pipe.rotation.x=Math.PI/2; pipe.position.set(side*.62,.85,-2.69); body.add(pipe);
    const bore=new THREE.Mesh(new THREE.CircleGeometry(.080,12),carbon);
    bore.rotation.y=Math.PI; bore.position.set(side*.62,.85,-2.79); body.add(bore);
  }
  surface([[-2.77,1.20,.49],[-2.44,1.46,.45],[-2.22,1.45,.46]].map(([z,w,y])=>
    [[-w,y,z],[-w*.72,y-.09,z],[w*.72,y-.09,z],[w,y,z]]),carbon);
  for(const x of [-.86,-.43,0,.43,.86]) {
    const fin=new THREE.Mesh(new THREE.BoxGeometry(.045,.19,.58),carbon);
    fin.position.set(x,.43,-2.50); fin.rotation.x=-.12; body.add(fin);
  }
  const badge=document.createElement('canvas');badge.width=256;badge.height=56;
  const ink=badge.getContext('2d');ink.fillStyle='#151b1c';ink.fillRect(0,0,256,56);
  ink.fillStyle='#ece6da';ink.font='italic bold 39px sans-serif';ink.textAlign='center';ink.fillText('McLaren',128,43);
  const nameplate=new THREE.Mesh(new THREE.PlaneGeometry(.59,.13),new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(badge)}));
  nameplate.rotation.y=Math.PI; nameplate.position.set(0,.84,-2.68); body.add(nameplate);
}
