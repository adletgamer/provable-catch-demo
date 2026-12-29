// Share a catch for checking: the whole signed bundle travels inside the link's
// #fragment, compressed. Browsers never send the fragment to the server, so the
// site that hosts the checker does not see the catch data. The receiver's browser
// checks the signatures and the public anchor itself.

import { canonicalize } from './encoding.js';

export const SHARE_PREFIX = 'check=';
const VERSION = 'v1.';
const MAX_BYTES = 256 * 1024; // refuse anything that inflates beyond this (zip bombs)
/** Above this, a link is too dense for a phone camera to read reliably as a QR. */
export const QR_MAX_CHARS = 1800;

function toB64Url(bytes) {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function fromB64Url(s) {
  if (!/^[A-Za-z0-9_-]*$/.test(s)) throw new Error('not base64url');
  const b = atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4));
  const out = new Uint8Array(b.length);
  for (let i = 0; i < b.length; i++) out[i] = b.charCodeAt(i);
  return out;
}

async function pipe(bytes, stream) {
  const reader = new Blob([bytes]).stream().pipeThrough(stream).getReader();
  const chunks = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.length;
    if (total > MAX_BYTES) { await reader.cancel(); throw new Error('shared data is too large'); }
    chunks.push(value);
  }
  const out = new Uint8Array(total);
  let o = 0;
  for (const c of chunks) { out.set(c, o); o += c.length; }
  return out;
}

/** Bundle -> the text that goes after `#check=`. */
export async function encodeShare(bundle) {
  const bytes = new TextEncoder().encode(canonicalize(bundle));
  return VERSION + toB64Url(await pipe(bytes, new CompressionStream('deflate-raw')));
}

/** The text after `#check=` -> bundle. Throws on anything malformed. */
export async function decodeShare(text) {
  if (typeof text !== 'string' || !text.startsWith(VERSION)) throw new Error('unknown share format');
  const raw = await pipe(fromB64Url(text.slice(VERSION.length)), new DecompressionStream('deflate-raw'));
  const bundle = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(raw));
  if (!bundle || typeof bundle !== 'object' || Array.isArray(bundle)) throw new Error('not a catch bundle');
  return bundle;
}

/** Full link for a bundle, on the same page that is open now. */
export async function shareLink(bundle, here) {
  const base = here.origin + here.pathname;
  return `${base}#${SHARE_PREFIX}${await encodeShare(bundle)}`;
}

/** Reads a shared bundle from a location hash like `#check=v1....`, or null if there is none. */
export function shareFromHash(hash) {
  const h = (hash ?? '').replace(/^#/, '');
  return h.startsWith(SHARE_PREFIX) ? h.slice(SHARE_PREFIX.length) : null;
}
