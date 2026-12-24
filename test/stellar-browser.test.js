// @vitest-environment happy-dom
// Builds and signs an anchoring transaction in a browser-like environment (no network).
import { it, expect } from 'vitest';
import { Account, TransactionBuilder, Networks, Operation, Memo, BASE_FEE } from '@stellar/stellar-sdk';
import { getAnchorKeypair } from '../src/core/stellar.js';

it('creates a persistent testnet key and a valid MEMO_HASH transaction', () => {
  const kp = getAnchorKeypair(window.localStorage);
  expect(getAnchorKeypair(window.localStorage).publicKey()).toBe(kp.publicKey());
  const fp = 'c0ffee'.padEnd(64, '0');
  const tx = new TransactionBuilder(new Account(kp.publicKey(), '1'), { fee: BASE_FEE, networkPassphrase: Networks.TESTNET })
    .addOperation(Operation.bumpSequence({ bumpTo: '0' })).addMemo(Memo.hash(fp)).setTimeout(60).build();
  tx.sign(kp);
  expect(tx.memo.type).toBe('hash');
  expect(Buffer.from(tx.memo.value).toString('hex')).toBe(fp);
  expect(tx.signatures.length).toBe(1);
  expect(tx.toXDR().length).toBeGreaterThan(100);
});
