import * as THREE from './vendor/three.module.js';

function loop(points) {
  return new THREE.CatmullRomCurve3(points.map(([x,z])=>new THREE.Vector3(x,.12,z)),true);
}
const road=loop([[-120,-65],[-121,8],[-115,80],[-90,125],[-43,145],[-8,137],
  [13,103],[53,103],[106,131],[153,102],[165,45],[127,21],[94,-6],
  [131,-57],[119,-101],[59,-114],[22,-148],[-55,-145],[-108,-116]]);
export function coastPoint(t) {return road.getPoint(THREE.MathUtils.euclideanModulo(t,1));}

export function buildCoast(scene) {
  const mat=color=>new THREE.MeshStandardMaterial({color,flatShading:true,roughness:.88});
  function add(geo,material,x,y,z,parent=scene){
    const mesh=new THREE.Mesh(geo,material);mesh.position.set(x,y,z);parent.add(mesh);return mesh;
  }
  const tide={value:0};
  const waterLevel=-2.7;
  const swell='float swell(vec2 p,float t){return .38*sin(dot(p,vec2(.069,.041))-t*1.23)+.17*sin(dot(p,vec2(-.032,.11))-t*1.52);}';
  const sea=new THREE.ShaderMaterial({
    uniforms:{tide}, vertexShader:swell+`
      uniform float tide; varying vec2 waterXZ;
      void main(){vec3 p=position; waterXZ=p.xz; p.y+=swell(p.xz,tide);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
    fragmentShader:swell+`
      uniform float tide; varying vec2 waterXZ;
      void main(){
        float height=swell(waterXZ,tide);
        float ripple=sin(dot(waterXZ,vec2(.17,.24))-2.3*tide+.9*sin(waterXZ.x*.07));
        vec3 water=mix(vec3(.027,.31,.41),vec3(.07,.53,.56),.5+height*.9);
        float crest=smoothstep(.38,.54,height)*smoothstep(.3,.95,ripple);
        gl_FragColor=vec4(water+crest*vec3(.21,.26,.24),1.);
        #include <colorspace_fragment>
      }`
  });
  const oceanGeometry=new THREE.PlaneGeometry(3900,3900,160,160);
  oceanGeometry.rotateX(-Math.PI/2);
  add(oceanGeometry,sea,0,waterLevel,0);
  const rim=loop([[-148,-74],[-146,9],[-151,87],[-115,154],[-37,176],[26,151],
    [64,143],[117,164],[188,128],[197,47],[165,-27],[171,-88],[125,-139],
    [64,-150],[15,-182],[-68,-179],[-135,-139]]);
  const n=160, points=rim.getPoints(n).slice(0,-1);
  function ring(inner,y0,outer,y1,material) {
    const coords=[],uv=[];
    for(let i=0;i<n;i++){
      const a=points[i],b=points[(i+1)%n];
      const vertex=(p,s,y)=>[p.x*s,y,p.z*s];
      const v=[vertex(a,inner,y0),vertex(b,inner,y0),vertex(b,outer,y1),vertex(a,outer,y1)];
      for(const k of [0,1,2,0,2,3]) {
        coords.push(...v[k]); uv.push((i+(k===1||k===2?1:0))/n,k>=2?1:0);
      }
    }
    const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(coords,3));geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geo.computeVertexNormals();
    material.side=THREE.DoubleSide;add(geo,material,0,0,0).receiveShadow=true;
  }
  const land=new THREE.Shape(points.map(p=>new THREE.Vector2(p.x,-p.z)));
  const island=add(new THREE.ShapeGeometry(land),mat(0xc4b987),0,-.35,0);
  island.rotation.x=-Math.PI/2;island.receiveShadow=true;
  ring(1,-.35,1.18,-5.0,mat(0xe9cc94));
  const surf=new THREE.ShaderMaterial({uniforms:{tide},transparent:true,depthWrite:false,
    vertexShader:swell+`uniform float tide; varying vec2 beach;
      void main(){beach=uv;vec3 p=position;p.y+=swell(p.xz,tide);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
    fragmentShader:`uniform float tide;varying vec2 beach;
      void main(){
        float wave=fract(beach.y*2.6+tide*.24+.16*sin(beach.x*75.398));
        float foam=smoothstep(.68,.90,wave)*(1.-smoothstep(.90,1.,wave));
        float fringe=smoothstep(0.,.17,beach.y)*(1.-smoothstep(.65,1.,beach.y));
        gl_FragColor=vec4(.76,.94,.89,fringe*(.14+.68*foam));
        #include <colorspace_fragment>
      }`});
  ring(1.055,waterLevel+.27,1.24,waterLevel+.27,surf);

  const chalk=mat(0xf6eee0),coral=mat(0xce4836),slate=mat(0x314757),wood=mat(0x876443);
  function tower(x,z){
    for(let i=0;i<5;i++)add(new THREE.CylinderGeometry(3.25-i*.26,3.51-i*.26,4.6,12),i%2?coral:chalk,x,1.95+i*4.6,z);
    add(new THREE.CylinderGeometry(3.1,3.1,.65,12),slate,x,23,z);
    add(new THREE.CylinderGeometry(1.75,1.75,2.8,8),new THREE.MeshBasicMaterial({color:0xffeabd}),x,24.6,z);
    for(let i=0;i<8;i++)add(new THREE.CylinderGeometry(.12,.12,2.9,5),slate,x+1.8*Math.cos(i*Math.PI/4),24.6,z+1.8*Math.sin(i*Math.PI/4));
    add(new THREE.ConeGeometry(2.9,2.2,12),coral,x,27.05,z);
  }
  tower(-138,53);
  const leaf=mat(0x34855f),trunk=new THREE.CylinderGeometry(.39,.69,9,7);
  const frond=new THREE.BufferGeometry();
  frond.setAttribute('position',new THREE.Float32BufferAttribute([0,0,0, 2.8,1,.9, 3,.4,0, 0,0,0, 3,.4,0, 2.8,1,-.9, 2.8,1,.9, 6,-1.3,0, 3,.4,0, 3,.4,0, 6,-1.3,0, 2.8,1,-.9],3));
  frond.computeVertexNormals();leaf.side=THREE.DoubleSide;
  const palms=[[-94,-77],[-94,-39],[-93,1],[-88,46],[-77,75],[-44,110],[8,77],[69,66],[127,74],[105,-33],[60,-88],[-58,-107]];
  const crowns=new THREE.InstancedMesh(frond,leaf,palms.length*8),dummy=new THREE.Object3D();
  palms.forEach(([x,z],i)=>{
    add(trunk,wood,x,4,z).rotation.z=.07;
    for(let k=0;k<8;k++){
      dummy.position.set(x-.29,8.5,z);dummy.rotation.set(0,k*Math.PI/4+i*.6,k%2?.12:-.10);dummy.updateMatrix();
      crowns.setMatrixAt(i*8+k,dummy.matrix);
    }
  });scene.add(crowns);
  // Sails and hulls provide depth cues against the open-water horizon.
  const sail=new THREE.BufferGeometry();
  sail.setAttribute('position',new THREE.Float32BufferAttribute([0,0,0, 0,13,0, 7,.5,0],3));sail.computeVertexNormals();
  const canvas=mat(0xfff3d5);canvas.side=THREE.DoubleSide;
  const hullShape=new THREE.SphereGeometry(1,8,5),mastShape=new THREE.CylinderGeometry(.09,.11,13.3,5);
  const wakeShape=new THREE.BufferGeometry();
  wakeShape.setAttribute('position',new THREE.Float32BufferAttribute([
    -3,0,0,-16,0,3.4,-16,0,4.4, -3,0,0,-16,0,-4.4,-16,0,-3.4
  ],3));
  wakeShape.setAttribute('color',new THREE.Float32BufferAttribute([
    1,1,1,.7, 1,1,1,0, 1,1,1,.06, 1,1,1,.7, 1,1,1,.06, 1,1,1,0
  ],4));
  const spray=new THREE.MeshBasicMaterial({color:0xdbf7ef,vertexColors:true,transparent:true,side:THREE.DoubleSide,depthWrite:false});
  const boats=Array.from({length:6},()=>{
    const boat=new THREE.Group(); scene.add(boat);
    add(hullShape,slate,0,.2,0,boat).scale.set(5.3,1.2,1.65);
    add(sail,canvas,-2,1.1,0,boat); add(mastShape,wood,-2,7.5,0,boat);
    add(wakeShape,spray,0,.32,0,boat);
    return boat;
  });
  const stone=mat(0x698788);
  for(let i=0;i<13;i++){
    const angle=i*.55,radius=550+i%4*95;
    const rock=add(new THREE.IcosahedronGeometry(1,0),stone,Math.cos(angle)*radius,-16,Math.sin(angle)*radius);
    rock.scale.set(53+i%4*15,30+i%3*11,45);
  }
  function animate(dt) {
    tide.value+=dt;
    const t=tide.value;
    boats.forEach((boat,i)=>{
      const a=2.97+i*Math.PI/3+t*(.018+i*.0016);
      const rx=225+(i%3)*20,rz=214+(i%2)*28;
      const x=rx*Math.cos(a),z=rz*Math.sin(a);
      const u=.069*x+.041*z-t*1.23,v=-.032*x+.11*z-t*1.52;
      boat.position.set(x,waterLevel+.38*Math.sin(u)+.17*Math.sin(v),z);
      boat.rotation.order='YXZ';
      boat.rotation.set(.052*Math.cos(v),Math.atan2(-rz*Math.cos(a),-rx*Math.sin(a)),.034*Math.cos(u));
    });
  }
  animate(0);
  return animate;
}
