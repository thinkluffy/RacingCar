import {maxEngineRPM} from './engine-state.js';

// Draw the cabin independently of the world's boost FOV. Coordinates use a
// 165-unit-high dashboard, with the steering column at x=0.
export function createCockpit(canvas) {
  const shiftColors=['#83e8b2','#83e8b2','#ffc75b','#ff984d','#ff6359'];
  const ctx=canvas.getContext('2d');
  const dash=document.createElement('canvas'), wheel=document.createElement('canvas');
  const dashCtx=dash.getContext('2d'), wheelCtx=wheel.getContext('2d');
  let width=0, height=0, ratio=0, scale=1;

  function gradient(g,y1,y2,stops) {
    const paint=g.createLinearGradient(0,y1,0,y2);
    for(const [position,color] of stops) paint.addColorStop(position,color);
    return paint;
  }
  function fill(g,path,color) {
    g.fillStyle=color;
    g.fill(new Path2D(path));
  }
  function stroke(g,path,color,thickness) {
    g.strokeStyle=color; g.lineWidth=thickness;
    g.stroke(new Path2D(path));
  }

  function drawVent(g,x,y,angle) {
    g.save();
    g.translate(x,y); g.rotate(angle);
    const surround='M-10 -23 Q0 -28 10 -22 Q16 -15 14 2 L10 17 Q3 27 -6 21 Q-15 14 -15 -2 Q-16 -16 -10 -23Z';
    fill(g,surround,gradient(g,-24,23,[[0,'#b5bab8'],[.25,'#464e50'],[.65,'#202526'],[1,'#929491']]));
    g.scale(.81,.87); fill(g,surround,'#101517');
    for(let i=-2;i<=2;i++) {
      const y=i*6.2, half=10-Math.abs(i)*1.1;
      stroke(g,`M${-half} ${y-1} Q0 ${y+2} ${half} ${y-2}`,'#748080',1.5);
    }
    stroke(g,'M0 -14 L-1 12','#373f40',2.6);
    g.restore();
  }

  function drawDashboard(edge) {
    const g=dashCtx;
    g.fillStyle=gradient(g,9,165,[[0,'#707373'],[.14,'#41494a'],[.40,'#22292b'],[1,'#101416']]);
    const shoulder=`M${-edge} 42 C${-edge*.70} 41 -158 65 -106 36 Q-94 26 -87 13 Q-80 3 -62 4 L61 4 Q80 4 89 18 Q101 45 122 48 C161 58 ${edge*.71} 29 ${edge} 38`;
    g.fill(new Path2D(shoulder+` L${edge} 180 H${-edge}Z`));
    stroke(g,shoulder,'#93948b',1.2);
    for(const side of [-1,1]) {
      g.save(); g.scale(side,1);
      const sweep=`M85 65 C132 97 199 59 ${edge} 55`;
      fill(g,sweep+` L${edge} 66 C204 68 139 111 82 76 Z`,gradient(g,55,98,[[0,'#636b6b'],[.48,'#363c3f'],[1,'#181e20']]));
      stroke(g,sweep,'#a9afaa',1.25);
      g.setLineDash([2.4,2.8]);
      stroke(g,`M100 83 C157 108 219 74 ${edge} 70`,'#b16c44',1.05);
      g.setLineDash([]);
      g.restore();
    }
    // Keep the jet-style vents beside the binnacle, clear of the windscreen.
    drawVent(g,-Math.min(edge*.76,252),80,-.32);
    drawVent(g,Math.min(edge*.70,175),78,.27);
    if(edge>360) drawVent(g,edge-64,66,.36);

    const hood='M-96 52 Q-93 28 -83 15 Q-77 7 -62 7 H62 Q77 7 84 16 Q94 31 96 52 L83 66 H-82Z';
    fill(g,hood,gradient(g,6,66,[[0,'#575e60'],[.20,'#303639'],[.72,'#151a1c'],[1,'#465052']]));
    const bezel='M-88 46 L-79 20 Q-75 12 -63 12 H63 Q75 12 79 20 L88 46 L78 63 H-78Z';
    fill(g,bezel,'#070e12'); stroke(g,bezel,'#657074',1.2);
    g.fillStyle='#283237'; g.fillRect(-69,33,138,3);
    g.fillStyle='#aab8ba'; g.font='bold 8px sans-serif'; g.textAlign='left';
    g.fillText('RPM',-66,28); g.fillText('KM/H',-77,55); g.fillText('N₂',34,47);
  }

  function drawWheel(g) {
    const rim='M-62 -25 C-46 -50 42 -50 61 -26 C79 -6 78 14 64 32 Q52 46 34 47 H-34 Q-53 45 -65 30 C-78 14 -78 -7 -62 -25Z';
    g.lineJoin='round'; g.lineCap='round';
    const metal=gradient(g,-30,45,[[0,'#b5bcb9'],[.32,'#646d70'],[.6,'#383f42'],[1,'#899091']]);
    // Bare spokes and column-mounted shift paddles keep the rim uncluttered.
    fill(g,'M-67 -5 L-19 3 L-4 17 L-45 11 L-66 5Z',metal);
    fill(g,'M67 -5 L19 3 L4 17 L45 11 L66 5Z',metal);
    fill(g,'M-21 10 L-7 41 L8 41 L22 9 L12 12 L0 31 L-12 12Z',metal);
    stroke(g,rim,'#080b0c',14);
    stroke(g,rim,gradient(g,-44,51,[[0,'#667073'],[.16,'#353b3f'],[.5,'#23282b'],[.82,'#303638'],[1,'#555e60']]),10);
    for(const side of [-1,1]) {
      g.save(); g.scale(side,1);
      stroke(g,'M62 -23 Q78 -2 67 19','#161c1f',11);
      g.setLineDash([1.4,3.1]);
      stroke(g,'M60 -24 Q75 -4 65 20','#ba7752',1.4);
      g.setLineDash([]); g.restore();
    }
    const hub='M-29 -8 Q-24 -16 -9 -15 L16 -14 Q30 -12 30 -5 L24 9 L10 22 Q1 27 -9 21 L-24 9Z';
    fill(g,hub,gradient(g,-16,24,[[0,'#4a5051'],[.37,'#292f32'],[1,'#141a1c']]));
    stroke(g,hub,'#505658',.8);
    g.textAlign='center'; g.fillStyle='#eef0eb'; g.font='italic bold 10px sans-serif'; g.fillText('McLaren',-2,4);
    fill(g,'M13 -2 Q19 -8 25 -6 Q23 -3 19 -1 Q21 -5 13 -2Z','#ff803c');
    stroke(g,'M-2 -44 L2 -44','#ff8840',8);
  }

  function resize(w,h,dpr) {
    width=w; height=h; ratio=dpr;
    scale=Math.min(w/350,h/165);
    const density=scale*dpr;
    canvas.width=dash.width=Math.round(w*dpr);
    canvas.height=dash.height=Math.round(h*dpr);
    const edge=w/(2*scale);
    dashCtx.setTransform(density,0,0,density,w*dpr/2,(h-165*scale)*dpr);
    drawDashboard(edge);
    for(const side of [-1,1]) {
      dashCtx.save(); dashCtx.scale(side,1);
      fill(dashCtx,'M45 112 L49 89 Q52 83 57 86 L57 108 L53 121Z','#525c60');
      stroke(dashCtx,'M50 91 L54 89','#b8c1c0',1.4);
      dashCtx.restore();
    }
    wheel.width=Math.ceil(168*density); wheel.height=Math.ceil(118*density);
    wheelCtx.setTransform(density,0,0,density,84*density,59*density);
    drawWheel(wheelCtx);
  }

  return function render(enabled,speed,engine,nitro,steering) {
    if(canvas.hidden===enabled) {
      canvas.hidden=!enabled;
      document.body.classList.toggle('in-cockpit',enabled);
    }
    if(!enabled) return;
    const w=canvas.clientWidth,h=canvas.clientHeight,dpr=Math.min(window.devicePixelRatio||1,2);
    if(!w || !h) return;
    if(w!==width || h!==height || dpr!==ratio) resize(w,h,dpr);
    ctx.setTransform(1,0,0,1,0,0); ctx.clearRect(0,0,canvas.width,canvas.height);
    ctx.drawImage(dash,0,0);
    const density=scale*dpr;
    ctx.setTransform(density,0,0,density,w*dpr/2,(h-165*scale)*dpr);
    ctx.fillStyle='#e4eeec'; ctx.font='bold 13px monospace'; ctx.textAlign='right';
    ctx.fillText(String(Math.round(engine.rpm/10)*10),-5,29);
    ctx.fillStyle='#98cfc8'; ctx.fillRect(-69,33,138*engine.rpm/maxEngineRPM,3);
    for(let i=0;i<shiftColors.length;i++) {
      ctx.fillStyle=i<engine.lamps?shiftColors[i]:'#303b40';
      ctx.fillRect(9+i*12,19,9,8);
    }
    ctx.textAlign='right'; ctx.font='bold 24px monospace'; ctx.fillStyle='#f1f7f5';
    ctx.fillText(String(speed).padStart(3,'0'),-5,59);
    ctx.textAlign='center'; ctx.font='bold 24px monospace'; ctx.fillStyle='#ff974b'; ctx.fillText(engine.gear,13,58);
    for(let i=0;i<8;i++) {
      ctx.fillStyle=nitro>i*12.5?'#ff984d':'#354044';
      ctx.fillRect(32+i*4.7,51,3.5,6);
    }
    ctx.translate(0,127); ctx.rotate(steering);
    ctx.drawImage(wheel,-84,-59,wheel.width/density,wheel.height/density);
  };
}
