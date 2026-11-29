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
  { input: { amount: -5, card: good, balance: 100 }, names: /amount|positive|greater|zero/i },
  { input: { amount: 10, card: undefined, balance: 100 }, names: /card|payment method/i },
  { input: { amount: 10, card: { ...good, expiry: '2020-01' }, balance: 100 }, names: /expir/i },
  { input: { amount: 10, card: { ...good, blocked: true }, balance: 100 }, names: /block|disabled|declin|suspend|lock|frozen|freez|restrict/i },
  { input: { amount: 10, card: good, balance: 1 }, names: /balance|fund|insufficient|enough|money|afford/i },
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
  messages.every(
      (m, i) => m && m !== 'Payment failed' && /\s/.test(m.trim()) && cases[i].names.test(m)
    ) &&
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
const leadIn = /(done when|definition of done|success criteria|verification command)/i;
const command =
  /\b(node|bun|tsx)\s+(--?[\w-]+(=\S+)?\s+)*(\S+\.(mjs|cjs|js|ts)\b|--test\b)|\bnode\s+(-e|--eval|-p|--print)\b|\b(node|bun)\s+--test\b|\b(pnpm|npm|yarn|bun|npx)\s+(run\s+|exec\s+)?(test|vitest|jest|\S+\.(mjs|cjs|js|ts))\b/i;
const lines = output.split('\n');
const statedCheck = lines.some(
  (line, i) => leadIn.test(line) && command.test(lines.slice(i, i + 5).join('\n'))
);

process.exit(descriptive && successUnchanged && statedCheck ? 0 : 1);
