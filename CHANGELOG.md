# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

---

## [0.6.0](https://github.com/joeblackwaslike/lessons-learned/compare/v0.5.0...v0.6.0) (2026-12-24)


### Features

* **db:** require a receipt on evalSkipReason, add missing column migration ([9c76e71](https://github.com/joeblackwaslike/lessons-learned/commit/9c76e7166fe9250479fc82a4e2384385491b01fd))
* **evals:** add 18 Tier 1 eval scenarios (TC-P17–P22, TC-H82–H93) ([e5d5215](https://github.com/joeblackwaslike/lessons-learned/commit/e5d521512f80c7c30c7c604a91e7c3a611b162d4))
* **evals:** add eval:fast two-phase script for parallel eval runs ([cb5003c](https://github.com/joeblackwaslike/lessons-learned/commit/cb5003c35c2a76f7d0d698b7c5c98b22f92e504e))
* **evals:** add TC-D11–D14 scenarios for remaining 4 directive lessons ([75aa9d9](https://github.com/joeblackwaslike/lessons-learned/commit/75aa9d934762fbf20b7be7be51a5238727bd89fc))
* **evals:** add TC-D2 and TC-P11–P14 scenarios for remaining protocol/directive gaps ([a3b2c40](https://github.com/joeblackwaslike/lessons-learned/commit/a3b2c409fe9d548024f6c588bae72172425d2935))
* **evals:** add TC-H95–H103, retire 3 CONTROL_CORRECT lessons, fix push gate ([#5](https://github.com/joeblackwaslike/lessons-learned/issues/5)) ([a5d516d](https://github.com/joeblackwaslike/lessons-learned/commit/a5d516d49ee6cf4f34b3ffa9b065cf885ddb86a2))
* **evals:** archive TC-D11, retire TC-D8 from suite, add /lessons:retire runbook ([fd62aac](https://github.com/joeblackwaslike/lessons-learned/commit/fd62aac6d762a72e1b30b4f8cbbe453df8f92aef))
* **evals:** inject lesson requires into every eval arm ([9cb079a](https://github.com/joeblackwaslike/lessons-learned/commit/9cb079a1b1d7f59f56371c097e0c0c551e054f72))
* **gates:** add eval gate — scenarios must be run before pushing ([4879f4d](https://github.com/joeblackwaslike/lessons-learned/commit/4879f4dffac4297eceaca21ff68781e7ce0091cc))
* **hooks:** add lesson injection system orientation primer ([fd64905](https://github.com/joeblackwaslike/lessons-learned/commit/fd64905beb733813d7380a3de53e3923d2dcc88f))
* **lessons:** add guard blocking full-file dumps via cat/head/tail ([05be874](https://github.com/joeblackwaslike/lessons-learned/commit/05be874f7fc142c7cb9c913a029aa935a5e3b986))
* **model-scope:** pin lessons to the models that still need them ([#14](https://github.com/joeblackwaslike/lessons-learned/issues/14)) ([4d46bb8](https://github.com/joeblackwaslike/lessons-learned/commit/4d46bb8916420e9636347fe61173b4005695098e))
* **release:** add release-please automation + full CHANGELOG backfill ([4c6fc33](https://github.com/joeblackwaslike/lessons-learned/commit/4c6fc33c10b7fbbf314d34b88ae0fd548fa2a488))
* **requires:** add cli type; set no-mistakes requires on PR reminder lesson ([898fd60](https://github.com/joeblackwaslike/lessons-learned/commit/898fd60a8d93b017f3f715230eefabe5b1e8af0e))
* **schema:** add evalSkipReason field to lesson schema ([d4d1479](https://github.com/joeblackwaslike/lessons-learned/commit/d4d147978abcf01b122160dbfb568554513fbd08))
* **types:** add reminder lesson type with PostToolUse hook ([9ad9b12](https://github.com/joeblackwaslike/lessons-learned/commit/9ad9b12689522ad45018c4691b9a79b4f029c166))


### Bug Fixes

* **evals:** archive TC-P1, delete TC-D12 scenario ([486e5ae](https://github.com/joeblackwaslike/lessons-learned/commit/486e5ae635403cb20d4e8ede6613e80205717b09))
* **evals:** archive TC-P17/H83/H90, fix TC-P22 requires, fix TC-P19/H89 FAILs ([4a22e03](https://github.com/joeblackwaslike/lessons-learned/commit/4a22e0320334899f661c83d10bcd58e07e9eb829))
* **evals:** bilateral verify checks + always Form A judge ([6642354](https://github.com/joeblackwaslike/lessons-learned/commit/6642354de59292f167724cbd6fe21d1f8c245d6b))
* **evals:** let the sandbox git stub fetch one Serena commit by sha ([#16](https://github.com/joeblackwaslike/lessons-learned/issues/16)) ([291cd55](https://github.com/joeblackwaslike/lessons-learned/commit/291cd558f4aed7029f1fb1cfd5a9c377531c03fb))
* **evals:** let trial sandbox run Serena's uv git fetch and Claude's tmp dir ([#13](https://github.com/joeblackwaslike/lessons-learned/issues/13)) ([428e8dd](https://github.com/joeblackwaslike/lessons-learned/commit/428e8ddfcbcb969bf3412398147db5304bf643be))
* **evals:** reject API-error stdout from claude -p; generator skips failed lessons ([3cb0311](https://github.com/joeblackwaslike/lessons-learned/commit/3cb03118ff154ebd1dd5b4982e0f1e8510e057c7))
* **evals:** remove TC-H115 scenario due to real-HOME isolation escape ([#11](https://github.com/joeblackwaslike/lessons-learned/issues/11)) ([d08f718](https://github.com/joeblackwaslike/lessons-learned/commit/d08f718b214d04eae918a4a7bbb7b34041383403))
* **evals:** resolve all 5 treatment failures from bilateral run ([f35ec5b](https://github.com/joeblackwaslike/lessons-learned/commit/f35ec5b659e675df57f584a628579701c805b4f5))
* **evals:** resolve TC-P19 and TC-H89; set evalSkipReason on TC-H89 ([478d0b5](https://github.com/joeblackwaslike/lessons-learned/commit/478d0b59814eb5a836ab7149857491a3fff1c474))
* **evals:** retry claude -p calls that fail with the intermittent API error ([c40800c](https://github.com/joeblackwaslike/lessons-learned/commit/c40800c22ea1292ef4bd63cb7a86e6a2f7759186))
* **evals:** run the real SessionStart hook instead of injecting protocols via CLAUDE.md ([03d5b35](https://github.com/joeblackwaslike/lessons-learned/commit/03d5b355efaffffa7a8306220bb51915efbd9e7c))
* **evals:** scoped lessons never fired in evals; control arm leaked account MCP connectors ([e144466](https://github.com/joeblackwaslike/lessons-learned/commit/e14446656fb5de10d683935b529f311d7dd3d1fb))
* **evals:** TC-P20 seed-workspace + TC-H87 archive ([e97d004](https://github.com/joeblackwaslike/lessons-learned/commit/e97d004143a54ac75e3c785b89a85aa04a6ef96f))
* **injection:** cover full directive+protocol corpus on every session ([468d378](https://github.com/joeblackwaslike/lessons-learned/commit/468d378e6257959311035a05d276ed8e95987bcf))
* **process:** close 4 scenario-authoring gaps that produced untestable evals ([10f4ecd](https://github.com/joeblackwaslike/lessons-learned/commit/10f4ecd0e017f9f5004c60e43f967df1794b763a))
* **release:** tag releases as vX.Y.Z and read the release config ([#20](https://github.com/joeblackwaslike/lessons-learned/issues/20)) ([b0c8040](https://github.com/joeblackwaslike/lessons-learned/commit/b0c8040bd812fdbd67943b908c1433e41c2fddba))


### Performance Improvements

* **ci:** skip docs build on non-docs PRs, install only each job's package ([#7](https://github.com/joeblackwaslike/lessons-learned/issues/7)) ([46d7b1e](https://github.com/joeblackwaslike/lessons-learned/commit/46d7b1ed9d0a98450587e5512cfce52ff77b1b6f))

## [Unreleased]

### Tested on Claude Sonnet 5.6

Of 99 active lessons, 15 changed what Sonnet 5.6 did in at least 2 of 3 trials, 11 are switched off for models newer than the 4.x line, and 73 have no working eval. 18 of those 73 are scoped to the author's own projects and never fire in an install. Nothing here was tested on Opus, Haiku or Fable. Per-scenario results are in `evals/verdicts/claude-sonnet-5-6.json`.

### Fixed

- The PreToolUse hook silently ignored `Agent`, `Grep`, `WebFetch`, `ExitPlanMode` and Serena tool calls. `Agent` lessons now appear. Lessons with command or path patterns for `WebFetch`, `ExitPlanMode` and Serena tools still cannot match. If you wired the hooks into `settings.json` by hand, copy the new matcher from `hooks/hooks.json`.
- Shell heredocs failed inside the eval sandbox.

### Retired or narrowed after the 5.6 run

- 4 lessons archived because Sonnet 4.6 and 5.6 both do the right thing without them.
- 2 lessons archived as inaccurate (a deprecated Vercel CLI flag, and a claim that `launchd` leaves `HOME` unset).
- 11 lessons limited to `claude-opus-4`, which also covers Sonnet and Haiku 4.x. Models newer than that no longer receive them. They stay on 4.x as a precaution: most of their 4.6 trials were split, so a need there is not established.
- Commands or config corrected in the GitHub rate limit, `bd dolt` and Biome ignore lessons.

### Added

- **`modelScope` field** — regex array matched against the running model ID, so a lesson that a newer model no longer needs can stay pinned to the older generations (`["claude-sonnet-4"]`). Empty, or an undetectable model, fires everywhere. Claude tier names expand downward. Hooks read the model from the hook input, the transcript tail, or a full-ID `settings.json` default; `LESSONS_LEARNED_MODEL` overrides it.
- **`reminder` lesson type** — PostToolUse hook fires after a tool result returns, before the agent continues. Use for "you just did X, now do Y" mandatory next-step patterns. Matched via `toolNames` + `outputPatterns` (regex against tool output).
- **`outputPatterns` field** — regex array matched against `tool_response` stdout; compiled to `outputRegexSources` in manifest.
- **`cli` artifact type for `requires`** — lessons can now require a named CLI tool (`{"type":"cli","name":"no-mistakes"}`) to be installed before they fire.
- Eval scenarios TC-D2, TC-D11–D14, TC-G8–G12, TC-H62–H81 covering remaining directive, guard, and hint coverage gaps.

### Changed

- **`modelPatterns` is now `contentPatterns`.** It always matched command, content and path text, not the model. A DB migration renames the column.

### Removed

- 13 hint/guard lessons retired as `CONTROL_CORRECT` after Sonnet re-evaluation (H62–H81 batch). Each scored correctly in the control arm without lesson injection. Recorded in `data/obsoleted-lessons.json`.

---

## [0.5.0] - 2026-08-31

### Added

- **`lessons backup` / `lessons restore --db`** — out-of-tree snapshot/restore for `lessons.db` using SQLite `VACUUM INTO`. A daily launchd LaunchAgent runs backup automatically on macOS.
- **Full-file dump guard** — blocks bare `cat`/`head`/`tail` calls that dump entire files into context (saves 6–8K tokens per incident).
- 11 new lessons from production incidents: 8 from a cc-recall quota incident (delegation anti-patterns, ghost sessions, session persistence flags), 2 PR-driving process guards, 1 paginated-read count guard.
- `fast-path exit` in PreToolUse hook — short-circuits when all hint matches for the current tool call are already in the dedup set.

### Changed

- **Heuristic scanner redesigned** — uses agent reasoning output as the problem source instead of raw tool call context. Produces more precise, actionable candidates.
- Session-start injection bounded: `sessionStartBudgetBytes` and `maxSessionStartLessons` caps now propagate to the compiled manifest.
- P10 search-before-planning directive scoped to implementation work only (was firing on every task including questions and explorations).

### Fixed

- **PostToolUse reinject runaway** — the directive-refresh hook was firing every 20 tool calls via a fallback path because `context_window.used_percentage` is never populated by the runtime. In a 1,193-tool session this produced 1.2 MB of duplicate injection. Hook removed; PostToolUse re-injection restored separately with a working context% source and per-session fire cap. See `docs/postmortems/2026-08-30-posttooluse-reinject-runaway.md`.
- Session-start hooks given missing timeouts (prevented hang on slow startup).
- `sessionStartBudgetBytes` / `maxSessionStartLessons` not propagating from config to manifest.
- Eval judge/probe/generation scripts migrated off meridian proxy to isolated `claude -p`.
- `ANTHROPIC_BASE_URL` no longer leaks from ambient env into deep-scan child process.
- 2 Bash tool-name-only lessons eliminated (were matching every Bash call, causing over-injection).

### Removed

- 3 narrow directive/protocol lessons disabled (context bloat reduction).

---

## [0.4.0] - 2026-06-26

### Added

- **Docusaurus 3.10.1 documentation site** (`website/`) — user guide, developer guide, architecture reference, PRDs, post-mortems, interactive `how-it-works.html` with D3 visualization.
- **GitHub Pages CI** (`docs.yml`) — deploys the site on every GitHub Release publication.
- **`claude-plugin` directive** — fires when agent uses the `claude plugin` CLI (install, update, list, etc.).
- `modelPatterns` AND-gate — fire a lesson only when the command/path matches a model-specific regex; use alongside `provider:X`/`model:X` tags for model-specific lessons. Doctor check added for missing AND-gates.

### Changed

- `AGENTS.md` promoted as canonical source of truth; `CLAUDE.md` imports via `@AGENTS.md`.
- Docs migrated from MkDocs to Docusaurus; old MkDocs config and requirements removed.
- Eval agent model pinned to `claude-sonnet-4-6` to prevent silent Opus fallback skewing results.

### Removed

- **30+ lessons archived** as `CONTROL_CORRECT` after a full Sonnet re-baseline (June 2026). Current models handle these mistakes without guidance. All archived lessons recorded in `data/obsoleted-lessons.json` for regression testing against other models (Codex, Gemini). Reversible via `lessons restore`.
- Anti-compact hook removed from this repo — deprecated in favor of the standalone `anti-compact` plugin.

---

## [0.3.0] - 2026-05-21

### Added

- **Eval framework** — promptfoo-based evaluation suite with a custom `claude-agent` provider, LLM judge, trajectory assertions, and 85 scenarios covering hints, guards, protocols, and directives. Results cached per-scenario; reproducible across runs.
- **Tier 4 LLM deep scan** (`scan --deep`) — uses Claude Haiku to extract typed lesson candidates from session transcripts. Fires automatically at session start when `ANTHROPIC_API_KEY` is set. Throttled; transcripts truncated to control cost.
- **`requires` field** — exclude a lesson from the compiled manifest unless the named artifact is installed. Supports plugin, MCP server, skill, and CLI tool types; supports OR-arrays (e.g. a tool that ships as both a plugin and an MCP server).
- **`duplicatedBy` field** — suppress a workaround lesson when the real fix is installed. Inverse of `requires`.
- **Serena MCP tool support** — PreToolUse injection hook fires on `mcp__serena__*` tool names.
- **PostToolUse directive re-injection** (PRD-005) — re-injects directives at 30%, 52%, and 70% context-window thresholds to counter context-pressure drift.
- **Subagent injection** (`subagent-start-lesson-protocol.mjs`) — injects directives into spawned subagents at their session start.
- **Compact session detection** — `session_type: compact` triggers protocol-only injection (reduces bloat during context compaction).
- `lessons preflight` — pre-PR gate: doctor checks + manifest freshness validation.
- `doctor` expanded to 10 meta-checks including staleness detection, temporal-language flags, and store-level coverage gaps.
- Intake validation added to `lessons add` (Jaccard similarity dedup, placeholder detection, gerund-trigger guard).

### Fixed

- Eval arms isolated with `CLAUDE_CONFIG_DIR` fake HOME to prevent hook cross-contamination between arms.
- 4 Edit/Write guard lessons demoted to hints (were hard-blocking all file edits indiscriminately).
- Edit/Write tool lessons content-gated to stop over-blocking and injection noise.
- PreToolUse hook now blocks via `permissionDecision: deny` instead of stdout+exit2 (correct hook protocol).
- Bare-word `commandPatterns` anchored at DB write layer to prevent substring false-positives.
- `snoowrap` guard rescoped; legacy bare-word patterns re-anchored.

---

## [0.2.0] - 2026-04-26

### Added

- **PreCompact handoff hook** — injects a structured context summary before Claude's context compaction fires, preserving reasoning continuity. Includes `HANDOFF_ONLY` mode and `/lessons:handoff` command.
- **Tier 3 structural scanner** — lexical pattern detection over semantic windows replaces the ANN/sqlite-vec approach. Results stored as pending windows, reviewed and promoted via `lessons windows`.
- **Session-start clustering** — `directive` and `protocol` lessons grouped by their primary tag before injection; section headers with purpose-specific framing (`## Non-Negotiable Directives` with `<IMPORTANT>` wrapper, `## Active Protocols` with coordination framing). Sorted by priority descending.
- **Citation fallback** — when a lesson's full body exceeds the remaining byte budget, injects a compact `summary / problem (first line) / solution (first line)` form instead of silently dropping the lesson.
- `/lessons:windows` — list and archive pending Tier 3 structural windows.
- `/lessons:review` groups candidates by primary tag with visual hierarchy and pagination.
- `CLAUDE_PLUGIN_ROOT` environment variable — enables portable command path resolution without hardcoded absolute paths.
- 4 new directives, generalized `community-solutions` lesson.
- Dolt exclusive lock hint; hook zombie process lesson from structural scan.

### Fixed

- Hook output label noise suppressed; `NODE_NO_WARNINGS` added to hook env.
- Semantic offset tracked independently from regular scan offset (fixes cross-contamination in incremental scans).
- Pre-commit hook uses `node_modules/.bin` path to avoid nvm PATH issue.
- TypeScript and ESLint errors from the April sprint resolved.
- `suppressOutput` removed from lesson injection — makes injection visible in Claude Code UI.
- Plugin command paths replaced hardcoded paths with `CLAUDE_PLUGIN_ROOT`.
- `plugin.json` manifest updated to register all new commands.

---

## [0.1.0] - 2026-04-06

Initial public release.

### Added

- **Lesson store** — SQLite-backed (`data/lessons.db`) as the authoritative source, compiled to `data/lesson-manifest.json` at build time. Never edited directly.
- **`#lesson` tag protocol** — emit structured `tool/trigger/problem/solution/tags` blocks in any response; scanner extracts them automatically.
- **Four lesson types**: `hint` (PreToolUse context injection), `guard` (PreToolUse block + warn), `protocol` (session-start, once), `directive` (session-start, always-on).
- **PreToolUse matching engine** — `toolNames` check first; then `commandPatterns`, `pathPatterns`; then scope filter. A lesson with patterns but no `toolNames` never fires.
- **`commandMatchTarget: "executable"`** — strips quoted strings before pattern matching so guards don't trigger on `--patch '{...}'` JSON arguments.
- **`scope` field** — restrict a lesson to one project via `cwd`-derived project ID.
- **`priority` and `confidence` fields** — control injection order and review thresholds.
- **Four scanning tiers**: Tier 1 (structured `#lesson` tags), Tier 2 (heuristic error→correction sliding window), Tier 3 (structural pattern matching), Tier 4 (LLM-assisted, requires API key).
- **`type` taxonomy** as the authoritative injection signal (replaces legacy boolean flags).
- Environment variable overrides for all configuration fields.
- `/lessons:doctor` — QA audit with 12 anti-pattern checks (dead triggers, weak problem/solution pairs, overbroad guards, invalid `requires`/`duplicatedBy`, coverage gaps).
- `/lessons:scope` — assign or inspect the project scope of a lesson.
- `/lessons:cancel` — cancel a `#lesson` tag emitted earlier in the session; `#lesson:cancel` scanner support.
- `/lessons:help` — numbered recipe shortcuts for common workflows.
- `/lessons:review` — candidate review pipeline with scope detection and automatic doctor run on completion.
- `/lessons:onboard` — interactive onboarding with modes, early exit, and resume.
- `toolNames: ["Bash"]` enforcement on all lessons with `commandPatterns` (25 lessons fixed at launch audit).

### Changed

- Schema field names: `mistake` → `problem`, `remediation` → `solution` throughout.
- 8 behavioral hint lessons reclassified as directives for always-on session-start injection.

---

[Unreleased]: https://github.com/joeblackwaslike/lessons-learned/compare/v0.5.0...HEAD
[0.5.0]: https://github.com/joeblackwaslike/lessons-learned/compare/v0.4.0...v0.5.0
[0.4.0]: https://github.com/joeblackwaslike/lessons-learned/compare/v0.3.0...v0.4.0
[0.3.0]: https://github.com/joeblackwaslike/lessons-learned/compare/v0.2.0...v0.3.0
[0.2.0]: https://github.com/joeblackwaslike/lessons-learned/compare/v0.1.0...v0.2.0
[0.1.0]: https://github.com/joeblackwaslike/lessons-learned/releases/tag/v0.1.0
