import assert from 'node:assert/strict';
import test from 'node:test';
import {mkdtemp,rmdir} from 'node:fs/promises';
import path from 'node:path';
import {tmpdir} from 'node:os';
import {localEnvironment} from '../scripts/local-runtime.mjs';
import worker from '../server/worker.js';

// Real Worker API, isolated :memory: databases, and a controlled server clock.
// These cases run sequentially because Date.now is temporarily replaced.
let now;
function check(name,value,detail) {
 assert.ok(value, name + (detail === undefined ? '' : ': ' + JSON.stringify(detail)));
}
async function fixture(mode){
 const directory=await mkdtemp(path.join(tmpdir(),'everwild-arena-test-'));
 const env=await localEnvironment(directory,{memory:true});env.ASSETS={fetch:()=>new Response('game')};const sessions=new Map();
 const call=async(user,path,data)=>{const headers={'X-Everwild-Client':'1','oai-authenticated-user-id':user,'oai-authenticated-user-email':user+'@test.invalid'};if(data!==undefined)headers['Content-Type']='application/json';const r=await worker.fetch(new Request('https://arena.test/api/'+path,{method:data===undefined?'GET':'POST',headers,body:data===undefined?undefined:JSON.stringify(data)}),env);return {status:r.status,data:await r.json()};};
 const add=async(user,name=user)=>{const p=await call(user,'profile',{name});assert.equal(p.status,201,JSON.stringify(p.data));return join(user);};
 const join=async user=>{const r=await call(user,'servers/'+mode+'/join',{});assert.equal(r.status,200,JSON.stringify(r.data));sessions.set(user,{session:r.data.session,seq:0,last:r.data});return r.data;};
 const tick=async(user,actions=[],extra={})=>{const s=sessions.get(user),packet={session:s.session,seq:++s.seq,epoch:s.last.self.epoch,yaw:s.last.self.yaw,pitch:s.last.self.pitch,input:{},actions,...extra};const r=await call(user,'servers/'+mode+'/tick',packet);assert.equal(r.status,200,JSON.stringify(r.data));if(!r.data.left)s.last=r.data;else sessions.delete(user);return r.data;};
 const pulse=async(users=[...sessions.keys()])=>{for(const user of users)if(sessions.has(user))await tick(user);};
 const advance=async(ms,users=[...sessions.keys()])=>{while(ms>0){const step=Math.min(ms,10000);now+=step;ms-=step;await pulse(users);}};
 const state=()=>JSON.parse(env.sqlite.prepare('SELECT data FROM rooms WHERE id=?').get(mode).data);
 const setup=fn=>{const s=state();fn(s);env.sqlite.prepare('UPDATE rooms SET data=? WHERE id=?').run(JSON.stringify(s),mode);};
 return {env,call,add,join,tick,pulse,advance,state,setup,sessions,close:async()=>{env.close();await rmdir(directory);}};
}
async function scenario(mode,name,run) {
 await test(`${mode}: ${name}`, {concurrency:false}, async () => {
  const realNow=Date.now;
  now=1800000000000;
  Date.now=()=>now;
  let f;
  try { f=await fixture(mode);await run(f); }
  finally { Date.now=realNow;if(f)await f.close(); }
 });
}

for(const mode of ['skywars','spleef']){
 await scenario(mode,'120s countdown and late spectator',async f=>{
  await f.add('Alpha');await f.advance(10000);check(mode+' one player stays lobby',f.state().phase==='lobby');
  await f.add('Beta');const eligibleAt=now;await f.advance(30000);const old=f.sessions.get('Alpha');await f.join('Alpha');
  const stale=await f.call('Alpha','servers/'+mode+'/tick',{session:old.session,seq:999,epoch:old.last.self.epoch,input:{},actions:[]});check(mode+' old session invalidated on reconnect',stale.status===409&&stale.data.rejoin===true);
  await f.advance(89999);check(mode+' two players not started at119999ms',f.state().phase==='lobby',{elapsed:now-eligibleAt,phase:f.state().phase});
  await f.advance(1);check(mode+' two players auto start at120000ms',f.state().phase==='playing',{elapsed:now-eligibleAt,phase:f.state().phase});
  if(f.state().phase!=='playing')return;
  check(mode+' active roster contains only original contenders',f.state().roster.length===2&&Object.values(f.state().players).every(p=>p.dimension===mode&&!p.spectator));
  const late=await f.add('Late');check(mode+' late join sees running arena as spectator',late.self.spectator&&late.self.dimension===mode,{dimension:late.self.dimension,spectator:late.self.spectator});
  check(mode+' late join is not a contender',!f.state().roster.includes(late.self.id));
  const invBefore=JSON.stringify(late.self.inventory),r=await f.tick('Late',[{type:'inventory',revision:late.self.invRevision,op:'swapHands'},{type:'drop'},{type:'swing',target:f.sessions.get('Alpha').last.self.id},{type:'mineStart',x:0,y:0,z:0}]);
  check(mode+' spectator inventory drop attack mining rejected',r.actions.length===4&&r.actions.every(a=>a.ok===false),r.actions);check(mode+' spectator cannot mutate inventory',JSON.stringify(r.self.inventory)===invBefore);
  const reconnect=await f.join('Late');check(mode+' spectator reconnect stays spectator in arena',reconnect.self.spectator&&reconnect.self.dimension===mode);
  await f.tick('Beta',[{type:'leave'}]);check(mode+' spectator never prevents sole contender win',f.state().phase==='finished'&&f.state().winner==='Alpha',{phase:f.state().phase,winner:f.state().winner});
  await f.advance(30000);const s=f.state();check(mode+' finished round automatically returns to lobby',s.phase==='lobby',s.phase);check(mode+' reset restores spectator to next-round eligibility',Object.values(s.players).filter(p=>now-p.seen<20000).every(p=>p.dimension==='lobby'&&p.alive&&!p.spectator));
 });
 await scenario(mode,'four-player acceleration',async f=>{
  await f.add('Alpha');await f.add('Beta');await f.advance(10000);await f.add('Gamma');await f.add('Delta');const fourAt=now;
  await f.advance(10000);await f.tick('Delta',[{type:'leave'}]);await f.advance(19999);check(mode+' accelerated countdown not early at29999ms',f.state().phase==='lobby',{phase:f.state().phase,elapsed:now-fourAt});
  await f.advance(1);check(mode+' fourth arrival accelerates to30s and survives drop to3',f.state().phase==='playing',{phase:f.state().phase,elapsed:now-fourAt});
  check(mode+' departed fourth player excluded from active roster',f.state().roster.length===3,f.state().roster.length);
 });
 await scenario(mode,'below-two cancellation',async f=>{
  await f.add('Alpha');await f.add('Beta');await f.advance(15000);await f.tick('Beta',[{type:'leave'}]);await f.advance(110000);check(mode+' below2 cancels pending start',f.state().phase==='lobby');
  await f.add('Gamma');await f.advance(119999);check(mode+' replenished2 gets fresh120s deadline',f.state().phase==='lobby');await f.advance(1);check(mode+' replenished2 starts at fresh deadline',f.state().phase==='playing');
 });
 await scenario(mode,'acceleration does not extend nearly elapsed timer',async f=>{
  await f.add('Alpha');await f.add('Beta');await f.advance(115000);await f.add('Gamma');await f.add('Delta');await f.advance(4999);check(mode+' late fourth arrival does not start one millisecond early',f.state().phase==='lobby');await f.advance(1);check(mode+' late fourth arrival does not push120s deadline later',f.state().phase==='playing');
 });
 await scenario(mode,'death reconnect stale reset and draw',async f=>{
  await f.add('Admin','jenwin');await f.add('Beta');await f.add('Gamma');await f.add('Delta');const start=await f.tick('Admin',[{type:'start'}]);check(mode+' admin immediate start remains available',start.server.phase==='playing'&&start.actions[0].ok);
  await f.pulse();const beta=f.sessions.get('Beta').last.self.id;
  f.setup(s=>Object.assign(s.players[beta],{x:300,y:2,z:300,vy:-15,physicsAt:now-200,physics:{fallStart:60}}));
  const dead=await f.tick('Beta');check(mode+' elimination enables arena spectating',dead.self.spectator&&dead.self.dimension===mode&&dead.server.phase==='playing',{spectator:dead.self.spectator,dimension:dead.self.dimension,phase:dead.server.phase});
  const reconnect=await f.join('Beta');check(mode+' eliminated reconnect cannot regain contender status',reconnect.self.spectator&&!f.state().roster.filter(id=>{const p=f.state().players[id];return p.alive&&!p.spectator;}).includes(beta));
  const delta=f.sessions.get('Delta').last.self.id;f.setup(s=>s.players[delta].seen=now-25000);const reset=await f.tick('Admin',[{type:'reset'}]);check(mode+' admin reset returns live players to lobby',reset.server.phase==='lobby'&&reset.actions[0].ok);
  const staleReturn=await f.join('Delta');check(mode+' retained stale reconnect normalized after reset',staleReturn.self.dimension==='lobby'&&!staleReturn.self.spectator&&staleReturn.self.alive,{dimension:staleReturn.self.dimension,epoch:staleReturn.self.epoch,round:staleReturn.server.round});
  await f.pulse();const restart=await f.tick('Admin',[{type:'start'}]);check(mode+' round restarts after reset',restart.server.phase==='playing');await f.pulse();
  f.setup(s=>{for(const p of Object.values(s.players))Object.assign(p,{x:300,y:2,z:300,vy:-15,physicsAt:now-200,physics:{fallStart:60}});});
  const draw=await f.tick('Admin');check(mode+' simultaneous final deaths yield draw',draw.server.phase==='finished'&&draw.server.winner===null,{phase:draw.server.phase,winner:draw.server.winner});
 });
 await scenario(mode,'spectate target validity and chunk focus',async f=>{
  await f.add('Admin','jenwin');await f.add('Beta');await f.add('Gamma');await f.add('Delta');await f.tick('Admin',[{type:'start'}]);await f.pulse();await f.add('Late');
  const beta=f.sessions.get('Beta').last.self.id,admin=f.sessions.get('Admin').last.self.id,gamma=f.sessions.get('Gamma').last.self.id;
  let r=await f.tick('Late',[{type:'spectate',target:beta}]);check(mode+' spectator can select live contender',r.actions[0].ok&&r.self.spectating===beta);
  r=await f.tick('Late',[{type:'spectate',target:'not-a-roster-player'}]);check(mode+' invalid spectate target rejected',r.actions[0].ok===false&&r.self.spectating===beta);
  f.setup(s=>Object.assign(s.players[beta],{x:300,y:2,z:300,vy:-15,physicsAt:now-200,physics:{fallStart:60}}));await f.tick('Beta');
  f.setup(s=>Object.assign(s.players[admin],{x:80.5,y:75,z:40.5,physicsAt:now+10000}));r=await f.tick('Late');
  const state=f.state(),focus=state.players[r.self.spectating];check(mode+' deceased follow target automatically invalidated',!r.self.spectating||focus?.alive&&!focus?.spectator,{spectating:r.self.spectating,focusAlive:focus?.alive,focusSpectator:focus?.spectator});
  check(mode+' snapshot chunk focus falls back to current survivor',r.area.cx===5&&r.area.cz===2,{cx:r.area.cx,cz:r.area.cz,expectedCx:5,expectedCz:2});
  r=await f.tick('Late',[{type:'spectate',target:null}]);check(mode+' spectator can select free camera',r.actions[0].ok&&r.self.spectating===null);
  f.setup(s=>s.players[gamma].seen=now-25000);r=await f.tick('Late',[{type:'spectate',target:gamma}]);check(mode+' stale offline contender not accepted as follow target',r.self.spectating!==gamma,r.actions);
 });
}
