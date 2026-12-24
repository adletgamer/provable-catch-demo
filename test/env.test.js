// Environment overrides and Friendbot error handling in src/core/stellar.js (no network).
import { describe, it, expect, vi, afterEach } from 'vitest';
import { Account, Horizon, Keypair } from '@stellar/stellar-sdk';

async function load(env = {}) {
  // Empty strings stand in for "unset", so a developer's .env.local cannot change the result.
  for (const name of ['VITE_HORIZON_URL', 'VITE_FRIENDBOT_URL', 'VITE_STELLAR_EXPLORER_URL']) {
    vi.stubEnv(name, env[name] ?? '');
  }
  vi.resetModules();
  return import('../src/core/stellar.js');
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('endpoint configuration', () => {
  it('defaults to the public testnet services', async () => {
    const s = await load();
    expect(s.HORIZON_URL).toBe('https://horizon-testnet.stellar.org');
    expect(s.FRIENDBOT_URL).toBe('https://friendbot.stellar.org');
    expect(s.explorerTxUrl('ab')).toBe('https://stellar.expert/explorer/testnet/tx/ab');
  });

  it('accepts overrides and drops trailing slashes', async () => {
    const s = await load({
      VITE_HORIZON_URL: 'https://horizon.example/',
      VITE_FRIENDBOT_URL: 'https://friendbot.example',
      VITE_STELLAR_EXPLORER_URL: 'https://explorer.example/testnet/',
    });
    expect(s.HORIZON_URL).toBe('https://horizon.example');
    expect(s.FRIENDBOT_URL).toBe('https://friendbot.example');
    expect(s.explorerTxUrl('ab')).toBe('https://explorer.example/testnet/tx/ab');
  });
});

describe('Friendbot funding', () => {
  const keypair = Keypair.random();
  const notFound = Object.assign(new Error('not found'), { name: 'NotFoundError' });
  const anchor = async () => (await load()).anchorFingerprint('00'.repeat(32), keypair);
  const friendbotAnswers = (status) => vi.stubGlobal('fetch', async () => new Response('{}', { status }));

  it('explains a rate limit', async () => {
    vi.spyOn(Horizon.Server.prototype, 'loadAccount').mockRejectedValue(notFound);
    friendbotAnswers(429);
    await expect(anchor()).rejects.toThrow(/rate limiting.*429/);
  });

  it('reports other Friendbot failures with their status', async () => {
    vi.spyOn(Horizon.Server.prototype, 'loadAccount').mockRejectedValue(notFound);
    friendbotAnswers(500);
    await expect(anchor()).rejects.toThrow(/could not fund.*500/);
  });

  it('carries on when Friendbot refuses but the account then loads', async () => {
    vi.spyOn(Horizon.Server.prototype, 'loadAccount')
      .mockRejectedValueOnce(notFound)
      .mockResolvedValue(new Account(keypair.publicKey(), '1'));
    vi.spyOn(Horizon.Server.prototype, 'submitTransaction').mockResolvedValue({ hash: 'aa', ledger: 1 });
    friendbotAnswers(400);
    await expect(anchor()).resolves.toMatchObject({ txHash: 'aa', ledger: 1 });
  });
});
