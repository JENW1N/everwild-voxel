export class HttpError extends Error {
  constructor(status, message, details = {}) { super(message); this.status = status; this.details = details; }
}
export function json(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });
}
export function identity(request) {
  // Sites dispatch owns authentication and these trusted identity headers.
  const id = request.headers.get('oai-authenticated-user-id');
  const email = request.headers.get('oai-authenticated-user-email');
  return id && email ? id : null;
}
export function requireIdentity(request) {
  const id = identity(request);
  if (!id) throw new HttpError(401, 'Sign in with ChatGPT to create a profile and join a server.');
  return id;
}
export function requireSameOrigin(request) {
  const origin = request.headers.get('origin');
  if ((origin && origin !== new URL(request.url).origin) || request.headers.get('sec-fetch-site') === 'cross-site' || request.headers.get('x-everwild-client') !== '1') {
    throw new HttpError(403, 'Open the game to perform this action.');
  }
}
export async function readJson(request, max = 16384) {
  if (!request.headers.get('content-type')?.startsWith('application/json')) throw new HttpError(415, 'Expected JSON.');
  const text = await readLimited(request, max);
  try { const value=JSON.parse(new TextDecoder().decode(text));if(!value||typeof value!=='object'||Array.isArray(value))throw Error();return value; } catch { throw new HttpError(400, 'Invalid request.'); }
}
export async function readLimited(request, max) {
  if (Number(request.headers.get('content-length')) > max) throw new HttpError(413, 'Request is too large.');
  const reader = request.body?.getReader();
  if (!reader) return new Uint8Array();
  let size = 0; const parts = [];
  for (;;) {
    const { done, value } = await reader.read(); if (done) break;
    size += value.length;
    if (size > max) { await reader.cancel(); throw new HttpError(413, 'Request is too large.'); }
    parts.push(value);
  }
  const bytes = new Uint8Array(size); let offset = 0;
  for (const part of parts) { bytes.set(part, offset); offset += part.length; }
  return bytes;
}
export const finite = (value, fallback = 0) => Number.isFinite(value) ? value : fallback;
export const clamp = (value, min, max) => Math.min(max, Math.max(min, finite(value)));
