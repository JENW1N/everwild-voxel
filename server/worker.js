import { HttpError, json, identity, requireSameOrigin, readJson } from './http.js';
import { SKINS, createProfile, profileFor, publicProfile, setSkin, skinResponse } from './profiles.js';
import { listRooms, joinRoom, actRoom, snapshot } from './rooms.js';

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(request);
    try {
      if (!env.DB || !env.BUCKET) throw new HttpError(503, 'Multiplayer storage is unavailable. Solo play is still available.');
      if (!['GET','HEAD'].includes(request.method)) requireSameOrigin(request);
      const route = url.pathname;
      if (route === '/api/profile' && request.method === 'GET') {
        const signedIn = !!identity(request), profile = signedIn ? await profileFor(request,env,false) : null;
        return json({ signedIn, profile:profile?publicProfile(profile):null, skins:SKINS, accountId:env.PORTABLE_AUTH?identity(request):undefined,authMode:env.PORTABLE_AUTH?'account':'chatgpt',realtime:env.REALTIME_ENDPOINT||null,signInUrl:env.PORTABLE_AUTH?null:'/signin-with-chatgpt?return_to=%2F%3Fmultiplayer%3D1' });
      }
      if (route === '/api/profile' && request.method === 'POST') return json({ profile:await createProfile(request,env) },201);
      if (route === '/api/profile/skin' && request.method === 'POST') return json({ profile:await setSkin(request,env) });
      if (route.startsWith('/api/skins/') && request.method === 'GET') return skinResponse(decodeURIComponent(route.slice(11)),env);
      if (route === '/api/servers' && request.method === 'GET') return json({ servers:await listRooms(env) });
      const match = route.match(/^\/api\/servers\/([a-z]+)\/(join|tick)$/);
      if (match && request.method === 'POST') {
        const p=await profileFor(request,env),body=await readJson(request);
        const result=match[2]==='join'?await joinRoom(env,match[1],p):await actRoom(env,match[1],p,body);
        return json(await snapshot(env,result,p.id,body.sync||{}));
      }
      throw new HttpError(404,'Route not found.');
    } catch (error) {
      if (error instanceof HttpError) return json({ error:error.message,...error.details },error.status);
      console.error('Multiplayer request failed', request.method, url.pathname, error?.message);
      return json({ error:'The server could not save this update. Please try again.' },503);
    }
  }
};
