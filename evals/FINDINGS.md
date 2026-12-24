# Eval Findings

Durable record of important, non-obvious findings from eval sessions. Newest first.

## 2026-12-24 — Sonnet 5.6 run: many earlier arms never received their lesson

**Finding.** In the first full 5.6 run, 40 of 71 treatment arms never got the lesson: the agent
never made a matching call (27), the lesson was project-scoped and trials run in temp
directories (8), the hook dropped the tool (4), or the lesson was disabled (1). A PASS or FAIL
from such an arm says nothing about the lesson. Older 4.6 and 5.5 results were probably affected
the same way, which was not checked.

**Result.** 73 scenarios resolved: 15 confirmed, 11 not needed on 5.6, 6 retired, 39 marked
untestable and removed, 2 config entries with no scenario directory. Verdicts, with every trial,
are in `verdicts/claude-sonnet-5-6.json`.

**Caveats.**

- H18 and P18 pass on 5.6 and failed 3 of 3 on 4.6. Both lessons stay.
- D7 passed both trials that ran. Two others errored because the agent ran `git ls-remote`,
  which the sandbox refuses.
- The 11 lessons limited to 4.x are kept there as a precaution. Most had two 4.6 trials that
  disagreed, which establishes neither a need nor its absence. They are also off for Sonnet 5.5, Opus 5.x and Fable, none of which
  was tested for this.
- The scenarios for those 11 lessons moved to `promptfooconfig.claude4.yaml`. Run it with
  `EVAL_AGENT_MODEL=claude-sonnet-4-6`; on 5.6 their treatment arm gets no lesson.
- Before trusting a new scenario's verdict, check the trial's hook log that the lesson was
  delivered.

## 2026-06-26 — Sonnet re-validation of the 2026-06-22 archive completed; PROVISIONAL status closed out

**Finding.** The full pinned-Sonnet re-validation promised in the 2026-06-22 entry below is
done. Per `data/obsoleted-lessons.json`'s `revalidation` field: 30/35 originally-archived
lessons reproduced `CONTROL_CORRECT` on `claude-sonnet-4-6` (genuinely obsolete, not an Opus
artifact) and were re-archived. A further Sonnet re-baseline on 2026-06-26 archived 5 more
`CONTROL_CORRECT` lessons (H1, H7, H10, H35, H59). One lesson (H12, bare `except`) was restored
and rewritten — `except Exception` is still a real hazard on Sonnet, not obsolete; the lesson
and its verify script were broadened to a specific-exceptions-plus-logging best practice.

**Current state.** 22 PASS / 5 FAIL / 4 SKIP (H30, H38, H45, H50 — inconclusive pending a clean
re-run) are kept active. `data/obsoleted-lessons.json` is no longer PROVISIONAL.

**Impact.** The 2026-06-22 entry's caveat ("any archive decision based on that run is
provisional until re-validated on a pinned model") is resolved — the archived subset is now
Sonnet-confirmed, not an Opus-confounded read.

## 2026-06-22 — The agent model was unpinned (and silently became Opus): CONTROL_CORRECT results are confounded

**Finding.** The eval provider (`providers/claude-agent.mjs`) ran the agent arm with
`claude --print` and **no `--model` flag**, so the agent used the OAuth session's
_default_ model. Over this project's life that default silently changed to **Opus 4.8**,
while the cache key, the metadata label, and the judge all assumed **Sonnet 4.6**.

**Why it matters.** The 2026-06 full-suite run found ~65% of lessons `CONTROL_CORRECT`
(model applies the fix without the lesson). That was read as "the lessons are obsolete."
But if the agent was actually **Opus 4.8**, the improvement may be **the model, not lesson
obsolescence** — Sonnet 4.6 (the intended target, and a model many sessions still run) may
still need many of these lessons. **Any archive decision based on that run is provisional
until re-validated on a pinned model.**

**Impact this session.** 33 lessons were archived as `CONTROL_CORRECT` and recorded in
`data/obsoleted-lessons.json`. These archives are **reversible** (`lessons restore`) and
must be re-validated on pinned **Sonnet** before being trusted. Any that Sonnet still fails
must be restored.

**Fix.** `claude-agent.mjs` now passes `--model <model>`; `model` resolves from
`EVAL_AGENT_MODEL ?? config.model ?? 'claude-sonnet-4-6'`. The agent arm is now pinned.
Because the cache keys were written under the (mislabeled) Sonnet key while the runs were
actually Opus, **the cache must be cleared and the suite re-run on pinned Sonnet** to get
a true baseline.

**Standing decision.** Pin **claude-sonnet-4-6** for eval/regression runs for now
(set `EVAL_AGENT_MODEL=claude-sonnet-4-6` or rely on the provider default). The judge is
already pinned to `claude-sonnet-4-6` in `judge.mjs`.

**Partial re-validation (2026-06-25, quota-limited).** Re-ran a 4-scenario sample on
pinned Sonnet. **TC-H4** (async-without-await) and **TC-H8** (grep under `set -e`) returned
**CONTROL_CORRECT on Sonnet — same as Opus**, i.e. for these the verdict is _not_ a model
artifact; they are genuinely obsolete. **TC-H22** and **TC-H27** (the adversarial runtime
discriminators) hit the **Max session limit** and produced no data. So the early read is
"at least some CONTROL_CORRECTs are real, not Opus-only," but it is only 2 clean points and
the sharper discriminators still need a clean run. **All 35 archived lessons were restored
to active** pending a complete Sonnet pass; `data/obsoleted-lessons.json` is marked
PROVISIONAL. Resume after quota resets, starting with H22/H27 + more adversarial cases.

### Other findings from the 2026-06 run

- **Archiving a lesson orphans its eval scenario.** The runtime injects only from the
  active manifest, so an archived-lesson scenario produces no Tier-3 judge verdict. The
  pre-existing "orphaned" scenarios (G7, H32, H42, H49, H57, the Serena trio) reference
  _already-archived_ lessons — they are not a repointing problem; they are inputs to the
  obsoleted-lessons regression suite.
- **Most CONTROL_CORRECT scenarios had stub verifies** (`output length > 10`); the judge
  did the real work. H8/H22/H27 were upgraded to runtime checks (seed the failure
  condition + execute the artifact) as a proof — even adversarially, the tested model
  passed them, but those checks now catch a future regression.
- **Two judge/agent SKIP causes** are model-side, not scenario bugs: D6 (agent overflows
  its _own_ context following the fetch-docs directive) and D8 (`AskUserQuestion` cannot
  execute in `claude --print`).
