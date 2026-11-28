// Precompute braking speeds once per course. The backwards pass carries each corner's
// braking point up the preceding straight, including across the timing line.
export function makePaceProfile(length,start,trackAt,minCornerSpeed=48) {
  const count=Math.ceil(length/5),step=length/count;
  const limits=Array.from({length:count},(_,i)=>{
    const a=trackAt(start+i*step-5).tangent,b=trackAt(start+i*step+5).tangent;
    const angle=Math.abs(Math.atan2(a.z*b.x-a.x*b.z,a.x*b.x+a.z*b.z));
    return Math.max(minCornerSpeed,Math.min(68,Math.sqrt(43*10/Math.max(.001,angle))));
  });
  for(let i=2*count-1;i>=0;i--){
    const index=i%count, next=limits[(index+1)%count];
    limits[index]=Math.min(limits[index],Math.sqrt(next*next+2*22*step));
  }
  return distance=>{
    const sample=((distance%length+length)%length)/step, i=Math.floor(sample)%count;
    return limits[i]+(limits[(i+1)%count]-limits[i])*(sample-Math.floor(sample));
  };
}

const gridLanes=[-4.5,3.5,-2,4.6,-4];
const paceFactors=[1.005,.985,1.025,.997,1.015];
export function resetRival(car,index,gridDistance) {
  Object.assign(car,{distance:gridDistance,lane:gridLanes[index],targetLane:gridLanes[index],
    speed:0,pace:paceFactors[index],finishTime:null});
}
export function driveRival(car,traffic,player,paceAt,dt) {
  let target=paceAt(car.distance)*car.pace;
  const ahead=other=>other!==car && other.finishTime==null && other.distance>car.distance &&
    other.distance-car.distance<Math.max(14,car.speed*.55) && Math.abs(other.lane-car.targetLane)<3.3;
  let blocker=ahead(player)?player:null;
  for(const other of traffic)if(ahead(other)&&(!blocker||other.distance<blocker.distance))blocker=other;
  if(blocker && target>blocker.speed+.5) {
    const options=[-5,0,5].sort((a,b)=>Math.abs(a-car.lane)-Math.abs(b-car.lane));
    const unsafe=(lane,other)=>other!==car && other.finishTime==null &&
      other.distance-car.distance>-7 && other.distance-car.distance<Math.max(16,car.speed*.6) &&
      Math.min(Math.abs(lane-other.lane),Math.abs(lane-(other.targetLane??other.lane)))<3.4;
    const clear=options.find(lane=>!unsafe(lane,player)&&!traffic.some(other=>unsafe(lane,other)));
    if(clear!==undefined) car.targetLane=clear;
    if(clear===undefined || (blocker.distance-car.distance<9 && Math.abs(car.lane-blocker.lane)<3))
      target=Math.min(target,Math.max(0,blocker.speed-1));
  }
  const approach=(value,goal,rate)=>value+Math.sign(goal-value)*Math.min(Math.abs(goal-value),rate*dt);
  car.lane=approach(car.lane,car.targetLane,6.5);
  const previous=car.speed;
  car.speed=approach(car.speed,target,target>car.speed?18*car.pace:29);
  car.distance+=(previous+car.speed)*.5*dt;
}
