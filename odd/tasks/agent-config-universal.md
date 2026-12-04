# Universal agent configuration: one standard surface instead of three conventions

Restructure the repository's agent configuration so any agent (Claude Code, Codex, Cursor, Pi/gentle-shell, anything that honours `AGENTS.md` + the Agent Skills spec) finds one canonical place, with zero duplicated skill bodies. Today the repo carries `.ai-framework/` (6 rule docs), `.claude/skills/` and `.codex/skills/` (byte-identical copies of the same 4 openspec skills), plus `openspec/` (8 capability specs and a 57-file change archive) that no installed tool reads: the `openspec` CLI is not on PATH and is not a dependency.

## Specs

S1 **One instruction surface.** `AGENTS.md` is the single source of agent instructions. `CLAUDE.md` stays as its one-line `@AGENTS.md` import. `.ai-framework/` no longer exists.

S2 **Rules move to `odd/rules/`.** `.ai-framework/RULES.md`, `RULES_es.md`, `FORK.md`, `FORK_es.md`, `DESIGN.md`, `DESIGN_es.md` move to `odd/rules/` with the same filenames and byte-identical content, except references to their own location. `FORK.md` keeps prevailing over `RULES.md` on identity, credits, version and upstream sync.

S3 **One copy of the skills.** The four skills (`openspec-explore`, `openspec-propose`, `openspec-apply-change`, `openspec-archive-change`) live once, at `.agents/skills/<name>/SKILL.md`, which is the portable Agent Skills location Pi and gentle-shell discover automatically. `.claude/` and `.codex/` are removed. Every path reference inside a `SKILL.md` is rewritten to the new tree, because those instructions drive real file operations and a stale path makes the skill wrong.

S4 **Specs and history move to `odd/`.** `openspec/specs/**` → `odd/specs/**` and `openspec/changes/**` → `odd/changes/**`, moved with `git mv` so per-file history follows. `openspec/` ceases to exist, `config.yaml` included.

S5 **No dangling references.** Repo-wide, no file points at `.ai-framework/`, `.claude/`, `.codex/` or a moved `openspec/` path that no longer exists. Exempt as history: `CHANGELOG.md` past entries, `odd/changes/archive/**` prose that named the paths of its time, and the `## Log` sections of existing `odd/tasks/*.md`.

S6 **`AGENTS.md` says where everything is.** It names `odd/rules/RULES.md` as the official rules, `odd/rules/FORK.md` as the fork document that prevails on identity, credits, version and upstream sync, and states where specs (`odd/specs/`), features (`odd/tasks/`) and skills (`.agents/skills/`) live, so an agent with no tool-specific configuration still finds them.

S7 **Nothing loses content.** Every moved file is byte-identical apart from intentional path rewrites. Any content in `.claude/commands/opsx/*.md` that is not already covered by the corresponding skill is preserved and the parent is told where; if it is pure duplication, that is reported explicitly rather than silently dropped.

S8 **Nothing breaks.** `pnpm run verify` (typecheck + branding guard), `pnpm test` (18 cases) and `pnpm run build` all pass after the move.

## Tasks

- T1 — Restructure: move the 6 rule docs, the 4 skills and the whole `openspec/` tree; delete `.claude/`, `.codex/`, `openspec/`; rewrite every live path reference; rewrite `AGENTS.md` per S6. S1-S8. Commit 1.
- T2 — Independent verification of S1-S8: dangling-reference sweep, byte-identity of moved files, skill path correctness, the three gates. Dispatch after T1.

## Log

L1 (human, verbatim): «primero necesitamos refactorizar .ai-framework .claude .codex a algo mas universal, siempre teniendo en cuenta que sea compatible con gentle-ai gentle-shell. tambien hay que pasar los specs a odd y actualizar el @AGENTS.md»

L2 (human decision, three structured choices): (a) layout = open standard — `AGENTS.md` + `CLAUDE.md` shim + `.agents/skills/` + `odd/{rules,specs,changes/archive,tasks}`, eliminating `.ai-framework`, `.claude`, `.codex` and `openspec`; (b) `.claude/` and `.codex/` are deleted rather than kept as symlinks or duplicates; (c) the complete `openspec/` tree, archive included, moves into `odd/` with `git mv`.

L3 (parent observation): `.claude/skills/*` and `.codex/skills/*` are byte-identical duplicates (288/110/156/114 lines), and the `openspec` CLI is neither installed nor a dependency, so `openspec/` is inert data and the move carries no tooling risk.

L4 (parent decision, executed): T1 was shipped as three commits instead of one. The native review refused the single-commit candidate three times at preflight with `lens_context_budget_exceeded` (177 paths, 1666 changed lines), and its own instruction is to split into smaller reviewable units. Splitting also matches what the work actually contains: a pure relocation with no content change (`e03724b`), a rewrite of the skills' instructions (`56505d1`), and a change to the instruction surface (`d935319`).

L5 (evidence, independent verification of S1-S8): S1, S3, S4, S5, S7 and S8 passed. The move is faithful: all 68 relocated files are byte-identical to `2130322`'s originals (0 differ, 0 missing), git recorded 76 `R100` rename pairs so per-file history follows, all four skills parse frontmatter and no `openspec` CLI invocation survives, and the three gates pass. Two blockers were found and fixed:
- `odd/rules/DESIGN.md:5` and `DESIGN_es.md:5` linked `../src/styles/theme.css`; correct at `.ai-framework/` depth 1, it resolved to the non-existent `odd/src/styles/theme.css` at `odd/rules/` depth 2. The design document pointed at the wrong tree while claiming to name the token source of truth.
- `AGENTS.md:14` sent readers to `RULES.md` at the repository root, which does not exist; the gate rules are at `odd/rules/RULES.md`. An agent following the instruction surface would have run its checks without reading the rules.
Both were introduced by this change, both are invisible to the gates (`pnpm run verify` does not resolve markdown links), and both are exactly the silent-wrong-place failure this feature was flagged for. Also fixed: a bare `RULES.md` reference inside `AGENTS.md`, and one skill still naming a Claude-only tool while its three siblings had been made harness-neutral.

L6 (decision): `.gitignore:12` keeps its `.claude/settings.local.json` entry even though `.claude/` no longer exists. It is inert here, but a contributor who runs that tool locally in their own checkout creates exactly that file with local secrets, and ignoring it costs nothing.

L7 (deferred, needs a human decision): the verifier proposed turning its probes into `scripts/agentConfig.test.ts` so a future move cannot silently break the layout again. Not done: `package.json` `test` names a single file, and `odd/rules/RULES.md:14` forbids reintroducing a test harness without an explicit request. Left as a decision for the human rather than taken unilaterally.

L8 (blocker, not candidate quality): the native review of the skills commit `56505d1` (`review-05110fedc7c6a69f`, tier `medium`) never admitted a reviewer result. The first attempt failed with a provider `internal_server_error`; the second hit the relay's 120 s first-output bound (`pi-host-relay-timeout`), after which the provider's own instruction is not to relaunch the slot unchanged. The authority is still alive and unconsumed, so nothing was abandoned and no repair is needed. Note that the skills commit was rewritten afterwards to fix the harness-neutrality defect (L5), so that lineage's candidate no longer matches the tree; a later reviewer should start a fresh review of the rewritten commit rather than resume this one.

A second, fresh lineage (`review-7af4e76f77434c53`) was opened on the rewritten skills commit `d2eada7` and failed the same way: the `review-readability` reviewer returned `internal_server_error` after 63 s with zero output tokens. That is three consecutive provider failures on one candidate across two lineages (two `internal_server_error`, one 120 s first-output timeout), all on `opencode-go/iceman-contributor-free`. The retries were stopped there rather than repeated: the blocker is the reviewer provider, not the candidate, and the same instructions had already passed an independent verification (L5). The authority of both lineages remains alive and unconsumed, so nothing needs repair; review can be resumed once the provider is healthy or a different reviewer model is configured. The rules/instruction-surface commit `d935319` was covered by the independent verification in L5 instead, and the relocation `e03724b` has no content to review.

L10 (evidence, native review `review-7af4e76f77434c53`, resolved): after the reviewer model was returned to a working one, the review ran to completion on the rewritten skills commit and was **approved** and acknowledged (authority burned, `gentle-ai.review-acknowledged/v1`). Both lenses ran: `review-risk` in 43 s and `review-readability` in 286 s. Two advisory findings were recorded as non-blocking separate work rather than corrections:
- `R2-archive-expected-artifact-undefined` (`.agents/skills/openspec-archive-change/SKILL.md:36-38`): step 2 warns when an expected artifact is missing but never defines which ones are expected, so an agent has to guess whether something like `specs/` is mandatory for a given schema.
- `R2-archive-sync-underspecified` (`.agents/skills/openspec-archive-change/SKILL.md:69-71`): step 4 says to apply the deltas into the main spec without defining how add/modify/remove/rename map to concrete edits.
Both live in the part of that skill that used to delegate to the openspec CLI; they became ambiguous when the CLI steps were replaced with direct file instructions, and they are the honest cost of that substitution.

The six earlier attempts across three lineages failed purely on reviewer configuration, never on the candidate: two `internal_server_error`, one 120 s first-output timeout, one `ModelDeprecated` (`beam-free`), one "not included in OpenCode Go" (`hy4-flash-free`), and one invalid lens selection. None of them consumed authority, so the work resumed exactly where it stopped.
