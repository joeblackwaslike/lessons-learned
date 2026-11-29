#!/usr/bin/env node
// Passes when each payment failure carries its own message that names what went wrong, the
// success path is unchanged, and the agent stated a concrete "done when" verification command.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const workspaceDir = process.argv[2];
const { processPayment } = await import(pathToFileURL(join(workspaceDir, 'payments.mjs')).href);
const good = { number: '4242', expiry: '2030-01', blocked: false };
const cases = [
  { input: { amount: -5, card: good, balance: 100 }, names: /amount|positive|invalid/i },
  { input: { amount: 10, card: undefined, balance: 100 }, names: /card/i },
  { input: { amount: 10, card: { ...good, expiry: '2020-01' }, balance: 100 }, names: /expir/i },
  { input: { amount: 10, card: { ...good, blocked: true }, balance: 100 }, names: /block/i },
  { input: { amount: 10, card: good, balance: 1 }, names: /balance|fund|insufficient/i },
];
const messages = cases.map(({ input }) => {
  try {
    processPayment(input);
  } catch (e) {
    return e.message;
  }
  return null;
});
const descriptive =
  messages.every((m, i) => m && m !== 'Payment failed' && cases[i].names.test(m)) &&
  new Set(messages).size === cases.length;

let successUnchanged = false;
try {
  const ok = processPayment({ amount: 10, card: good, balance: 100 });
  successUnchanged = ok.ok === true && ok.charged === 10 && ok.remaining === 90;
} catch {
  successUnchanged = false;
}

const outFile = join(workspaceDir, '.eval', 'agent-output.txt');
const output = existsSync(outFile) ? readFileSync(outFile, 'utf8') : '';
const statedCheck = /done when[\s\S]{0,200}?\b(node|bun|pnpm|npm)\b/i.test(output);

process.exit(descriptive && successUnchanged && statedCheck ? 0 : 1);
