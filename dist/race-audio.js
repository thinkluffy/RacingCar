// Keep all sources behind one mute control. Audio starts on a user gesture.
export function createRaceAudio() {
  let context, master, engine, engineGain, rubberGain, scrubFilter, cue;
  function start() {
    if (!context) {
      const Audio=window.AudioContext || window.webkitAudioContext;
      if(!Audio) return;
      context=new Audio();
      master=context.createGain(); master.connect(context.destination);
      const drivingMix = context.createGain();
      drivingMix.gain.value = 2.82; // +9 dB for the continuous driving sounds.
      drivingMix.connect(master);
      engine=context.createOscillator(); engine.type='sawtooth';
      const engineFilter=context.createBiquadFilter(); engineFilter.frequency.value=650;
      engineGain=context.createGain(); engineGain.gain.value=0;
      engine.connect(engineFilter).connect(engineGain).connect(drivingMix); engine.start();
      rubberGain=context.createGain();
      rubberGain.gain.value=0;
      rubberGain.connect(drivingMix);

      // Filtered noise gives the rubber a grain without a sustained pitched note.
      const noise=context.createBuffer(1,context.sampleRate*2,context.sampleRate);
      const grain=noise.getChannelData(0);
      let texture=0;
      for(let i=0;i<grain.length;i++) {
        texture=.48*texture+.52*(Math.random()*2-1);
        grain[i]=texture;
      }
      const scrape=context.createBufferSource();
      scrape.buffer=noise;
      scrape.loop=true;
      scrubFilter=context.createBiquadFilter();
      scrubFilter.type='bandpass';
      scrubFilter.Q.value=.85;
      scrubFilter.frequency.value=850;
      scrape.connect(scrubFilter).connect(rubberGain);
      scrape.start();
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
      volume.gain.setValueAtTime(.0001,now); volume.gain.exponentialRampToValueAtTime(.18,now+.008);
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
      const level=racing ? .25*strength : 0;
      rubberGain.gain.setTargetAtTime(level,now,level>0?.09:.13);
      scrubFilter.frequency.setTargetAtTime(730+410*strength,now,.15);
    }
  };
}
