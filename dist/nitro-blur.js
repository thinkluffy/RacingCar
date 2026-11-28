import * as THREE from './vendor/three.module.js';

export function createNitroBlur(renderer) {
  const size=new THREE.Vector2();
  let frame, strength=0;
  const reducedMotion=window.matchMedia('(prefers-reduced-motion: reduce)');
  const pass=new THREE.Scene();
  const camera=new THREE.OrthographicCamera(-1,1,1,-1,0,1);
  const material=new THREE.ShaderMaterial({
    depthTest:false,depthWrite:false,toneMapped:false,
    uniforms:{frame:{value:null},stretch:{value:0},horizon:{value:.5}},
    vertexShader:`
      varying vec2 screenUV;
      void main() {
        screenUV=position.xy*.5+.5;
        gl_Position=vec4(position.xy,0.,1.);
      }`,
    fragmentShader:`
      uniform sampler2D frame;
      uniform float stretch, horizon;
      varying vec2 screenUV;
      void main() {
        vec2 ray=screenUV-vec2(.5,horizon);
        float edge=smoothstep(.21,.53,length(ray*vec2(1.,.8)));
        vec4 original=texture2D(frame,screenUV);
        if(edge<=0.) {
          gl_FragColor=original;
          return;
        }
        vec2 stepUV=ray*(stretch*edge/8.);
        vec4 sum=original*2.;
        for(int i=1;i<=8;i++) sum+=texture2D(frame,screenUV-stepUV*float(i));
        gl_FragColor=sum*.1;
      }`
  });
  // One triangle covers the drawing buffer, including after a fullscreen resize.
  const triangle=new THREE.BufferGeometry();
  triangle.setAttribute('position',new THREE.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3));
  const quad=new THREE.Mesh(triangle,material);
  quad.frustumCulled=false;
  pass.add(quad);

  return function apply(racing,boosting,speed,cockpit,dt) {
    if(!racing || reducedMotion.matches) { strength=0; return; }
    const target=boosting?.045+.03*Math.min(speed/76,1):0;
    strength=THREE.MathUtils.damp(strength,target,boosting?12:18,dt);
    if(strength<.001) return;

    renderer.getDrawingBufferSize(size);
    if(!frame || frame.image.width!==size.x || frame.image.height!==size.y) {
      frame?.dispose();
      frame=new THREE.FramebufferTexture(size.x,size.y);
      frame.minFilter=frame.magFilter=THREE.LinearFilter;
      material.uniforms.frame.value=frame;
    }
    // Copy the finished world image so antialiasing and tone mapping match the regular view.
    renderer.copyFramebufferToTexture(frame);
    material.uniforms.stretch.value=strength;
    material.uniforms.horizon.value=cockpit?.50:.57;
    renderer.render(pass,camera);
  };
}
