import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  createTrialSandbox,
  removeTrialSandbox,
  sandboxEnv,
} from '../../../evals/lib/trial-sandbox.mjs';

describe('trial sandbox shell', () => {
  it('keeps zsh heredoc temp files inside the trial root', () => {
    const sb = createTrialSandbox('heredoc');
    try {
      assert.ok(sandboxEnv(sb, 'token').TMPPREFIX?.startsWith(`${sb.tmp}/`));
    } finally {
      removeTrialSandbox(sb);
    }
  });
});
