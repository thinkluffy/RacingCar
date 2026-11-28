import * as THREE from './vendor/three.module.js';

const redLamp=new THREE.MeshBasicMaterial({color:0xff2933,toneMapped:false});

// Each cross section gives the longitudinal position, half-width and upper surface height.
function shell(group,sections,material,base,shoulderRatio=.78) {
  const rows=sections.map(([z,w,h])=>[
    [-w*.86,base,z],[-w,base+(h-base)*.52,z],[-w*shoulderRatio,h-.06,z],
    [-w*.46,h,z],[w*.46,h,z],[w*shoulderRatio,h-.06,z],[w,base+(h-base)*.52,z],[w*.86,base,z]
  ]);
  const positions=[];
  function face(a,b,c){positions.push(...a,...b,...c);}
  for(let i=1;i<rows.length;i++)for(let j=0;j<8;j++){
    const k=(j+1)%8,a=rows[i-1],b=rows[i];face(a[j],a[k],b[j]);face(b[j],a[k],b[k]);
  }
  for(let j=1;j<7;j++){
    const a=rows[0],b=rows.at(-1);face(a[0],a[j+1],a[j]);face(b[0],b[j],b[j+1]);
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geo.computeVertexNormals();
  const skin=material.clone();skin.side=THREE.DoubleSide;
  const mesh=new THREE.Mesh(geo,skin);mesh.castShadow=true;mesh.receiveShadow=true;group.add(mesh);
}
function part(group,geometry,mat,x,y,z) {
  const mesh=new THREE.Mesh(geometry,mat);mesh.position.set(x,y,z);group.add(mesh);return mesh;
}
function bar(g,mat,x,y,z,w,h,d,tilt=0){
  const mesh=part(g,new THREE.BoxGeometry(w,h,d),mat,x,y,z);mesh.rotation.z=tilt;return mesh;
}
function lens(g,mat,x,y,z,w,h,depth) {
  const mesh=part(g,new THREE.SphereGeometry(1,10,6),mat,x,y,z);mesh.scale.set(w,h,depth);return mesh;
}
export function buildFerrari(g,{paint,glass,carbon,headlight}) {
  g.name='Ferrari';
  shell(g,[[-2.57,1.30,1.17],[-2.16,1.54,1.39],[-1.49,1.55,1.43],[-.64,1.36,1.11],[.7,1.39,1.06],[1.55,1.54,1.32],[2.56,1.23,.79]],paint,.49);
  shell(g,[[-1.78,.78,1.31],[-.77,.98,1.79],[-.15,1,1.85],[.28,.99,1.83],[1.12,.91,1.19]],glass,1.05);
  shell(g,[[-.75,.70,1.79],[-.15,.72,1.88],[.26,.70,1.85]],paint,1.76);
  bar(g,carbon,0,.67,-2.55,2.53,.24,.15);
  for(const side of [-1,1]){
    for(const x of [.83,1.13]){
      lens(g,carbon,side*x,1.04,-2.57,.149,.149,.055);
      lens(g,redLamp,side*x,1.04,-2.625,.117,.117,.038);
    }
    bar(g,headlight,side*.98,.84,2.42,.46,.075,.34,side*.10);
    bar(g,carbon,side*1.40,.88,-.62,.11,.29,.79);
  }
}
export function buildPorsche(g,{paint,glass,carbon,headlight}) {
  g.name='Porsche';
  shell(g,[[-2.49,1.09,.96],[-2.36,1.40,1.21],[-1.55,1.54,1.39],[-.45,1.34,1.23],[.64,1.34,1.20],[1.60,1.47,1.30],[2.32,1.29,.99],[2.55,.96,.79]],paint,.48);
  shell(g,[[-2.03,.76,1.25],[-1.27,.96,1.70],[-.62,1.04,1.99],[.03,1.05,2.04],[.43,1,1.96],[1.17,.91,1.25]],glass,1.13,.84);
  shell(g,[[-1.23,.65,1.73],[-.61,.77,2.01],[.03,.78,2.06],[.40,.72,1.99]],paint,1.65);
  for(const side of [-1,1]){
    lens(g,paint,side*1.03,1.09,1.84,.39,.34,.65);
    lens(g,headlight,side*1.03,1.13,2.31,.242,.229,.19);
    bar(g,carbon,side*.76,1.37,-2.0,.12,.53,.17);
  }
  bar(g,carbon,0,1.65,-2.03,2.95,.12,.48);
  bar(g,redLamp,0,1.02,-2.45,2.28,.072,.12);
}
export function buildLamborghini(g,{paint,glass,carbon,headlight}) {
  g.name='Lamborghini';
  shell(g,[[-2.60,1.39,1.15],[-2.28,1.56,1.31],[-1.52,1.57,1.37],[-.4,1.44,1.05],[1.40,1.49,1.08],[2.39,1.36,.77],[2.82,.85,.56]],paint,.43,.91);
  shell(g,[[-1.75,.92,1.27],[-.85,1.08,1.64],[.21,1.01,1.68],[1.50,.94,1.04]],glass,1,.80);
  bar(g,paint,0,1.66,-.31,1.48,.095,1.07);
  bar(g,carbon,0,.89,-2.59,2.65,.39,.10);
  for(const side of [-1,1]){
    bar(g,redLamp,side*.89,.97,-2.653,.68,.056,.055);
    for(const branch of [-1,1])
      bar(g,redLamp,side*.47,.97+branch*.078,-2.653,.28,.05,.055,-side*branch*.57);
    bar(g,headlight,side*1.03,.83,2.23,.54,.06,.26,-side*.17);
    bar(g,carbon,side*1.45,.78,-.49,.13,.37,.87);
  }
  for(let i=0;i<4;i++)bar(g,carbon,0,1.34+i*.067,-1.75+i*.22,1.43,.07,.14);
}

export function buildAstonMartin(g,{paint,glass,carbon,headlight}) {
  g.name='Aston Martin';
  shell(g,[[-2.58,1.22,1.10],[-1.85,1.51,1.37],[-.65,1.39,1.16],[.6,1.40,1.22],[1.72,1.50,1.21],[2.68,1.21,.86]],paint,.47);
  shell(g,[[-2.03,.83,1.30],[-1.12,.99,1.84],[-.39,1.02,1.88],[.61,.89,1.25]],glass,1.14);
  shell(g,[[-1.12,.72,1.84],[-.79,.78,1.91],[-.40,.72,1.88]],paint,1.80);
  bar(g,carbon,0,.70,2.64,1.87,.34,.10);
  for(const side of [-1,1]) {
    bar(g,headlight,side*1.07,.95,2.40,.48,.085,.32,side*.15);
    bar(g,redLamp,side*.85,1.03,-2.58,.76,.075,.09,-side*.12);
    bar(g,carbon,side*1.41,.94,.66,.10,.14,.51);
  }
}

export function buildAudi(g,{paint,glass,carbon,headlight}) {
  g.name='Audi R8';
  shell(g,[[-2.57,1.40,1.14],[-1.64,1.53,1.35],[-.76,1.45,1.16],[.63,1.42,1.09],[1.64,1.49,1.17],[2.51,1.33,.87]],paint,.46);
  shell(g,[[-1.84,.89,1.29],[-.95,1.02,1.75],[.12,1.07,1.81],[1.22,.92,1.13]],glass,1.07);
  bar(g,paint,0,1.79,-.37,1.48,.09,1.03);
  for(const side of [-1,1]) {
    bar(g,carbon,side*1.42,1.02,-.82,.15,.57,.72);
    bar(g,redLamp,side*.91,1.02,-2.58,.70,.10,.10);
    bar(g,headlight,side*.96,.95,2.46,.56,.09,.14);
    bar(g,carbon,side*.99,.69,-2.55,.70,.23,.13);
  }
  bar(g,carbon,0,.69,2.50,1.45,.34,.13);
}
