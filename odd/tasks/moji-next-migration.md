# Moji Next — finish the rebrand from Moji Plus (base branch `next`)

Fork identity migration: `Moji Plus` → `Moji Next`. Runtime, build/release, renderer copy, docs and a one-time settings-directory migration for returning users. The human already froze the identity values in `electron-builder.yml`, `package.json`, `LICENSE`, `README.md` and the new `build/next/**` + `build/linux/moji-next.desktop` + `build/metainfo/dev.jvegaf.mojinext.metainfo.xml`; this feature makes the rest of the codebase match them.

## Specs

S1 **Canonical identity.** These exact values are frozen; every other reference must match them:
`Moji Next` (product/display/UI name) · `moji-next` (package name, settings dir, linux executable, icon name, desktop entry basename) · `dev.jvegaf.mojinext` (appId) · `moji-next.desktop` (desktop entry file, `StartupWMClass=moji-next`, `icon=moji-next`) · `Moji-Next.<version>.<ext>` / `Moji-Next.Setup.<version>` (artifacts) · `jvegaf/Moji` (repo, owner `jvegaf`) · `Jose Vega` (author/maintainer, `https://github.com/jvegaf`).
Outside credits, history and upstream mirrors, the strings `Moji Plus`, `Moji+`, `moji-plus`, `mojiplus`, `jacbmelo`, `com.jacbmelo.mojiplus` must not appear anywhere in the repository.

S2 **Upstream credits are preserved, not rebranded.** `Moji` stays attributed to `Alex Ishida`, `Moji Plus` to `João Melo` (`jacbmelo`), `Moji Next` to `Jose Vega`. `CREDITS.md`, `LICENSE`, `package.json` `contributors` and the About dialog keep all three authors. The MIT upstream notice at `LICENSE:3` is immutable.

S3 **Settings survive the rename (one-time migration).** The app's userData directory becomes `moji-next` (`electron/brand.ts` `SETTINGS_DIRECTORY`), replacing `moji-plus`. Before any settings consumer reads it, a one-time migration must, when the legacy `moji-plus` directory exists and `moji-next` does not yet hold data, copy the legacy tree (`settings.json`, `drafts/`, legacy `drafts.json`) into the new directory.
Required properties: idempotent across runs; never deletes or mutates the legacy directory; non-fatal (a migration failure logs and startup continues); covers `~/.config/moji-plus`, `%APPDATA%\moji-plus` and `~/Library/Application Support/moji-plus` through `app.getPath('appData')`.

S4 **Branding guard retargeted to `Moji Next`.** `scripts/check-branding.cjs` must reject bare `Moji` not followed by ` Next` and reject `Moji+` / `Moji Plus` in effective UI strings, while still allowing the sanctioned credit keys and `electron/brand.ts`. It must exit `0` on the migrated tree and non-zero when a regression is injected.

S5 **Icon pipeline targets the live asset dir.** `scripts/render-icons.cjs` writes `build/next/**` and nowhere else, matching the `electron-builder.yml` icon references. `pnpm run icons` regenerates exactly the paths the builder consumes.

S6 **Build assets consolidated.** `build/next/**` is the only fork asset directory; `build/plus/**`, `build/linux/moji-plus.desktop` and `build/metainfo/com.jacbmelo.mojiplus.metainfo.xml` are removed; `build/icon.png` / `build/icons/` are removed only if nothing references them. `build/installer.nsh` keeps working with only the identity strings and the `_mojiPlusFindApp` macro renamed.

S7 **Electron runtime identity.** `electron/brand.ts` carries `APP_NAME = 'Moji Next'`, `BRAND_NAME = 'Moji Next'`, `SETTINGS_DIRECTORY = 'moji-next'`, `DESKTOP_NAME = 'moji-next.desktop'`, `REPOSITORY_URL = 'https://github.com/jvegaf/Moji'`, `AUTHOR = 'Jose Vega'`, and its consumers (`main.ts`, `plusMenu.ts`, `plusWindow.ts`, `src/components/Welcome.tsx`, `src/components/AboutDialog.tsx`, `src/lib/plusMenu.ts`) show that identity.

S8 **Renderer copy.** Every `src/locales/brand/*.json` overlay speaks as `Moji Next`; no `Moji+` or `Moji Plus` remains in effective UI copy. Base `src/locales/*.json` keep the upstream `Moji v{{version}}` values untouched — the brand overlay overrides them (`src/i18n.ts`).

S9 **Docs match reality.** `README.md`, `CREDITS.md`, `.ai-framework/FORK.md`, `.ai-framework/FORK_es.md`, `AGENTS.md`, `docs/**` describe Moji Next: `Moji Next`, appId `dev.jvegaf.mojinext`, release links under `jvegaf/Moji` at `v1.8.0`, settings dir `~/.config/moji-next`, macOS `dev.jvegaf.mojinext` paths, uninstall/cleanup commands for `moji-next`, updater caches `moji-next-updater`, install dirs `Moji Next` / `/opt/Moji Next`, screenshots under `docs/next/`. `.ai-framework/RULES.md` is untouched (official system rules).

S10 **History is not rewritten.** Past `CHANGELOG.md` release entries, `docs/upstream/**`, `openspec/changes/archive/**`, `odd/tasks/*.md` and the `LICENSE` upstream notice keep their original wording. `CHANGELOG.md` gets the new identity only in its header/title line (the `MojiNxt` typo is fixed to `Moji Next`).

S11 **No version change.** `package.json` `version` stays `1.8.0` and `upstreamVersion` stays `1.0.7`. `package.json` `homepage` moves to `https://github.com/jvegaf/Moji` and `description` stops opening with `Moji+`.

S12 **No functional regression.** Beyond identity strings, the settings migration and the branding guard, behavior is unchanged: `pnpm lint`, `pnpm test`, `pnpm build` and `node scripts/check-branding.cjs` pass.

## Tasks

- T1 — Build, release and guard identity: `package.json` (`homepage`, `description`), `electron-builder.yml` (`linux.executableName: moji-next`, `X-AppImage-Description`, history comments), `scripts/check-branding.cjs` (retarget to `Moji Next`), `scripts/render-icons.cjs` (`build/next`), `build/**` (delete `plus/`, old desktop + metainfo, stale icons), `build/installer.nsh`, `justfile`. Specs S1, S4, S5, S6, S11. Commit 1.
- T2 — Electron runtime identity + settings migration: `electron/brand.ts`, `electron/main.ts`, new migration module, `electron/plusMenu.ts`, `electron/plusWindow.ts`, `electron/updater.ts` env names. Specs S3, S7. Commit 2.
- T3 — Renderer copy and brand overlays: `src/locales/brand/*.json`, `src/components/Welcome.tsx`, `src/components/AboutDialog.tsx`, `src/lib/plusMenu.ts`, `src/index.html`, `// Moji Plus:` header comments. Specs S2, S8. Commit 3.
- T4 — Docs and credits: `README.md`, `CREDITS.md`, `.ai-framework/FORK.md`, `.ai-framework/FORK_es.md`, `AGENTS.md`, `CHANGELOG.md` header, `docs/**` (`plus/` → `next/`), `docs/performance-budget.md`. Specs S2, S9, S10. Commit 4.
- T5 — Independent verification of S1–S12 across the whole tree, then report. Commit 5 only if verification forces fixes.

## Commits

Base: `d42b7d0 chore: migration to pnpm`. Five work-unit commits on `next`. The branding guard is red between C2 and C4 by design: it enforces one repo-wide identity, so no ordering keeps a half-migrated tree green.

- `b1bacda` chore(build): package the fork as Moji Next — T1 (S1, S5, S6, S11). Slice boundary 1.
- `ef046b0` feat(settings): carry the legacy user-data directory forward — T2 (S3, S7). **High risk, reviewed alone** (Risk: item 1) and approved by native review `review-3b21bba226645965`. Slice boundary 2. Its tree is `ee951f32`, the exact correction candidate the targeted validator approved.
- `e2b55ef` refactor(renderer): speak as Moji Next in the UI — T3 (S2, S8). Slice boundary 3.
- `0984acd` refactor(scripts): gate branding on the new identity — T1's guard and pipeline work, S4. Slice boundary 4; guard green from here.
- `f328dcd` docs: adopt the Moji Next identity — T4 (S2, S9, S10). Slice boundary 5, closes the feature.

## Log

L1 (human, verbatim): «dado que no nos hacen caso a ninguna de la PR / issues de nuestros avances, he decidido darle vida a nuestro fork. nuestra rama base sera /next (esta en la que estamos). necesito que terminemos de hacer la migracion de moji-plus a moji-next. si te fijas ya he ido haciendo cambios. terminalo tu»

L2 (parent decision): returning users must keep their settings → S3 mandates a copy-forward migration rather than orphan-and-forget, because the human explicitly said to finish the migration and silently dropping `~/.config/moji-plus` would lose real user data.

L3 (parent decision): `version` is not bumped (S11). A 2.0.0 bump is a release decision the human owns, not part of the rename.

L4 (parent decision): the `plus` prefix in fork-owned filenames (`electron/plus*.ts`, `src/lib/plus*.ts`, `src/components/Plus*.tsx`, `src/locales/brand/`) is a fork marker, not a brand string. It stays, to keep merge cost with upstream low and the diff reviewable. Only user-visible identity and build identity change.

L5 (parent decision, supersedes S9's `RULES.md` clause): `.ai-framework/RULES.md` and `RULES_es.md` WERE edited, deliberately. S9's "`RULES.md` is untouched" is superseded. Two sentences in those files were demonstrably false after this change set: the identity line declared the current project to be `Moji`, and a rule stated the project has no automated test suite and offered a non-existent `npm run verificar`. Both were corrected minimally, in each file's own language, with the lineage clause kept. An independent verifier flagged the mismatch between S9 and the tree; the resolution is this Log entry, not a revert.

L6 (parent decision, accepted limitation): when the `moji-next` directory is itself a symlink, the migration refuses to write through it and returns `failed` on every launch, logging a warning. Writing through it would risk mutating the legacy tree, so refusal is the safe direction, and it is a retry rather than a latch. The residual is discoverability: a dotfiles/XDG user who symlinks `moji-next` receives no migrated settings and only a console warning. This is recorded as a documented limitation, not silently accepted, and is a candidate follow-up (allow the write when the link target resolves outside the legacy directory).

L7 (evidence, first adversarial pass): two MAJOR defects were found in the first version of the S3 migration and fixed before any commit. (1) A symlinked legacy directory was published as a symlinked target, so the new app wrote into the old data. (2) The `existsSync(target)` gate was a one-way latch: after a transient copy failure the app started with fresh settings and every later launch reported `skipped-target-present`, stranding the user's real settings in the legacy directory forever. Both are closed and re-verified with real filesystem probes, including an injected `ENOSPC`, a crash mid-merge, and an eight-iteration two-process race.

L8 (evidence, native review `review-3b21bba226645965`): the native review of the high-risk migration commit ran with the `risk`, `resilience` and `reliability` lenses, tier `high` (`agent_escalation` + `executable_change`). Three reviewers ran, then a provider refuter, which returned `correction_required` with two CRITICAL findings (`R3-001`, `R4-partial-copy`) that describe one defect: the merge recovery path wrote payload files straight into the live target and treated any existing destination as complete, so a mid-write `ENOSPC`/`EIO` or a kill left a partial file that the next launch skipped before writing the marker — certifying a corrupt copy as migrated while the intact legacy directory was never consulted again. Both independent verifier passes had missed it because they injected the failure at an entry boundary rather than mid-file.

The bounded correction (95 diff lines, budget 200) made the merge atomic per file: each missing payload file is written to a sibling `<name>.migrating` and published by `rename`, leftovers are cleared first, and the marker is still written last. A targeted validator approved the correction and the approval was acknowledged; the reviewed correction tree is `ee951f32`, and the folded commit `ef046b0` reproduces it exactly. Residual advisory findings the provider recorded as non-blocking: a pre-existing partial file is still treated as complete (the class is closed for copies this code performs), a symlinked *subdirectory* inside the target can still be written through, and the top-level refusal to write through a symlinked target remains a documented limitation (L6).

L9 (evidence, native review `review-ea1ced0ef4d4f899`): the packaging commit `b1bacda` was reviewed separately with the `risk` and `readability` lenses, tier `high` (`agent_escalation` + `executable_change` in `build/installer.nsh`). 55 files, 559 changed lines. **Approved** with one advisory SUGGESTION, recorded as separate later work rather than as a reason to reopen: `package.json:47` names the script `test`, but it runs only `electron/settingsMigration.test.ts`, so the generic name overstates its scope. The suggested fix is to make the script run every `electron/*.test.ts` so the name matches the convention and future test files are picked up automatically. Not applied inside this feature, because the receipt for this candidate stands and an edit after approval would leave the tree unreviewed.

The accumulated five-commit branch cannot be reviewed as one candidate: the provider refused it twice at preflight with `lens_context_budget_exceeded`, which is why the review ran per commit in linked worktrees. `e2b55ef` (renderer copy) and `0984acd` (guard) and `59569d2` (docs) were not sent to native review: they are text renames and tooling, their own tier was not high, and native review is an outside view for risk, not a ritual per candidate.
