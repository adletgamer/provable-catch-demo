// Anchoring on the Stellar TESTNET (free, test money only).
// One transaction per record: a no-op BUMP_SEQUENCE operation whose MEMO_HASH
// is the record's 32-byte SHA-256 fingerprint. Anyone can look it up later.

import { Horizon, Keypair, TransactionBuilder, Networks, Operation, Memo, BASE_FEE } from '@stellar/stellar-sdk';

// Endpoints can be overridden with VITE_* variables (see .env.example). The Vite
// build and Vitest expose them on import.meta.env; plain Node scripts have only
// process.env. The network is deliberately not configurable: this demo is TESTNET ONLY.
const env = import.meta.env
  ? {
      horizon: import.meta.env.VITE_HORIZON_URL,
      friendbot: import.meta.env.VITE_FRIENDBOT_URL,
      explorer: import.meta.env.VITE_STELLAR_EXPLORER_URL,
    }
  : {
      horizon: process.env.VITE_HORIZON_URL,
      friendbot: process.env.VITE_FRIENDBOT_URL,
      explorer: process.env.VITE_STELLAR_EXPLORER_URL,
    };
const baseUrl = (value, fallback) => (value?.trim() || fallback).replace(/\/+$/, '');

export const HORIZON_URL = baseUrl(env.horizon, 'https://horizon-testnet.stellar.org');
export const FRIENDBOT_URL = baseUrl(env.friendbot, 'https://friendbot.stellar.org');
const EXPLORER_URL = baseUrl(env.explorer, 'https://stellar.expert/explorer/testnet');
export const NETWORK = 'Stellar testnet';
export const explorerTxUrl = (hash) => `${EXPLORER_URL}/tx/${hash}`;

const STORAGE_KEY = 'pcd.anchorAccount';

/** The browser's own testnet account that pays the (fake) anchoring fees. */
export function getAnchorKeypair(storage = globalThis.localStorage) {
  let secret = storage?.getItem(STORAGE_KEY);
  if (!secret) {
    secret = Keypair.random().secret();
    storage?.setItem(STORAGE_KEY, secret);
  }
  return Keypair.fromSecret(secret);
}

async function ensureFunded(server, publicKey) {
  try {
    return await server.loadAccount(publicKey);
  } catch (e) {
    if (e?.response?.status !== 404 && e?.name !== 'NotFoundError') throw e;
    const r = await fetch(`${FRIENDBOT_URL}?addr=${encodeURIComponent(publicKey)}`);
    // Load even if Friendbot refused: it does so for an account that already exists.
    try {
      return await server.loadAccount(publicKey);
    } catch (loadError) {
      if (r.ok) throw loadError;
      if (r.status === 429) {
        throw new Error('Friendbot is rate limiting requests (HTTP 429). Wait a minute, then try again.');
      }
      throw new Error(`Friendbot could not fund the testnet account (HTTP ${r.status})`);
    }
  }
}

export async function anchorFingerprint(fingerprintHex, keypair = getAnchorKeypair()) {
  const server = new Horizon.Server(HORIZON_URL);
  const account = await ensureFunded(server, keypair.publicKey());
  const tx = new TransactionBuilder(account, { fee: BASE_FEE, networkPassphrase: Networks.TESTNET })
    .addOperation(Operation.bumpSequence({ bumpTo: '0' })) // no-op: valid and leaves no state behind
    .addMemo(Memo.hash(fingerprintHex))
    .setTimeout(60)
    .build();
  tx.sign(keypair);
  const res = await server.submitTransaction(tx);
  return {
    network: 'stellar-testnet',
    txHash: res.hash,
    ledger: res.ledger,
    fingerprint: fingerprintHex,
    account: keypair.publicKey(),
  };
}

function b64ToHex(b64) {
  const s = atob(b64);
  let h = '';
  for (let i = 0; i < s.length; i++) h += s.charCodeAt(i).toString(16).padStart(2, '0');
  return h;
}

/** Reads the anchor back from Horizon. Never throws: network trouble is reported as `error`. */
export async function lookupAnchor(txHash, fetchImpl = globalThis.fetch) {
  try {
    const r = await fetchImpl(`${HORIZON_URL}/transactions/${encodeURIComponent(txHash)}`);
    if (r.status === 404) return { network: NETWORK, found: false };
    if (!r.ok) return { network: NETWORK, error: `HTTP ${r.status}` };
    const tx = await r.json();
    return {
      network: NETWORK,
      found: tx.successful === true,
      memoHex: tx.memo_type === 'hash' && tx.memo ? b64ToHex(tx.memo) : null,
      ledger: tx.ledger,
      createdAt: tx.created_at,
    };
  } catch (e) {
    return { network: NETWORK, error: e?.message ?? String(e) };
  }
}
