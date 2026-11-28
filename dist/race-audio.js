// Keep all sources behind one mute control. Audio starts on a user gesture.
export function createRaceAudio() {
  let context, master, engine, engineGain, squeal, squealGain, noiseFilter, cue;
  function start() {
    if (!context) {
      const Audio=window.AudioContext || window.webkitAudioContext;
      if(!Audio) return;
      context=new Audio();
      master=context.createGain(); master.connect(context.destination);
      engine=context.createOscillator(); engine.type='sawtooth';
      const engineFilter=context.createBiquadFilter(); engineFilter.frequency.value=650;
      engineGain=context.createGain(); engineGain.gain.value=0;
      engine.connect(engineFilter).connect(engineGain).connect(master); engine.start();
      squealGain=context.createGain(); squealGain.gain.value=0; squealGain.connect(master);
      squeal=context.createOscillator(); squeal.type='triangle'; squeal.connect(squealGain); squeal.start();
      const noise=context.createBuffer(1,context.sampleRate,context.sampleRate);
      const data=noise.getChannelData(0);
      for(let i=0;i<data.length;i++) data[i]=Math.random()*2-1;
      const scrape=context.createBufferSource(); scrape.buffer=noise; scrape.loop=true;
      noiseFilter=context.createBiquadFilter(); noiseFilter.type='bandpass'; noiseFilter.Q.value=2.5;
      scrape.connect(noiseFilter).connect(squealGain); scrape.start();
    }
    if(context.state!=='running') context.resume().catch(()=>{});
  }
  function stopCue() {
    if(cue) { cue.stop(); cue=null; }
  }
  return {
    start, stopCue,
    mute(muted) { if(master) master.gain.setTargetAtTime(muted?0:1,context.currentTime,.008); },
    countdown(go) {
      if(!context) return;
      stopCue();
      const now=context.currentTime, end=now+(go?.36:.12);
      const tone=context.createOscillator(), volume=context.createGain();
      tone.frequency.value=go?1040:660;
      volume.gain.setValueAtTime(.0001,now); volume.gain.exponentialRampToValueAtTime(.13,now+.008);
      volume.gain.exponentialRampToValueAtTime(.0001,end);
      tone.connect(volume).connect(master); cue=tone;
      tone.onended=()=>{tone.disconnect();volume.disconnect();if(cue===tone)cue=null;};
      tone.start(now);tone.stop(end);
    },
    update(racing,speed,slip) {
      if(!context) return;
      const now=context.currentTime;
      engineGain.gain.setTargetAtTime(racing?.018+speed*.0003:0,now,.06);
      engine.frequency.setTargetAtTime(35+speed*2.4,now,.08);
      const strength=slip*Math.min(speed/42,1);
      squealGain.gain.setTargetAtTime(racing?strength*.064:0,now,.04);
      const pitch=550+strength*510+Math.sin(now*23)*22;
      squeal.frequency.setTargetAtTime(pitch,now,.035);
      noiseFilter.frequency.setTargetAtTime(pitch*1.6,now,.04);
    }
  };
}
