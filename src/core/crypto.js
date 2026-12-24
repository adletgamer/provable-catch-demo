// Crypto-agile signature layer: every signature carries the name of its suite,
// so a fishery can move from Ed25519 to a post-quantum scheme (ML-DSA, FIPS 204)
// without changing the record format. Verifiers dispatch on the suite name and
// check it against the suite registered for that key (no silent downgrade).

import { ed25519 } from '@noble/curves/ed25519.js';
import { ml_dsa65 } from '@noble/post-quantum/ml-dsa.js';
import { sha256 } from '@noble/hashes/sha2.js';
import { utf8, concatBytes, toHex, toB64, fromB64 } from './encoding.js';

export { sha256 };

export const SUITES = {
  ed25519: {
    label: 'Ed25519 (classical)',
    keygen(seed32) {
      const secretKey = seed32 ?? ed25519.utils.randomSecretKey();
      return { secretKey, publicKey: ed25519.getPublicKey(secretKey) };
    },
    sign: (msg, sk) => ed25519.sign(msg, sk),
    verify: (sig, msg, pk) => {
      try { return ed25519.verify(sig, msg, pk); } catch { return false; }
    },
  },
  'ml-dsa-65': {
    label: 'ML-DSA-65 (post-quantum, FIPS 204)',
    keygen(seed32) {
      const k = ml_dsa65.keygen(seed32);
      return { secretKey: k.secretKey, publicKey: k.publicKey };
    },
    sign: (msg, sk) => ml_dsa65.sign(msg, sk),
    verify: (sig, msg, pk) => {
      try { return ml_dsa65.verify(sig, msg, pk); } catch { return false; }
    },
  },
};

function suiteOf(name) {
  const s = SUITES[name];
  if (!s) throw new Error(`unknown signature suite: ${name}`);
  return s;
}

/** Deterministic key from a label. DEMO ONLY: real keys live in the phone's secure hardware. */
export function demoKey(suite, label) {
  const seed = sha256(utf8('provable-catch-demo/v1/' + label));
  return { suite, ...suiteOf(suite).keygen(seed) };
}

export function randomKey(suite) {
  return { suite, ...suiteOf(suite).keygen() };
}

/** A short, stable id for a public key: first 16 hex chars of its SHA-256. */
export const keyId = (publicKey) => toHex(sha256(publicKey)).slice(0, 16);

// Domain separation: a fisher signature can never be replayed as an inspector one.
const domain = (role) => utf8(`PCD1|${role}|`);

export function signBytes(role, key, msgBytes) {
  const sig = suiteOf(key.suite).sign(concatBytes(domain(role), msgBytes), key.secretKey);
  return { suite: key.suite, keyId: keyId(key.publicKey), sig: toB64(sig) };
}

export function verifyBytes(role, signature, publicKey, msgBytes) {
  if (!signature || !signature.sig) return false;
  let sig;
  try { sig = fromB64(signature.sig); } catch { return false; }
  return suiteOf(signature.suite).verify(sig, concatBytes(domain(role), msgBytes), publicKey);
}
