export function installWeatherAudio(audio){
 audio.weather=(sky,covered,underwater,playing)=>{
  if(!audio.ctx)return;
  if(!audio.weatherSource){
   const ctx=audio.ctx,length=ctx.sampleRate*3,buffer=ctx.createBuffer(1,length,ctx.sampleRate),data=buffer.getChannelData(0);let brown=0;
   for(let i=0;i<length;i++){brown=(brown+(Math.random()*2-1)*.035)/1.02;data[i]=(Math.random()*2-1)*.4+brown*2;}
   const source=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),gain=ctx.createGain();source.buffer=buffer;source.loop=true;filter.type='lowpass';filter.frequency.value=2400;gain.gain.value=0;source.connect(filter);filter.connect(gain);gain.connect(audio.master);source.start();audio.weatherSource=source;audio.weatherFilter=filter;audio.weatherGain=gain;
  }
  const t=audio.ctx.currentTime,level=playing?(sky.rainAmount*.14+sky.wind.length()*.008)*(underwater?.10:covered?.3:1):.003;audio.weatherGain.gain.setTargetAtTime(level,t,.4);audio.weatherFilter.frequency.setTargetAtTime(underwater?350:covered?900:2200,t,.4);
  if(audio.ambient)audio.ambient.volume=audio.volume*(underwater?.025:covered?.065:.19)*(1-sky.rainAmount*.75);
 };
 audio.thunder=()=>{
  if(!audio.ctx)return;const ctx=audio.ctx,length=ctx.sampleRate*5,buffer=ctx.createBuffer(1,length,ctx.sampleRate),data=buffer.getChannelData(0);let b=0;for(let i=0;i<length;i++){b=(b+(Math.random()*2-1)*.06)/1.03;data[i]=b*4;}
  const source=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),gain=ctx.createGain();source.buffer=buffer;filter.type='lowpass';filter.frequency.value=220;gain.gain.setValueAtTime(.001,ctx.currentTime);gain.gain.exponentialRampToValueAtTime(.7,ctx.currentTime+.18);gain.gain.exponentialRampToValueAtTime(.001,ctx.currentTime+4.8);source.connect(filter);filter.connect(gain);gain.connect(audio.master);source.start();source.stop(ctx.currentTime+5);
 };
}
