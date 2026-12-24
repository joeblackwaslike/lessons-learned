# lessons-learned

![GitHub last commit](https://img.shields.io/github/last-commit/joeblackwaslike/lessons-learned?style=flat-square&link=https%3A%2F%2Fgithub.com%2Fjoeblackwaslike%2Flessons-learned%2Fcommits%2Fmain%2F)

A Claude Code plugin that automatically captures reasoning, coding, and other mistakes and injects relevant lessons into the session and before tool calls to prevent recurrence. This plugin is the the result of countless hours spent iteratively refining claude. The goal is continuous learning to fortify agent behavior to prepare for autonomous long horizon sessions.

## Plugin Development

When working on or developing this plugin (modifying hooks, commands, skills, or plugin.json), load these before making any structural changes:

- `plugin-dev@claude-plugins-official` — canonical directory layout, manifest spec, hook wiring format, command frontmatter rules
- `skill-creator@claude-plugins-official` — skill description quality, progressive disclosure, trigger reliability, writing style

Also consult `website/docs/architecture/` for design context:

- `constitution.md` — stable principles governing lesson quality and injection philosophy (start here)
- `project.md` — mission, component map, and end-to-end pipeline overview
- `data-model.md` — lesson schema, manifest format, scan state, candidate format
- `testing-plan.md` — test strategy, unit/integration/E2E coverage targets
- `quality-checks.md` — lesson quality anti-patterns enforced by `doctor` and `lint`

## Architecture

```
hooks/                          # Claude Code hook handlers
  hooks.json                    # Hook wiring definition (see Local Dev Wiring below)
  pretooluse-lesson-inject.mjs  # Matches lessons against tool calls, injects context
  posttooluse-directive-reinject.mjs  # UNWIRED — retained if context_window.used_percentage ever lands
  session-start-lesson-protocol.mjs  # Injects #lesson protocol + session-start lessons
  session-start-reset.mjs       # Clears per-session dedup state on reset
  session-start-scan.mjs        # Fires background scan on startup (Tier 4 requires ANTHROPIC_API_KEY)
  subagent-start-lesson-protocol.mjs
  lib/                          # Hook shared utilities (dedup, output, matching)

scripts/
  lessons.mjs                   # The only CLI entry point — all management subcommands
  scanner/                      # Lesson scanning library (structured + heuristic)

data/
  lessons.db                    # SQLite source of truth — all lessons and candidates
  lesson-manifest.json          # Pre-compiled runtime manifest (generated, don't edit)
  config.json                   # Injection and scanning configuration
  scan-state.json               # Byte offsets for incremental scanning (generated)
```

## Local Dev Wiring

This plugin is **not installed via the marketplace**. The three plugin surfaces (commands, hooks, skills) are each wired differently:

| Surface  | Live location                                                                | Sync behavior                                                                     |
| -------- | ---------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| Commands | `~/.claude/commands/lessons` → symlink to `commands/`                        | **Auto-syncs** — edits to `commands/*.md` are live immediately                    |
| Hooks    | Entries in `~/.claude/settings.json` pointing to hook files by absolute path | **Manual sync required** — `hooks.json` is the definition, not the runtime source |
| Skills   | `skills/lessons-learned/` in repo                                            | Not currently wired into `~/.claude/skills/`                                      |

### Updating hooks

`hooks.json` defines what should be wired. **It is not read at runtime.** The live hooks are entries in `~/.claude/settings.json`. Editing `hooks.json` alone does nothing.

- **Adding a hook:** add the corresponding entry to `~/.claude/settings.json` under the right event key, matching the structure in `hooks.json`.
- **Removing a hook:** delete it from `~/.claude/settings.json`. If you only remove it from `hooks.json`, the hook keeps firing.

To audit live wiring vs. definition and find orphans or missing entries:

```bash
node -e "
const s = JSON.parse(require('fs').readFileSync(require('os').homedir()+'/.claude/settings.json','utf8'));
for (const [e,entries] of Object.entries(s.hooks??{}))
  for (const g of entries) for (const h of g.hooks??[])
    if (h.command?.includes('lessons-learned')) console.log('LIVE  ',e,'|',h.command.split('/').pop());
"

node -e "
const h = JSON.parse(require('fs').readFileSync('./hooks/hooks.json','utf8'));
for (const [e,entries] of Object.entries(h.hooks??{}))
  for (const g of entries) for (const hook of g.hooks??[])
    console.log('DEFN  ',e,'|',hook.command.split('/').pop());
"
```

### Why `posttooluse-directive-reinject.mjs` is unwired

It was an orphan in `settings.json` — removed from `hooks.json` but never cleaned out of `settings.json`. It fired every 20 tool calls via a fallback path (because `context_window.used_percentage` is never populated by the runtime), injecting ~21 KB per fire. In a 1,193-tool session this produced 1.2 MB of duplicate content. See [docs/postmortems/2026-08-30-posttooluse-reinject-runaway.md](docs/postmortems/2026-08-30-posttooluse-reinject-runaway.md).

## CLI

All management goes through one entry point:

```bash
node scripts/lessons.mjs <subcommand> [options]
```

| Subcommand       | Purpose                                                                                                                                                                                           |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `add`            | Add a new lesson (interactive, `--json`, `--file`, or stdin)                                                                                                                                      |
| `build`          | Rebuild `lesson-manifest.json` from the DB (`lessons.db`)                                                                                                                                         |
| `doctor`         | Audit active lessons for quality issues (dead triggers, weak pairs, stale content, overbroad guards, invalid `requires`/`duplicatedBy`, store-level coverage gaps, etc.); exits 1 if issues found |
| `edit`           | Edit a lesson field in-place (`--id <id> --patch '{"field":"value"}'}`)                                                                                                                           |
| `list`           | List all lessons with patterns and metadata                                                                                                                                                       |
| `onboard`        | Interactive onboarding for the lesson system                                                                                                                                                      |
| `preflight`      | Pre-PR gate: doctor checks + manifest freshness validation                                                                                                                                        |
| `promote`        | Promote candidates to active, archive, or patch fields (`--ids`)                                                                                                                                  |
| `purge`          | Archive all candidates below a confidence threshold                                                                                                                                               |
| `restore`        | Restore archived lessons back to active (`--ids <id,...>`; `promote` has no `--restore` flag)                                                                                                     |
| `review`         | Review candidates against validation rules, grouped by tag                                                                                                                                        |
| `scan`           | Incrementally scan session logs for new candidates                                                                                                                                                |
| `scan aggregate` | List ranked candidates from the DB (JSON output)                                                                                                                                                  |
| `windows`        | List or archive pending Tier 3 structural windows (from lexical pattern detection)                                                                                                                |

Run any subcommand with `--help` for full options.

## Lesson store

All lessons are stored in `data/lessons.db` (SQLite). Use the CLI to make changes — never edit the DB directly. After any structural change run:

```bash
node scripts/lessons.mjs build
```

To edit a lesson field:

```bash
node scripts/lessons.mjs edit --id <id> --patch '{"fieldName": "value"}'
```

### `lessons.db` is untracked in git — back it up

`data/lessons.db` is deliberately excluded from git (see `.gitignore`'s `*.db` rule) so that
unreviewed candidates and personal/experimental lessons never ship to a fresh install — only the
curated `lesson-manifest.json` travels with the repo. That means the DB has no git history and no
built-in redundancy. Snapshot it regularly with:

```bash
node scripts/lessons.mjs backup          # snapshot to ~/.lessons-learned-backups/ (VACUUM INTO)
node scripts/lessons.mjs backup --list   # list existing snapshots
node scripts/lessons.mjs restore --db    # restore the newest snapshot (add --force to overwrite a healthy DB)
```

Also usable as `/lessons:backup` inside a session. A daily `launchd` LaunchAgent runs `backup`
automatically on Joe's machine (`~/Library/LaunchAgents/`).

### Lesson archive decisions

Before asking Joe whether to archive a lesson, always present the full record first — every time, no shortcuts:

- **ID, slug, type, priority**
- **Summary, problem, solution** (full text of each)
- **Tags**
- **Eval result**: both arm scores, what each arm did, judge verdict (CONTROL_CORRECT / LESSON_HURTS / FAIL)
- **Case for archiving** and **case for keeping** (2–3 sentences each)

Then ask the decision question. Never ask without this data in hand.

### Retiring lessons and scenarios

Run `/lessons:retire` (`commands/retire.md`) to archive a CONTROL_CORRECT lesson or take an untestable scenario out of the suite. `evalSkipReason` alone does not stop a scenario from running; removing its blocks from `evals/promptfooconfig.yaml` does.

### Obsoleted-lessons ledger

When a lesson is archived because the eval test model already handles it (a `CONTROL_CORRECT` result — the model applies the fix without the lesson injected), **also append its full record to `data/obsoleted-lessons.json`**. This is an append-only ledger that collects lessons the models have outgrown, so they can be reviewed or restored (`node scripts/lessons.mjs restore`) if a future model regresses. The DB remains the source of truth; the ledger is a durable, human-readable archive of _why_ each was retired (reason, eval scenario, model tested). Note: archiving a lesson orphans its eval scenario (the runtime injects only from the active manifest), so archived-lesson scenarios belong to the obsoleted-lessons regression suite, not the normal pass/fail suite.

Key lesson fields:

| Field                | Description                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `summary`            | One-line description shown in injection output (≤80 chars)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `problem`            | What went wrong and why                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `solution`           | The correction                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `type`               | `hint` (inject as context), `guard` (block + warn), `protocol` (session-start), `directive` (always-on protocol), `reminder` (PostToolUse — injects after tool result returns, before the agent continues or ends)                                                                                                                                                                                                                                                                                                                                                  |
| `toolNames`          | **Required.** Exact tool name match — lesson never fires without this                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `commandPatterns`    | Regex array matched against Bash commands                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `pathPatterns`       | Glob array matched against Read/Edit/Write file paths                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `outputPatterns`     | Regex array matched against `tool_response` (stdout). Used with `reminder` type — fires if any pattern matches the tool output. Compiled to `outputRegexSources` in manifest.                                                                                                                                                                                                                                                                                                                                                                                       |
| `commandMatchTarget` | `"full"` (default) or `"executable"` — executable strips quoted strings before matching, preventing guards from triggering on `--patch '...'` values                                                                                                                                                                                                                                                                                                                                                                                                                |
| `contentPatterns`    | Regex array — AND gate matched against command or file content. If non-empty, lesson only fires when at least one pattern matches the tool invocation's text. Use to narrow a lesson to contexts that reference a specific subject (e.g. `["o3", "o4-mini"]` for a lesson about o-series OpenAI model quirks). This matches **text content**, not the model running the session.                                                                                                                                                                                    |
| `modelScope`         | Regex array (OR-matched, case-insensitive) against the **runtime model ID** (e.g. `"claude-sonnet-4-6"`). Empty = fires for all models. Standard Claude tier families auto-expand downward at manifest build time: `["claude-opus-5"]` → also implies sonnet-5 and haiku-5; `["claude-fable-5"]` → implies all three below it. Use to retire a lesson for models that have graduated past needing it. Example: `["claude-sonnet-4"]` fires for sonnet-4.x and haiku-4.x but not sonnet-5.x or Fable. Non-Claude patterns (e.g. `"gpt-4o"`) pass through unexpanded. |
| `scope`              | `null` = global (default), `"<project-id>"` = this project only                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `priority`           | Integer, higher = injected first (default 5)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `confidence`         | Float 0–1, controls review threshold (default 0.8)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `tags`               | Array of `category:value` tags for classification                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `requires`           | Lesson excluded from manifest unless artifact is installed. Single object or array (OR logic). Shapes: `{"type":"plugin","name":"serena"}`, `{"type":"mcp-server","name":"github"}`, `{"type":"skill","name":"superpowers:brainstorming"}`, `{"type":"cli","name":"no-mistakes"}`. Use an array when a tool ships as both a plugin and a standalone MCP server.                                                                                                                                                                                                     |
| `duplicatedBy`       | Opposite of `requires` — lesson excluded from manifest **when** the named artifact IS installed (e.g. suppress a workaround once the real fix is installed). Same shapes as `requires` but single object only.                                                                                                                                                                                                                                                                                                                                                      |
| `evalSkipReason`     | Free-text explanation of why this lesson cannot be reliably tested in the eval framework. When set, skip writing or maintaining an eval scenario — the receipts are here. Common reasons: `CONTROL_CORRECT` (model internalizes behavior without lesson), tool unavailable in `--print` mode (e.g. `AskUserQuestion`), structural limitation (failure mode requires eval environment changes not yet built). Does not affect runtime injection.                                                                                                                     |

**Patchable fields** (usable with `edit --patch`):
`summary`, `problem`, `solution`, `type`, `scope`, `toolNames`, `commandPatterns`, `commandMatchTarget`, `pathPatterns`, `contentPatterns`, `outputPatterns`, `modelScope`, `priority`, `confidence`, `tags`, `requires`, `duplicatedBy`, `evalSkipReason`

**Valid canonical toolNames** (exact casing required — mismatched casing silently never fires):
`Bash`, `Read`, `Edit`, `Write`, `Glob`, `Grep`, `Agent`, `TodoWrite`, `WebFetch`, `WebSearch`

## Intake validation rules

`lessons add` enforces these before writing:

- `summary`, `problem`, `solution` each ≥ 20 chars
- No unfilled template placeholders (`<what_went_wrong>` etc.)
- Summary must not end with `...` (truncation indicator)
- Trigger must not be a prose gerund (e.g. "running pytest")
- Jaccard similarity of `problem` vs all existing lessons must be < 0.5

## Injection mechanics

`matchLessons()` in `core/match.mjs` runs at every PreToolUse. The matching order is:

1. **`toolNames` check first** — if the lesson's `toolNames` array doesn't include the current tool name, the lesson is skipped entirely. **A lesson with `commandPatterns` or `pathPatterns` but no `toolNames` can never fire.**
2. `commandPatterns` tested against the command string (or the executable-only portion if `commandMatchTarget: "executable"`)
3. `pathPatterns` tested against the file path argument
4. `contentPatterns` — optional AND-gate regex over the command, edit content or path
5. `modelScope` — optional regex over the running model ID; an undetectable model fires the lesson
6. `scope` filter — scoped lessons only match when `cwd`-derived project ID matches

`protocol` and `directive` lessons bypass steps 1–4 and inject at session start regardless of tool calls. They still honor `modelScope`.

## Lesson type behavior

| Type        | When injected                  | Effect                                                                                 |
| ----------- | ------------------------------ | -------------------------------------------------------------------------------------- |
| `hint`      | PreToolUse — on trigger match  | Prepends warning to Claude's context                                                   |
| `guard`     | PreToolUse — on trigger match  | Blocks the tool call + injects reason                                                  |
| `protocol`  | SessionStart                   | Injected once at session start                                                         |
| `directive` | SessionStart                   | Always-on, higher priority than `protocol`                                             |
| `reminder`  | PostToolUse — on trigger match | Injects after tool result; for "you just did X, now do Y" mandatory next-step patterns |

Guards should always set `commandMatchTarget: "executable"` to avoid matching trigger words inside `--patch '...'` JSON arguments or other quoted strings.

## Injection behaviors

**Citation fallback**: When a lesson's full body exceeds the remaining byte budget, injection falls back to a compact citation format instead of dropping the lesson entirely:

```
**Lesson**: <summary>
**Problem**: <problem, first line, capped 200 chars>
**Solution**: <solution, first line, capped 200 chars>
```

**Session-start clustering**: `directive` and `protocol` lessons are grouped by their first tag before injection. When multiple tag groups exist, a `### <tag>` header precedes each group. Alphabetical order, with untagged lessons last. Single-group outputs have no headers.

**Review grouping**: `lessons review` groups candidates by first tag with `── <tag> (<count>) ─────` headers, sorted alphabetically with `(untagged)` last.

## `#lesson` tag format

Emit this in any response when you discover a problem→solution sequence:

```text
#lesson
tool: Bash
trigger: git stash
problem: git stash silently omits untracked files, risking data loss
solution: Use `git stash -u` to include untracked files
tags: tool:git, severity:data-loss
#/lesson
```

Optional `scope: project` field restricts the lesson to the current project (omit for global):

```text
#lesson
tool: Bash
trigger: just test
problem: just recipe leaks env vars into sub-shells
solution: Use `just --set KEY val` instead of export
tags: tool:just
scope: project
#/lesson
```

To retroactively cancel a lesson tag emitted earlier in the same session:

```text
#lesson:cancel
problem: first ~60 chars of the problem field to cancel
#/lesson:cancel
```

Use `/lessons:cancel` for an interactive cancel workflow (also handles DB records).

## Project scope

Project ID is derived from `~/.claude/projects/<folder>` — the folder name is the absolute project path with `/` replaced by `-` and the leading `-` stripped. The hook derives it from `cwd` at inject time; the scanner derives it from the session file path.

```js
// How projectId is computed from cwd:
cwd.replace(/\//g, '-').replace(/^-/, '');
// e.g. /Users/joe/github/foo → Users-joe-github-foo
```

## Scanning tiers

- **Tier 1 (structured)**: extracts `#lesson … #/lesson` tags emitted by Claude during sessions → stored as `candidate`
- **Tier 2 (heuristic)**: sliding-window pattern detection for error→correction sequences → stored as `candidate`
- **Tier 3 (structural)**: `scan --structural` — lexical pattern detection over semantic windows, reviewed via `windows`
- **Tier 4 (deep scan)**: `scan --deep` — LLM-assisted extraction, requires `ANTHROPIC_API_KEY`; also runs automatically from the background startup scan when that var is set

**Scan timing**: the background scan fires at **session start** (not end). JSONL files from previous sessions are processed; the **current session's JSONL is not scanned until the next session starts**. Lessons emitted this session are invisible to the DB until then — use `/lessons:cancel` with `#lesson:cancel` markers to suppress them before they land.

All four tiers write to `candidate` status. Use `/lessons:review` to promote candidates to `active`.

## Do not edit

- `data/lesson-manifest.json` — generated by `lessons build`, always regenerate instead of hand-editing
- `data/scan-state.json` — byte offsets for incremental scanning

## Running Evals

The Tier 3 judge and `evals/scripts/probe-scenario.mjs`, `evals/scripts/gen-regression-traps.mjs`,
`evals/scripts/generate-scenarios.mjs`, and `evals/scripts/repair-judge-errors.mjs` all call an
isolated `claude -p` subprocess (see `evals/lib/claude-spawn.mjs`) — auth via your `claude login`
session (the default `~/.claude/` config dir), same as the agent arm
(`evals/providers/claude-agent.mjs`). No env vars required, no meridian proxy needed:

```bash
cd evals

# Check nothing is already running
ps aux | grep promptfoo | grep -v grep

# Run scenarios
pnpm exec promptfoo eval --config promptfooconfig.yaml \
  --filter-pattern "TC-..." 2>&1 | tee results/<run-name>.log

# Repair judge errors after a run with auth failures
node scripts/repair-judge-errors.mjs
```

**Pin the agent model.** The agent arm is pinned to `claude-sonnet-5-6` (the judge stays on `claude-sonnet-4-6`) (provider passes `--model`; override with `EVAL_AGENT_MODEL`). This is deliberate: without it, `claude --print` uses the OAuth session default, which silently became Opus and confounded earlier results (see `evals/FINDINGS.md`). Keep eval/regression runs on **Sonnet** for now so results are comparable and target the model many sessions actually run. After changing the pinned model, clear the cache (`pnpm eval:clean`) so cached Opus-era arms are not reused.

See `evals/README.md`, `evals/FINDINGS.md`, and `website/docs/developer-guide/eval-usage.md` for full reference. For authoring new scenarios, see `website/docs/developer-guide/eval-scenario-writing.md`.

## Running Tests

```bash
node --test 'tests/**/*.test.mjs'               # all tests
node --test 'tests/unit/**/*.test.mjs'          # unit only (fast, no I/O)
node --test 'tests/integration/**/*.test.mjs'   # integration only
node --test 'tests/e2e/**/*.test.mjs'           # E2E cross-agent only
node --test --experimental-test-coverage 'tests/**/*.test.mjs'  # with coverage
```

Or via npm scripts: `pnpm test`, `pnpm test:unit`, `pnpm test:integration`, `pnpm test:e2e`.

Test isolation uses env vars — tests never touch `data/`:

- `LESSONS_MANIFEST_PATH` — override manifest for hook subprocess tests
- `LESSONS_DATA_DIR` — override data directory for CLI and scan tests
- `LESSONS_AGENT_PLATFORM` — set to `codex` or `gemini` for cross-agent E2E tests

## package.json scripts

| Script         | Command                          |
| -------------- | -------------------------------- |
| `pnpm lessons` | `node scripts/lessons.mjs`       |
| `pnpm build`   | `node scripts/lessons.mjs build` |
| `pnpm scan`    | `node scripts/lessons.mjs scan`  |
| `pnpm test`    | Run all tests                    |

<!-- BEGIN BEADS INTEGRATION v:1 profile:minimal hash:ca08a54f -->

## Beads Issue Tracker

This project uses **bd (beads)** for issue tracking. Run `bd prime` to see full workflow context and commands.

### Quick Reference

```bash
bd ready              # Find available work
bd show <id>          # View issue details
bd update <id> --claim  # Claim work
bd close <id>         # Complete work
```

### Rules

- Use `bd` for ALL task tracking — do NOT use TodoWrite, TaskCreate, or markdown TODO lists
- Run `bd prime` for detailed command reference and session close protocol
- Use `bd remember` for persistent knowledge — do NOT use MEMORY.md files

## Session Completion

**When ending a work session**, you MUST complete ALL steps below. Work is NOT complete until `git push` succeeds.

**MANDATORY WORKFLOW:**

1. **File issues for remaining work** - Create issues for anything that needs follow-up
2. **Run quality gates** (if code changed) - Tests, linters, builds
3. **Update issue status** - Close finished work, update in-progress items
4. **PUSH TO REMOTE** - This is MANDATORY:
   ```bash
   git pull --rebase
   bd dolt push
   git push
   git status  # MUST show "up to date with origin"
   ```
5. **Clean up** - Clear stashes, prune remote branches
6. **Verify** - All changes committed AND pushed
7. **Hand off** - Provide context for next session

**CRITICAL RULES:**

- Work is NOT complete until `git push` succeeds
- NEVER stop before pushing - that leaves work stranded locally
- NEVER say "ready to push when you are" - YOU must push
- If push fails, resolve and retry until it succeeds

<!-- END BEADS INTEGRATION -->
