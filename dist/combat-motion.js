// Shared pose timing, independent of render rate and camera mode.
export function attackPose(age,windup=.3,recovery=.38){
  if(!Number.isFinite(age)||age<0||age>windup+recovery)return{wind:0,strike:0};
  return age<windup?{wind:age/windup,strike:0}:{wind:0,strike:Math.sin((age-windup)/recovery*Math.PI)};
}
export function playerSwing(model,age,reduced=false){
  const d=model.userData,t=age>=0&&age<.32?Math.sin(age/.32*Math.PI):0,s=t*(reduced?.4:1);
  d.body.rotation.y=-s*.18;d.arms[0].rotation.x-=s*1.9;d.arms[0].rotation.y=-s*.2;d.arms[0].rotation.z=s*.3;
}
export function mobAttackPose(model,age,kind='melee',reduced=false){
  const d=model.userData,{wind,strike}=attackPose(age,kind==='ranged'?.55:.3),scale=reduced?.3:1;
  if(!d.arms?.length)return;
  d.body.rotation.x+=(wind*.12-strike*.16)*scale;
  if(kind==='ranged'){
    d.arms[0].rotation.x-=(wind*.5+strike*.35)*scale;d.arms[1].rotation.x-=(wind*1.3+strike*.8)*scale;
    d.arms[1].rotation.y=(wind*.8-strike*.2)*scale;d.head.rotation.x-=wind*.12*scale;
  }else for(let i=0;i<2;i++){
    d.arms[i].rotation.x+=(-wind*.9+strike*.65)*scale;d.arms[i].rotation.z=(i?-1:1)*(.14*wind+.22*strike)*scale;
  }
}
