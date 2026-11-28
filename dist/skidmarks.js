import * as THREE from './vendor/three.module.js';

// Each slot stores one cross-section interval for both back wheels.
export function createSkidmarks(scene) {
  const slots=1200, vertices=12;
  const positions=new Float32Array(slots*vertices*3);
  const times=new Float32Array(slots*vertices);
  const geometry=new THREE.BufferGeometry();
  const position=new THREE.BufferAttribute(positions,3).setUsage(THREE.DynamicDrawUsage);
  const birth=new THREE.BufferAttribute(times,1).setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('position',position); geometry.setAttribute('birth',birth);
  geometry.setDrawRange(0,0);
  const material=new THREE.ShaderMaterial({
    uniforms:{clock:{value:0}}, transparent:true, depthWrite:false, side:THREE.DoubleSide,
    polygonOffset:true, polygonOffsetFactor:-2, polygonOffsetUnits:-2,
    vertexShader:'attribute float birth; uniform float clock; varying float age; void main(){age=clock-birth;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'varying float age; void main(){float alpha=0.58*(1.-smoothstep(12.,22.,age));if(alpha<.01)discard;gl_FragColor=vec4(.054,.067,.062,alpha);}'
  });
  const mesh=new THREE.Mesh(geometry,material); mesh.frustumCulled=false; scene.add(mesh);
  let next=0,count=0,previous=null;
  return {
    reset() { next=0; count=0; previous=null; geometry.setDrawRange(0,0); },
    update(car,active,time,visible) {
      if (visible && !mesh.visible && count>0) {
        // Include marks laid down while the cockpit camera hid this mesh.
        position.addUpdateRange(0, count*vertices*3);
        birth.addUpdateRange(0, count*vertices);
        position.needsUpdate=true;
        birth.needsUpdate=true;
      }
      mesh.visible=visible;
      material.uniforms.clock.value=time;
      if(!active) { previous=null; return; }
      const sin=Math.sin(car.rotation.y), cos=Math.cos(car.rotation.y);
      const rearX=car.position.x-1.5*sin, rearZ=car.position.z-1.5*cos;
      if(previous && Math.hypot(previous.x-rearX,previous.z-rearZ)<.55) return;
      const rearHeight=car.position.y+.195+1.5*Math.sin(car.rotation.x);
      const edges=[-1.56,-1.2,1.2,1.56].map(offset=>[rearX+cos*offset,rearHeight+offset*Math.sin(car.rotation.z),rearZ-sin*offset]);
      if(previous && Math.hypot(previous.x-rearX,previous.z-rearZ)<5) {
        let cursor=next*vertices*3;
        for(const i of [0,2]) {
          for(const point of [previous.edges[i],edges[i],edges[i+1],previous.edges[i],edges[i+1],previous.edges[i+1]]) {
            positions.set(point,cursor); cursor+=3;
          }
        }
        times.fill(time,next*vertices,(next+1)*vertices);
        if (visible) {
          position.addUpdateRange(next*vertices*3,vertices*3);
          birth.addUpdateRange(next*vertices,vertices);
          position.needsUpdate=true;
          birth.needsUpdate=true;
        }
        next=(next+1)%slots; count=Math.min(slots,count+1); geometry.setDrawRange(0,count*vertices);
      }
      previous={x:rearX,z:rearZ,edges};
    }
  };
}
