// All tracks share one decoded menu theme and the game's master mute.
export function createMenuMusic(context, destination) {
  const volume=.58, fadeIn=.48;
  let buffer, loading, voice, tail, wanted=false;

  function fadeOut(track,seconds) {
    const now=context.currentTime;
    if(track.end!==undefined && track.end<=now+seconds) return;
    const current=track.end===undefined
      ? volume*Math.min(1,(now-track.started)/fadeIn)
      : track.releaseLevel*Math.max(0,(track.end-now)/(track.end-track.releaseStart));
    const gain=track.level.gain;
    if(gain.cancelAndHoldAtTime) gain.cancelAndHoldAtTime(now);
    else gain.cancelScheduledValues(now);
    // Anchor the ramp at the click, even after the fade-in has long since ended.
    gain.setValueAtTime(current,now);
    track.releaseStart=now;
    track.releaseLevel=current;
    track.end=now+seconds;
    gain.linearRampToValueAtTime(0,track.end);
    track.source.stop(track.end);
  }

  function play() {
    if (!wanted || !buffer || voice) return;
    if(tail) fadeOut(tail,.08);
    const source=context.createBufferSource();
    const level=context.createGain();
    const now=context.currentTime;
    source.buffer=buffer;
    source.loop=true;
    level.gain.setValueAtTime(0,now);
    level.gain.linearRampToValueAtTime(volume,now+fadeIn);
    source.connect(level).connect(destination);
    source.onended=()=>{
      source.disconnect();
      level.disconnect();
      if(tail?.source===source) tail=null;
    };
    source.start(now);
    voice={source,level,started:now};
  }

  async function load() {
    const response=await fetch(new URL('./menu-theme.m4a',import.meta.url));
    if(!response.ok) throw new Error('Menu theme unavailable');
    buffer=await context.decodeAudioData(await response.arrayBuffer());
    play();
  }

  return function setPlaying(enabled,fadeSeconds=.12) {
    wanted=enabled;
    if(enabled) {
      if(buffer) play();
      else if(!loading) loading=load().catch(()=>{}).finally(()=>{loading=null;});
    } else {
      if(voice) { tail=voice; voice=null; }
      if(tail) fadeOut(tail,fadeSeconds);
    }
  };
}
