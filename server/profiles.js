import {SKIN_PRESETS,SKIN_ALIASES} from '../dist/skin-catalog.js';
import {first,run} from './database.js';
import { HttpError, requireIdentity, readJson, readLimited } from './http.js';

export const SKINS = [...SKIN_PRESETS.map(s=>s.id),...Object.keys(SKIN_ALIASES)];
export function publicProfile(p) {
  return { id: p.id, name: p.name, admin: typeof p.admin==='boolean'?p.admin:p.name_key === 'jenwin', skin: p.skin, skinUrl: p.skin_key ? '/api/skins/' + encodeURIComponent(p.skin_key) : null };
}
export async function profileFor(request, env, required = true) {
  const id = requireIdentity(request);
  const p = await first(env,'SELECT * FROM profiles WHERE user_id = ?',id);
  if (!p && required) throw new HttpError(409, 'Choose your player name first.', { needsProfile: true });
  return p&&env.PORTABLE_AUTH?{...p,admin:p.user_id===env.ADMIN_USER_ID?.()}:p;
}
export async function createProfile(request, env) {
  const userId = requireIdentity(request);
  const data = await readJson(request, 1024);
  const existing = await first(env,'SELECT * FROM profiles WHERE user_id = ?',userId);
  if (existing) return publicProfile(env.PORTABLE_AUTH?{...existing,admin:existing.user_id===env.ADMIN_USER_ID?.()}:existing);
  const name = typeof data.name === 'string' ? data.name.trim() : '';
  if (!/^[A-Za-z0-9_]{3,16}$/.test(name)) throw new HttpError(400, 'Use 3–16 letters, numbers, or underscores.');
  const p = { id: crypto.randomUUID(), user_id: userId, name, name_key: name.toLowerCase(), skin: SKINS.includes(data.skin) ? data.skin : 'classic', skin_key: null };
  if(env.PORTABLE_AUTH)p.admin=userId===env.ADMIN_USER_ID?.();const now = Date.now();
  try {
    await run(env,'INSERT INTO profiles (id,user_id,name,name_key,skin,created_at,updated_at) VALUES (?,?,?,?,?,?,?)',p.id, userId, name, p.name_key, p.skin, now, now);
  } catch (error) {
    // The database unique indexes, not a preflight query, arbitrate concurrent claims.
    const owned = await first(env,'SELECT * FROM profiles WHERE user_id = ?',userId);
    if (owned) return publicProfile(env.PORTABLE_AUTH?{...owned,admin:owned.user_id===env.ADMIN_USER_ID?.()}:owned);
    const taken = await first(env,'SELECT id FROM profiles WHERE name_key = ?',p.name_key);
    if (!taken) throw error;
    const suggestions = [];
    for (let n = 2; n < 50 && suggestions.length < 3; n++) {
      const candidate = name.slice(0, 13) + '_' + n;
      if (!await first(env,'SELECT id FROM profiles WHERE name_key = ?',candidate.toLowerCase())) suggestions.push(candidate);
    }
    throw new HttpError(409, 'That name is already taken. Choose a different name.', { suggestions });
  }
  return publicProfile(p);
}
async function validatePNG(bytes) {
  const signature = [137,80,78,71,13,10,26,10];
  if (bytes.length < 57 || !signature.every((v,i) => bytes[i] === v)) throw new HttpError(400, 'Upload a Minecraft skin PNG.');
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (view.getUint32(8) !== 13 || String.fromCharCode(...bytes.slice(12,16)) !== 'IHDR') throw new HttpError(400, 'Invalid PNG header.');
  const width = view.getUint32(16), height = view.getUint32(20);
  if (width !== 64 || ![32,64].includes(height) || bytes[24] !== 8 || ![2,6].includes(bytes[25]) || bytes[26] || bytes[27] || bytes[28]) throw new HttpError(400, 'Use a 64×64 or 64×32 RGB/RGBA Minecraft skin PNG.');
  let pos = 8, imageData = false, end = false, imageEnded=false, headers=0;const parts=[];
  while (pos + 12 <= bytes.length) {
    const size = view.getUint32(pos), type = String.fromCharCode(...bytes.slice(pos+4,pos+8));
    if (pos + size + 12 > bytes.length || size > 65536) throw new HttpError(400, 'Incomplete PNG.');
    let crc = 0xffffffff;
    for (let j=pos+4; j<pos+8+size; j++) { crc ^= bytes[j]; for(let k=0;k<8;k++) crc = (crc>>>1) ^ ((crc&1) ? 0xedb88320 : 0); }
    if ((crc ^ 0xffffffff) >>> 0 !== view.getUint32(pos+8+size)) throw new HttpError(400, 'The PNG is damaged.');
    if(type==='IHDR'&&++headers!==1)throw new HttpError(400,'Invalid PNG chunk order.');
    if(type==='IDAT'){if(imageEnded)throw new HttpError(400,'Invalid PNG chunk order.');imageData=true;parts.push(bytes.slice(pos+8,pos+8+size));}
    else if(imageData)imageEnded=true;
    if(!['IHDR','PLTE','IDAT','IEND'].includes(type)&&type[0]===type[0].toUpperCase())throw new HttpError(400,'Unsupported PNG format.');
    if (type === 'IEND') { end = size === 0 && pos + 12 === bytes.length; break; }
    pos += size + 12;
  }
  if (!imageData || !end) throw new HttpError(400, 'Incomplete PNG.');
  const rowLength=width*(bytes[25]===6?4:3)+1,expected=rowLength*height;
  try {
    const stream=new Blob(parts).stream().pipeThrough(new DecompressionStream('deflate')),reader=stream.getReader();
    const pixels=new Uint8Array(expected);let length=0;
    for(;;){const {done,value}=await reader.read();if(done)break;if(length+value.length>expected){await reader.cancel();throw Error();}pixels.set(value,length);length+=value.length;}
    if(length!==expected)throw Error();
    for(let row=0;row<height;row++)if(pixels[row*rowLength]>4)throw Error();
  }catch{throw new HttpError(400,'The PNG image data is damaged.');}
}
export async function setSkin(request, env) {
  const p = await profileFor(request, env);
  let skin, key = null;
  if (request.headers.get('content-type')?.startsWith('image/png')) {
    const bytes = await readLimited(request, 65536);
    await validatePNG(bytes);
    skin = 'custom'; key = p.id + '/' + crypto.randomUUID() + '.png';
    await env.BUCKET.put(key, bytes, { httpMetadata: { contentType: 'image/png' } });
  } else {
    const data = await readJson(request, 512);
    if (!SKINS.includes(data.skin)) throw new HttpError(400, 'Choose a skin from the list.');
    skin = data.skin;
  }
  try {
    await run(env,'UPDATE profiles SET skin = ?,skin_key = ?,updated_at = ? WHERE id = ?',skin, key, Date.now(), p.id);
  } catch (e) { if (key) await env.BUCKET.delete(key); throw e; }
  // Historical URLs stay valid for avatars in another tab until its next snapshot.
  return publicProfile({ ...p, skin, skin_key: key });
}
export async function skinResponse(key, env) {
  if (!/^[a-f0-9-]{36}\/[a-f0-9-]{36}\.png$/.test(key)) throw new HttpError(404, 'Skin not found.');
  const object = await env.BUCKET.get(key);
  if (!object) throw new HttpError(404, 'Skin not found.');
  return new Response(object.body, { headers: { 'Content-Type': 'image/png', 'Cache-Control': 'public, max-age=31536000, immutable', 'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': "default-src 'none'" } });
}
