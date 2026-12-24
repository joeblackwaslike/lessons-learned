#!/usr/bin/env node

/**
 * PreToolUse hook — Claude Code adapter for the lessons-learned injection pipeline.
 *
 * Thin I/O glue: parse Claude Code stdin → core match/select → format Claude Code output.
 * All business logic lives in core/match.mjs and core/select.mjs.
 *
 * Performance target: <50ms total, typically <10ms.
 */

import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

import { parseHookInput } from './lib/stdin.mjs';
import { loadSeenSet, claimLesson, persistSeenState } from './lib/dedup.mjs';
import { formatHookOutput, formatEmptyOutput, formatBlockerOutput } from './lib/output.mjs';
import { matchLessons, findBlocker } from '../core/match.mjs';
import { selectCandidates } from '../core/select.mjs';
import { detectModel } from './lib/model.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const MANIFEST_PATH =
  process.env.LESSONS_MANIFEST_PATH ?? join(__dirname, '..', 'data', 'lesson-manifest.json');

// ─── Stage 1: Parse Input ───────────────────────────────────────────

const input = parseHookInput();
if (!input) {
  process.stdout.write(formatEmptyOutput());
  process.exit(0);
}

const { toolName, toolInput, sessionId, cwd } = input;

// Derive project ID from cwd: matches the ~/.claude/projects/<folder> naming convention
// where absolute path separators are replaced with dashes (e.g. /foo/bar → -foo-bar → foo-bar)
const projectId = cwd ? cwd.replace(/\//g, '-').replace(/^-/, '') : null;

// ─── Stage 2: Load Manifest ─────────────────────────────────────────

let manifest;
try {
  manifest = JSON.parse(readFileSync(MANIFEST_PATH, 'utf8'));
} catch {
  process.stdout.write(formatEmptyOutput());
  process.exit(0);
}

const config = manifest.config ?? {};
// Runtime env var overrides take precedence over manifest-embedded config
const maxLessons =
  process.env.LESSONS_MAX_LESSONS_PER_INJECTION !== undefined
    ? parseInt(process.env.LESSONS_MAX_LESSONS_PER_INJECTION, 10)
    : (config.maxLessonsPerInjection ?? 3);
const budgetBytes =
  process.env.LESSONS_INJECTION_BUDGET_BYTES !== undefined
    ? parseInt(process.env.LESSONS_INJECTION_BUDGET_BYTES, 10)
    : (config.injectionBudgetBytes ?? 4096);

// ─── Stage 3: Match + Block check ───────────────────────────────────

const command = toolName === 'Bash' ? (toolInput.command ?? '') : '';
const filePath = toolName !== 'Bash' ? (toolInput.file_path ?? '') : '';

// Edit payload, so content-specific lessons (commandPatterns on Edit/Write) can
// gate on what is actually being written rather than firing on every file.
const content =
  toolName === 'Write'
    ? (toolInput.content ?? '')
    : toolName === 'Edit'
      ? (toolInput.new_string ?? '')
      : toolName === 'MultiEdit'
        ? (toolInput.edits ?? []).map(e => e?.new_string ?? '').join('\n')
        : '';

const currentModel = detectModel({
  transcript_path: input.transcriptPath,
  agent_id: input.agentId === 'main' ? undefined : input.agentId,
});

const matches = matchLessons(
  manifest.lessons ?? {},
  toolName,
  command,
  filePath,
  projectId,
  content,
  currentModel
);

// Only hint and guard types are handled at PreToolUse; reminder lessons fire PostToolUse.
const preToolMatches = matches.filter(m => m.type === 'hint' || m.type === 'guard' || !m.type);

if (preToolMatches.length === 0) {
  process.stdout.write(formatEmptyOutput());
  process.exit(0);
}

const blocker = findBlocker(preToolMatches, command);
if (blocker) {
  // Block via JSON permissionDecision:"deny" + exit 0 (the PreToolUse contract).
  // NOT exit 2 — that channel reads the reason from stderr, so a stdout reason is
  // dropped and Claude Code reports a spurious "No stderr output" hook error.
  process.stdout.write(formatBlockerOutput(blocker.reason));
  process.exit(0);
}

// ─── Stage 4–5: Dedup, rank, budget ─────────────────────────────────

// Fast-path: if every hint in `preToolMatches` is already in the env-var seen list,
// skip the file I/O entirely. Guards were already checked above and are never
// in the seen set, so this check is safe to apply to hint matches only.
const hintMatches = preToolMatches.filter(m => m.type !== 'guard');
if (hintMatches.length > 0) {
  const seenFromEnv = new Set((process.env.LESSONS_SEEN ?? '').split(',').filter(Boolean));
  if (hintMatches.every(m => seenFromEnv.has(m.slug))) {
    process.stdout.write(formatEmptyOutput());
    process.exit(0);
  }
}

const seenSet = loadSeenSet(sessionId);
const { injected, dropped, seen } = selectCandidates(preToolMatches, seenSet, {
  maxLessons,
  budgetBytes,
  claimFn: slug => claimLesson(sessionId, slug),
});

if (injected.length === 0) {
  process.stdout.write(formatEmptyOutput());
  process.exit(0);
}

// ─── Stage 6: Format Output ─────────────────────────────────────────

const lessonsSeen = persistSeenState(sessionId, seen);

const target = command
  ? `\`${command.slice(0, 80)}${command.length > 80 ? '...' : ''}\``
  : [toolName, filePath].filter(Boolean).join(': ');

const count = injected.length;
const summary = `[lessons-learned] ${count} lesson${count > 1 ? 's' : ''} matched for ${target}`;
const body = injected.map(l => l.text).join('\n\n');

const context = [
  '<details>',
  `<summary>${summary} — <em>Why am I seeing this?</em></summary>`,
  '',
  'The **[lessons-learned](https://github.com/joeblackwaslike/lessons-learned)** plugin matched this tool call against known pitfall patterns and injected the following warnings for Claude to consider before executing.',
  '',
  '---',
  '',
  body,
  '',
  '</details>',
].join('\n');

process.stdout.write(
  formatHookOutput(context, lessonsSeen, {
    injected: injected.map(l => l.slug),
    dropped,
  })
);
