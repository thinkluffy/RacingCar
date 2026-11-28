// Draw the cabin in screen space, independent of the racing camera's boost FOV.
export function createCockpit(canvas) {
  const ctx = canvas.getContext('2d');
  let width = 0, height = 0, ratio = 1;
  function face(points, fill) {
    ctx.beginPath();
    points.forEach(([x,y], i) => i ? ctx.lineTo(x,y) : ctx.moveTo(x,y));
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
  }
  function gradient(top, bottom, from, to) {
    const shade = ctx.createLinearGradient(0, from, 0, to);
    shade.addColorStop(0, top);
    shade.addColorStop(1, bottom);
    return shade;
  }
  function plate(x,y,w,h,r,fill) {
    ctx.fillStyle = fill;
    ctx.beginPath(); ctx.roundRect(x,y,w,h,r); ctx.fill();
  }
  function line(points, color, thickness) {
    ctx.beginPath();
    points.forEach(([x,y],i) => i ? ctx.lineTo(x,y) : ctx.moveTo(x,y));
    ctx.strokeStyle = color; ctx.lineWidth = thickness; ctx.stroke();
  }
  function wheel(angle) {
    ctx.save(); ctx.translate(0,151); ctx.scale(.78,.78); ctx.rotate(angle);
    ctx.lineCap='round';
    ctx.beginPath(); ctx.arc(0,0,72,0,Math.PI*2);
    ctx.strokeStyle='#0b1013'; ctx.lineWidth=19; ctx.stroke();
    ctx.strokeStyle=gradient('#586267','#171f23',-80,58); ctx.lineWidth=14; ctx.stroke();
    for (const sign of [-1,1]) {
      face([[sign*5,-4],[sign*62,-26],[sign*66,-14],[sign*17,9]],'#788082');
      line([[sign*24,-3],[sign*57,-17]],'#293238',3);
      for(let i=0;i<4;i++) line([[sign*66,-19+i*6],[sign*74,-16+i*6]],'#171e21',2);
    }
    face([[-10,2],[10,2],[7,64],[-7,64]],'#3b4549');
    for(const sign of [-1,1]) {
      plate(sign*34-5,-14,10,7,2,'#151e21');
      plate(sign*34-2,-12,4,2,1,'#aaa99b');
    }
    plate(-16,-13,32,26,8,gradient('#566166','#283135',-13,13));
    line([[-6,-2],[0,4],[7,-3]],'#acb4b3',2);
    plate(-4,-80,8,15,2,'#f79953');
    ctx.restore();
  }
  function vent(x,y) {
    plate(x-45,y,90,19,8,'#657071');
    plate(x-43,y+1,86,17,7,'#111a1d');
    for(let i=0;i<3;i++) plate(x-37,y+4+i*4.5,74,1.4,1,'#536064');
    plate(x+3,y+3,8,12,2,'#8b9190');
  }
  return function render(enabled, speed, gear, nitro, steering) {
    if (canvas.hidden === enabled) {
      canvas.hidden = !enabled;
      document.body.classList.toggle('in-cockpit', enabled);
    }
    if (!enabled) return;
    const w=canvas.clientWidth, h=canvas.clientHeight;
    const dpr=Math.min(window.devicePixelRatio || 1,2);
    if(w!==width || h!==height || dpr!==ratio) {
      width=w; height=h; ratio=dpr;
      canvas.width=Math.round(w*dpr); canvas.height=Math.round(h*dpr);
    }
    ctx.setTransform(dpr,0,0,dpr,0,0); ctx.clearRect(0,0,w,h);
    // Keep the instrument cluster above the wheel and within narrow viewports.
    const scale=Math.min(w/350, h/165);
    const edge=w/(2*scale);
    ctx.translate(w/2,h-165*scale); ctx.scale(scale,scale);
    face([[-edge,63],[-117,38],[-101,13],[-82,6],[82,6],[101,13],[117,38],[edge,63],[edge,180],[-edge,180]],
      gradient('#555a55','#232e31',6,103));
    face([[-edge,78],[-115,51],[115,51],[edge,78],[edge,180],[-edge,180]],
      gradient('#3a4342','#131d20',48,160));
    for(const sign of [-1,1]) {
      line([[sign*111,68],[sign*edge,97]],'#b37850',1.4);
      line([[sign*111,71],[sign*edge,100]],'#101a1c',2);
      if(edge>265) vent(sign*Math.min(edge*.68,340),85);
    }
    face([[-112,52],[-96,17],[-79,11],[79,11],[96,17],[112,52],[104,83],[-104,83]],'#0c1417');
    plate(-96,20,192,57,7,'#41494a');
    plate(-93,22,186,52,5,gradient('#172628','#0b1518',22,74));
    ctx.fillStyle='#ecf5e6'; ctx.font='bold 30px monospace'; ctx.textAlign='right';
    ctx.fillText(String(speed).padStart(3,'0'),-17,63);
    ctx.font='bold 9px sans-serif'; ctx.fillStyle='#9dafad'; ctx.fillText('KM/H',-18,34);
    ctx.textAlign='center'; ctx.fillStyle='#ffaf68';ctx.font='bold 23px monospace';ctx.fillText(gear,10,58);
    ctx.font='bold 9px sans-serif';ctx.fillStyle='#b4c4bb';ctx.fillText('N₂',58,39);
    for(let i=0;i<8;i++) plate(34+i*6,48,4,10,1,i<nitro*.08?'#ed995d':'#344144');
    wheel(steering);
  };
}
