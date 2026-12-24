# Epic: confirm Lessons Learned on Sonnet 5.6

## Context

Most lesson evals were run on Sonnet 4.6, which is too old to attract installs. The goal is a release whose lessons have been tested on the newest Sonnet, **5.6** (your choice over 5.5).

State on 2026-12-23:

- The suite has 73 scenarios covering 71 of 105 active lessons. The other 34 have a written "cannot be tested" reason.
- 15 scenarios have Sonnet 5.5 results. All 73 run again on 5.6, so no release claim mixes models.
- The harness is still pinned to 4.6. The installed Claude Code CLI (2.1.331) reaches 5.6 but warns it does not recognize the model. Latest is 2.1.357.
- Verdicts live only in gitignored files under `evals/results/`, so there is no tracked proof.

**Done means:** all 73 scenarios have a recorded 5.6 verdict and an action taken on it, the results are committed, and a release PR is ready. The 34 untestable lessons stay as they are, and the release notes say so.

## Approach

Run the whole suite once, then triage only what did not pass. Rejected: fixing as we go (stalls the run, and the CLI or harness could change between scenarios), and running only the 58 not yet done on 5.5 (you chose 5.6).

## Steps (one beads epic, one child issue per step, one branch and one PR)

Branch: worktree `.worktrees/eval-sonnet-5-6`. First commit is this plan, saved as `docs/superpowers/specs/2026-12-23-eval-sonnet-5-6-design.md`.

### 1. Prepare the harness

- `node scripts/lessons.mjs backup` (the lesson DB is untracked). Run all DB-changing commands against the main checkout's DB, since a worktree has none.
- Update the Claude Code CLI to the latest version, then keep it fixed for the whole epic (the CLI version is part of the eval cache key).
- Change the agent model to `claude-sonnet-5-6` in `evals/promptfooconfig.yaml`, `evals/providers/claude-agent.mjs`, `evals/scripts/probe-scenario.mjs` and `evals/scripts/trace-arm.mjs`. The judge stays on Sonnet 4.6 so verdicts stay comparable.
- Settle three open isolation bugs before trusting any result: `ll-7mg` and `ll-jfh` (the per-trial sandbox in `evals/lib/trial-sandbox.mjs` likely fixed both; prove it, then close) and `ll-3ws` (a trial wrote `.codex/config.toml` outside its workspace; find the cause and fix it).
- Smoke test: `pnpm eval:smoke`, confirming the output reports 5.6.

### 2. Run all 73

- Five batches of about 15, one eval process at a time, `--filter-pattern` per batch, each with its own `--output results/cache/s56-batch-N.json`.
- Each batch runs in the background with a monitor that also catches failure. Finished arms are cached, so a quota or crash interruption resumes where it stopped.
- A SKIP caused by quota or API errors is rerun, not counted.
- Time: about 100 minutes of eval time, scaled from the November run (19 scenarios in 25 minutes).

### 3. Lessons the model no longer needs (CONTROL_CORRECT)

- Repeat for 3 trials. Act only if at least 2 agree.
- Run the same scenario on 4.6 (`EVAL_AGENT_MODEL=claude-sonnet-4-6`).
  - 4.6 also does not need it: retire with `/lessons:retire` (same rule as PR #15).
  - 4.6 does need it: set `modelScope` so it still fires on older models (`["claude-opus-4"]`, which also covers Sonnet and Haiku 4.x). If 5.5 needed it too, add `claude-opus-5-5`, which also covers Sonnet 5.5.

### 4. Lessons that failed (FAIL or non-quota SKIP)

- Repeat for 3 trials and take the majority, because single verdicts are known to flip.
- For a consistent failure, read both transcripts, then:
  - The scenario never triggered the failure it claims to test: fix the scenario.
  - The agent saw the lesson and did not follow it: rewrite the lesson (`lessons edit`, then `build`), and rerun it on 4.6 too.
- At most 2 fix attempts each. After that, record `evalSkipReason` with the receipt and remove the scenario from the suite (`/lessons:retire` path B). The check is never loosened just to get a pass.

Extrapolating November's rate (3 FAIL and 3 control-correct out of 19) gives roughly a dozen of each. I expect steps 3 and 4 to take longer than the main run.

### 5. Record and prepare the release

- Commit `evals/verdicts/claude-sonnet-5-6.json`: scenario, lesson, verdict, trial count, action, CLI version, date. Extract it with `jq` from the batch outputs (the judge outcome is in the `assert-judge` component's `reason`).
- Add a short entry to `evals/FINDINGS.md` and update the pinned-model notes in `AGENTS.md` and `evals/README.md`.
- State the claim exactly in `README.md` and `CHANGELOG.md`: tested on Sonnet 5.6, with counts, and the untestable lessons named as such. No claim about Opus, Haiku or Fable.
- `/self-review`, open the PR, drive it to merge. release-please then opens the release PR. **Merging that release PR is yours**, since it publishes the version.

## Calls I made (change any at approval)

- A lesson scoped away from 5.6 is also treated as unneeded on Opus 5.6 and Fable. That is untested.
- Bugs found outside the eval path get a beads issue, not a fix in this PR.

## Verification

- Every scenario in `evals/promptfooconfig.yaml` has a matching entry in the verdicts file, and none is unresolved (a one-line `jq`/`comm` check, output shown).
- Changed scenarios or lessons have a post-change run.
- `pnpm test`, `pnpm lint`, `pnpm typecheck`, `pnpm format:check`, and `node scripts/lessons.mjs doctor` pass.
- With `LESSONS_LEARNED_MODEL=claude-sonnet-5-6`, a newly scoped lesson is not injected; with `claude-sonnet-4-6` it is.
