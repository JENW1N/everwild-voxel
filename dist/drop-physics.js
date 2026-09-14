// Item entities use small fixed steps so walls do not turn into midair shelves.
const STEP=1/60,R=.12;
export function advanceDrop(world,d,dt){
 d.remainder=(d.remainder||0)+Math.min(.25,Math.max(0,dt));
 const collides=()=>world.collides(d.p.x,d.p.y-R,d.p.z,R*2,R*2);
 while(d.remainder+1e-9>=STEP){
  d.remainder=Math.max(0,d.remainder-STEP);
  const surface=world.waterSurfaceAt(d.p.x,d.p.y-.1,d.p.z),wet=surface!==null&&world.submergedAt(d.p.x,d.p.y-.1,d.p.z);
  d.v.y=Math.max(-28,Math.min(wet?1.5:28,d.v.y+(wet?6:-13)*STEP));
  d.v.x*=wet?.965:d.ground?.72:.985;d.v.z*=wet?.965:d.ground?.72:.985;
  if(wet)d.v.y*=.98;
  d.ground=false;
  for(const axis of ['x','z','y']){
   const delta=d.v[axis]*STEP,steps=Math.max(1,Math.ceil(Math.abs(delta)/.08)),inc=delta/steps;
   for(let i=0;i<steps;i++){
    const before=d.p[axis];d.p[axis]+=inc;
    if(!collides())continue;
    let lo=0,hi=1;
    for(let j=0;j<12;j++){const mid=(lo+hi)/2;d.p[axis]=before+inc*mid;if(collides())hi=mid;else lo=mid;}
    d.p[axis]=before+inc*lo;
    if(axis==='y'){d.ground=inc<0;d.v.y=0;}else d.v[axis]*=-.15;
    break;
   }
  }
  if(wet&&d.v.y>0&&!world.submergedAt(d.p.x,surface+.13,d.p.z)&&d.p.y>surface+.045){d.p.y=surface+.045;d.v.y=0;}
 }
}

export function pickupClear(world,from,to){
 const dir=to.clone().sub(from),distance=dir.length();
 if(distance<.0001)return true;
 dir.multiplyScalar(1/distance);
 return !world.ray(from,dir,distance,false,true);
}
