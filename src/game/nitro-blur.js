import * as THREE from './vendor/three.module.js';

export function createNitroBlur(renderer) {
  const size=new THREE.Vector2();
  let frame;
  const pass=new THREE.Scene();
  const camera=new THREE.OrthographicCamera(-1,1,1,-1,0,1);
  const material=new THREE.ShaderMaterial({
    depthTest:false,depthWrite:false,toneMapped:false,
    uniforms:{frame:{value:null},stretch:{value:0},horizon:{value:.5},clock:{value:0},aspect:{value:1}},
    vertexShader:`
      varying vec2 screenUV;
      void main() {
        screenUV=position.xy*.5+.5;
        gl_Position=vec4(position.xy,0.,1.);
      }`,
    fragmentShader:`
      uniform sampler2D frame;
      uniform float stretch, horizon, clock, aspect;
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
        // Short, staggered streaks travel out from the clear driving line.
        vec2 direction=ray*vec2(aspect,1.);
        float angle=(atan(direction.y,direction.x)/6.2831853+.5)*80.;
        float seed=fract(sin(mod(floor(angle),80.)*45.71)*4375.23);
        float lane=abs(fract(angle)-(.25+.5*seed));
        float line=1.-smoothstep(.012,.065,lane);
        float phase=fract(length(direction)*1.45-clock*(.8+.7*seed)+seed*17.);
        float dash=smoothstep(.60,.92,phase)*(1.-smoothstep(.92,1.,phase));
        float highlight=line*dash*edge*stretch*2.6;
        gl_FragColor=vec4(mix(sum.rgb*.1,vec3(.74,.92,1.),highlight),original.a);
      }`
  });
  // One triangle covers the drawing buffer, including after a fullscreen resize.
  const triangle=new THREE.BufferGeometry();
  triangle.setAttribute('position',new THREE.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3));
  const quad=new THREE.Mesh(triangle,material);
  quad.frustumCulled=false;
  pass.add(quad);

  return function apply(strength,speed,cockpit,time) {
    if(strength<.012) return;

    renderer.getDrawingBufferSize(size);
    if(!frame || frame.image.width!==size.x || frame.image.height!==size.y) {
      frame?.dispose();
      frame=new THREE.FramebufferTexture(size.x,size.y);
      frame.minFilter=frame.magFilter=THREE.LinearFilter;
      material.uniforms.frame.value=frame;
    }
    // Copy the finished world image so antialiasing and tone mapping match the regular view.
    renderer.copyFramebufferToTexture(frame);
    material.uniforms.stretch.value=strength*(.11+.065*Math.min(speed/76,1))*(cockpit?.85:1);
    material.uniforms.horizon.value=cockpit?.50:.57;
    material.uniforms.clock.value=time;
    material.uniforms.aspect.value=size.x/size.y;
    renderer.render(pass,camera);
  };
}
