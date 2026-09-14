import {readLimited} from '../server/http.js';
import {randomBytes,scrypt as derive,timingSafeEqual,createHash,randomUUID} from 'node:crypto';
import {promisify} from 'node:util';
const scrypt=promisify(derive),digest=s=>createHash('sha256').update(s).digest('hex');
export function portableAuth(env,{secure=false,adminAccountId=''}){
 const db=env.sqlite,attempts=new Map();
 const cookie=request=>request.headers.get('cookie')?.match(/(?:^|;\s*)everwild_session=([a-f0-9]{64})(?:;|$)/)?.[1];
 function identity(request){const token=cookie(request);if(!token)return null;return db.prepare('SELECT a.id,a.name FROM accounts a JOIN sessions s ON s.account_id=a.id WHERE s.token=? AND s.expires_at>?').get(digest(token),Date.now())||null;}
 const setCookie=(token,age)=>`everwild_session=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${age}${secure?'; Secure':''}`;
 async function handle(request){const url=new URL(request.url),action=url.pathname.split('/').at(-1);if(!['login','register','logout'].includes(action)||request.method!=='POST')return new Response('Not found',{status:404});const origin=request.headers.get('origin');if((origin&&origin!==url.origin)||request.headers.get('sec-fetch-site')==='cross-site'||request.headers.get('x-everwild-client')!=='1')return Response.json({error:'Open the game to sign in.'},{status:403});
  if(action==='logout'){const token=cookie(request);if(token)db.prepare('DELETE FROM sessions WHERE token=?').run(digest(token));await env.flush();return Response.json({ok:true},{headers:{'Set-Cookie':setCookie('',0)}});}
  let text;try{text=new TextDecoder().decode(await readLimited(request,2048));}catch{return Response.json({error:'Request too large.'},{status:413});}let data;try{data=JSON.parse(text);if(!data||typeof data!=='object'||Array.isArray(data))throw Error();}catch{return Response.json({error:'Invalid request.'},{status:400});}
  const name=typeof data.name==='string'?data.name.trim().toLowerCase():'',password=data.password;
  if(!/^[a-z0-9_]{3,16}$/.test(name)||typeof password!=='string'||password.length<10||password.length>128)return Response.json({error:'Use a 3–16 character account name and a password of 10–128 characters.'},{status:400});
  const source=request.headers.get('x-real-ip')||'unknown',rateKey=source+':'+name,rate=attempts.get(rateKey);if(rate&&rate.until>Date.now()&&rate.count>=10)return Response.json({error:'Too many attempts. Try again in a few minutes.'},{status:429});attempts.set(rateKey,{count:rate?.until>Date.now()?rate.count+1:1,until:Date.now()+300000});while(attempts.size>5000)attempts.delete(attempts.keys().next().value);
  let account=db.prepare('SELECT * FROM accounts WHERE name=?').get(name);
  if(action==='register'){if(account)return Response.json({error:'That account name is taken.'},{status:409});const salt=randomBytes(16).toString('hex'),hash=(await scrypt(password,salt,64)).toString('hex');account={id:randomUUID(),name,password_hash:salt+':'+hash};try{db.prepare('INSERT INTO accounts(id,name,password_hash,created_at) VALUES(?,?,?,?)').run(account.id,name,account.password_hash,Date.now());}catch{return Response.json({error:'That account name is taken.'},{status:409});}}
  else{const[salt,stored]=(account?.password_hash||'00000000000000000000000000000000:'+ '0'.repeat(128)).split(':'),hash=await scrypt(password,salt,64);if(!account||!timingSafeEqual(hash,Buffer.from(stored,'hex')))return Response.json({error:'Account name or password is incorrect.'},{status:401});}
  attempts.delete(rateKey);const token=randomBytes(32).toString('hex');db.prepare('DELETE FROM sessions WHERE expires_at<?').run(Date.now());db.prepare('INSERT INTO sessions(token,account_id,expires_at) VALUES(?,?,?)').run(digest(token),account.id,Date.now()+30*86400000);await env.flush();return Response.json({ok:true,accountName:account.name},{headers:{'Set-Cookie':setCookie(token,30*86400)}});
 }
 env.PORTABLE_AUTH=true;env.ADMIN_USER_ID=()=>adminAccountId||null;
 return{identity,handle};
}
