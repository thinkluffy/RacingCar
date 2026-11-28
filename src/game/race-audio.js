import {maxEngineRPM} from './engine-state.js';
import {createMenuMusic} from './menu-music.js?v=2';

// One four-stroke cycle spans two crank revolutions. Eight firing pulses with
// alternating bank levels retain the exhaust note as the engine changes speed.
function exhaustWave(context,pulses) {
  const real=new Float32Array(97), imag=new Float32Array(97);
  for(let harmonic=1;harmonic<real.length;harmonic++) {
    const envelope=Math.exp(-harmonic/33)/Math.sqrt(1+(harmonic/11)**2);
    for(let firing=0;firing<pulses.length;firing++) {
      const angle=2*Math.PI*harmonic*(firing/8+(firing%2)*.008);
      real[harmonic]+=pulses[firing]*Math.cos(angle)*envelope;
      imag[harmonic]+=pulses[firing]*Math.sin(angle)*envelope;
    }
  }
  return context.createPeriodicWave(real,imag);
}

// Keep all sources behind one mute control and retry suspended playback on user input.
export function createRaceAudio() {
  let context, master, engine, engineGain, rubberGain, scrubFilter, cue;
  let exhaustFilter, firingGain, bank, bankGain, intakeFilter, intakeGain;
  let jetGain, jetActive=false;
  let setMenuPlaying;
  function start() {
    if (!context) {
      const Audio=window.AudioContext || window.webkitAudioContext;
      if(!Audio) return;
      context=new Audio();
      master=context.createGain(); master.connect(context.destination);
      setMenuPlaying=createMenuMusic(context,master);
      const drivingMix = context.createGain();
      drivingMix.gain.value = 2.82; // +9 dB for the continuous driving sounds.
      drivingMix.connect(master);
      engine=context.createOscillator();
      engine.setPeriodicWave(exhaustWave(context,[1,.62,.91,.70,.96,.60,.88,.66]));
      exhaustFilter=context.createBiquadFilter(); exhaustFilter.type='lowpass'; exhaustFilter.Q.value=.65;
      const body=context.createBiquadFilter(); body.type='peaking';body.frequency.value=160;body.Q.value=.75;body.gain.value=4;
      engine.frequency.value=9;
      engineGain=context.createGain(); engineGain.gain.value=0;
      firingGain=context.createGain();
      engine.connect(exhaustFilter).connect(firingGain).connect(body);
      // Unequal pulse strengths bring out crankshaft orders below the main firing note.
      // Both exhaust layers share the same crank speed and shift envelope.
      bank=context.createOscillator();
      bank.setPeriodicWave(exhaustWave(context,[1,.05,.30,.08,.85,.07,.37,.03]));
      bank.frequency.value=9;
      const muffler=context.createBiquadFilter();
      muffler.type='lowpass'; muffler.frequency.value=415; muffler.Q.value=.72;
      bankGain=context.createGain(); bankGain.gain.value=0;
      bank.connect(muffler).connect(bankGain).connect(body);
      body.connect(engineGain).connect(drivingMix);
      engine.start(); bank.start();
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
      intakeFilter=context.createBiquadFilter(); intakeFilter.type='bandpass';intakeFilter.Q.value=.75;
      intakeGain=context.createGain();intakeGain.gain.value=0;
      scrape.connect(intakeFilter).connect(intakeGain).connect(drivingMix);

      const jet=context.createBufferSource();
      jet.buffer=noise;
      jet.loop=true;
      const nozzle=context.createBiquadFilter();
      nozzle.type='bandpass'; nozzle.frequency.value=2300; nozzle.Q.value=.55;
      jetGain=context.createGain(); jetGain.gain.value=0;
      jet.connect(nozzle).connect(jetGain).connect(drivingMix);
      jet.start(0,.71);
    }
    if(context.state!=='running') context.resume().catch(()=>{});
  }
  function stopCue() {
    if(cue) { cue.stop(); cue=null; }
  }
  return {
    start, stopCue,
    menu(enabled,fadeSeconds) { setMenuPlaying?.(enabled,fadeSeconds); },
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
    update(racing,speed,slip,boost,engineState) {
      if(!context) return;
      const now=context.currentTime;
      const spraying=racing && boost;
      if(spraying!==jetActive) {
        jetActive=spraying;
        const gain=jetGain.gain;
        gain.cancelScheduledValues(now);
        if(spraying) {
          gain.setTargetAtTime(.24,now,.014);
          gain.setTargetAtTime(.15,now+.075,.09);
        } else {
          gain.setTargetAtTime(0,now,.032);
        }
      }
      const {rpm,load,highSpeed}=engineState;
      const revs=rpm/maxEngineRPM;
      const cycleHz=rpm/120;
      engine.frequency.setTargetAtTime(cycleHz,now,.005);
      bank.frequency.setTargetAtTime(cycleHz,now,.005);
      firingGain.gain.setTargetAtTime(1-.45*highSpeed,now,.07);
      bankGain.gain.setTargetAtTime(highSpeed*(.94+.34*load),now,.07);
      const cutoff=(350+revs*800+load*1850)*(1-.60*highSpeed);
      exhaustFilter.frequency.setTargetAtTime(cutoff,now,.06);
      const exhaustLevel=(.040+.045*revs+.070*load)*(1-.17*highSpeed);
      engineGain.gain.setTargetAtTime(racing?exhaustLevel:0,now,.038);
      intakeFilter.frequency.setTargetAtTime(450+revs*(1550-780*highSpeed),now,.09);
      intakeGain.gain.setTargetAtTime(racing?load*(.016+.065*revs)*(1-.35*highSpeed):0,now,.065);
      const strength=slip*Math.min(speed/42,1);
      const level=racing ? .25*strength : 0;
      rubberGain.gain.setTargetAtTime(level,now,level>0?.09:.13);
      scrubFilter.frequency.setTargetAtTime(730+410*strength,now,.15);
    }
  };
}
