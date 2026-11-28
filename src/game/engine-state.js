const gearLimits=[13,26,39,52,65,82];
const shiftThresholds=[.74,.80,.85,.89,.92];
export const maxEngineRPM=8300;

function upperGearBlend(speed) {
  const blend=Math.max(0,Math.min(1,(speed-33)/26));
  return blend*blend*(3-2*blend);
}

// The two exhaust banks and the dashboard consume this same crankshaft speed.
export function createEngineState() {
  let previousGear=0, shiftRemaining=0, rpm=1100;
  return function update(speed,throttle,boost,driving,dt) {
    const index=Math.min(5,Math.floor(speed/13));
    if(driving && index>previousGear) shiftRemaining=.11;
    else shiftRemaining=Math.max(0,shiftRemaining-dt);
    if(!driving) shiftRemaining=0;
    previousGear=index;
    const shifting=shiftRemaining>0;
    const load=shifting?.10:throttle?(boost?1:.85):.12;
    const highSpeed=upperGearBlend(speed);
    const target=Math.max(1050+load*400,Math.min(maxEngineRPM,(7900-750*highSpeed)*speed/gearLimits[index]));
    rpm+=(target-rpm)*(1-Math.exp(-dt/(shifting?.035:.065)));
    const shiftRPM=7900-750*upperGearBlend(gearLimits[index]);
    let lamps=0;
    if(driving && throttle && !shifting && index<gearLimits.length-1) {
      while(lamps<shiftThresholds.length && rpm>=shiftRPM*shiftThresholds[lamps]) lamps++;
    }
    return {rpm,gear:speed<1?'N':index+1,load,highSpeed,lamps};
  };
}
