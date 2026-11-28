import assert from 'node:assert/strict';
import * as THREE from '../game/vendor/three.module.js';
import {buildNordVenue,nordSamples} from '../game/nordschleife.js';

export function verifyNordScenery(frame) {
  const venue=new THREE.Group();
  // Section boards only need a canvas for their text texture.
  globalThis.document={createElement:()=>({getContext:()=>({fillRect(){},fillText(){}})})};
  try {buildNordVenue(venue,frame);} finally {delete globalThis.document;}

  const route=Array.from({length:nordSamples},(_,i)=>frame(i/nordSamples).p);
  let trees=0,terraces=0;
  const matrix=new THREE.Matrix4(),position=new THREE.Vector3(),scale=new THREE.Vector3(),rotation=new THREE.Quaternion();
  const sample=new THREE.Vector3(),nearest=new THREE.Vector2();
  function assertClear(x,z,radius,label) {
    const clearance=14+radius;
    for(let i=0;i<route.length;i++) {
      const a=route[i],b=route[(i+1)%route.length];
      if(x<Math.min(a.x,b.x)-clearance || x>Math.max(a.x,b.x)+clearance ||
         z<Math.min(a.z,b.z)-clearance || z>Math.max(a.z,b.z)+clearance) continue;
      const dx=b.x-a.x,dz=b.z-a.z;
      const t=THREE.MathUtils.clamp(((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz),0,1);
      nearest.set(a.x+t*dx-x,a.z+t*dz-z);
      assert(nearest.lengthSq()>clearance**2,label+' intrudes on road at segment '+i);
    }
  }
  for(const mesh of venue.children.filter(child=>child.isInstancedMesh)) {
    for(let i=0;i<mesh.count;i++) {
      mesh.getMatrixAt(i,matrix);
      matrix.decompose(position,rotation,scale);
      if(mesh.geometry.type==='ConeGeometry' || mesh.geometry.type==='IcosahedronGeometry' && scale.x>1) {
        assertClear(position.x,position.z,scale.x,'Canopy');
        trees++;
      } else if(mesh.geometry.type==='BoxGeometry' && scale.z>=40) {
        // Bound each metre of the oriented terrace, including the roof overhang.
        const slices=Math.ceil(scale.z);
        for(let j=0;j<slices;j++) {
          sample.set(0,0,(j+.5)/slices-.5).applyMatrix4(matrix);
          assertClear(sample.x,sample.z,Math.hypot(scale.x/2,scale.z/(2*slices)),'Terrace');
        }
        terraces++;
      }
    }
  }
  assert(trees>1000 && terraces>=13,'Forest and covered T13 terrace must both be present');
  console.log('Nordschleife clearance verified for',trees,'tree crowns and',terraces,'terrace sections');
}
