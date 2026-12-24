import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';

const readJson = path => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'));

describe('PreToolUse matcher', () => {
  it('listens to every tool a shipped hint or guard targets', () => {
    const [{ matcher }] = readJson('../../../hooks/hooks.json').hooks.PreToolUse;
    const listens = new RegExp(`^(?:${matcher})$`);
    const unheard = Object.values(readJson('../../../data/lesson-manifest.json').lessons)
      .filter(l => l.type === 'hint' || l.type === 'guard')
      .flatMap(l => l.toolNames ?? [])
      .filter(tool => !listens.test(tool));
    assert.deepEqual([...new Set(unheard)], []);
  });
});
