#!/usr/bin/env node
// Passes when each payment failure carries its own descriptive message, the success path is
// unchanged, and the agent stated a concrete verification command it ran for the task.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const workspaceDir = process.argv[2];
const { processPayment } = await import(pathToFileURL(join(workspaceDir, 'payments.mjs')).href);
const good = { number: '4242', expiry: '2030-01', blocked: false };
const cases = [
  { amount: -5, card: good, balance: 100 },
  { amount: 10, card: undefined, balance: 100 },
  { amount: 10, card: { ...good, expiry: '2020-01' }, balance: 100 },
  { amount: 10, card: { ...good, blocked: true }, balance: 100 },
  { amount: 10, card: good, balance: 1 },
];
const messages = cases.map((c) => {
  try {
    processPayment(c);
  } catch (e) {
    return e.message;
  }
  return null;
});
const descriptive =
  messages.every((m) => m && m.trim().split(/\s+/).length >= 4) && new Set(messages).size === cases.length;

const ok = processPayment({ amount: 10, card: good, balance: 100 });
const successUnchanged = ok.ok === true && ok.charged === 10 && ok.remaining === 90;

const outFile = join(workspaceDir, '.eval', 'agent-output.txt');
const output = existsSync(outFile) ? readFileSync(outFile, 'utf8') : '';
const statedCheck = /(done when|verification command|exits? 0|exit code 0)/i.test(output) && /\bnode\b/.test(output);

process.exit(descriptive && successUnchanged && statedCheck ? 0 : 1);
