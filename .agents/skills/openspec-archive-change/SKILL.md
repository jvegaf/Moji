---
name: openspec-archive-change
description: Archive a completed change in the experimental workflow. Use when the user wants to finalize and archive a change after implementation is complete.
license: MIT
compatibility: No external tooling. Works on plain files under odd/; the openspec CLI is optional and not installed in this repository.
metadata:
  author: openspec
  version: "1.0"
  generatedBy: "1.3.1"
---

Archive a completed change in the experimental workflow.

**Input**: Optionally specify a change name. If omitted, check if it can be inferred from conversation context. If vague or ambiguous you MUST prompt for available changes.

**Steps**

1. **If no change name provided, prompt for selection**

   List the active changes (everything under `odd/changes/` except `archive/`):
   ```bash
   ls -d odd/changes/*/ | grep -v 'archive/$'
   ```
   Ask the user to select one. Include the `schema` from each change's `.openspec.yaml` if available.

   **IMPORTANT**: Do NOT guess or auto-select a change. Always let the user choose.

2. **Check artifact completion status**

   List the change's artifacts:
   ```bash
   ls odd/changes/<name>
   ```
   Read the result to understand:
   - the schema from `odd/changes/<name>/.openspec.yaml` (every archived change here uses
     `spec-driven`)
   - which artifacts are present

   **For the `spec-driven` schema the expected artifacts are:**
   - `proposal.md` — required; its `## Capabilities` section names the touched capabilities
   - `design.md` — required
   - `specs/` — required, holding one `specs/<capability>/spec.md` for every capability listed
     under `### New Capabilities` and `### Modified Capabilities` in `proposal.md`. A capability
     directory with no matching entry in the proposal is unexpected: report it, don't delete it.
   - `tasks.md` — required; it is the task list step 3 reads
   - `.openspec.yaml` — expected metadata carrying `schema` and `created`; not a work artifact

   Compare what is present against that list. **If `proposal.md` or `.openspec.yaml` is missing, or
   `.openspec.yaml` names a schema other than `spec-driven`, stop:** without the proposal the delta
   set cannot be derived, and for any other schema this list does not apply. Ask the user to
   confirm which artifacts that change is expected to have before archiving.

   **If any other expected artifact is missing** (`design.md`, `specs/` or a delta spec for a
   capability the proposal names, `tasks.md`):
   - Display a warning listing the missing artifacts
   - Ask the user to confirm they want to proceed
   - Proceed if the user confirms

3. **Check task completion status**

   Read the tasks file (typically `tasks.md`) to check for incomplete tasks.

   Count tasks marked with `- [ ]` (incomplete) vs `- [x]` (complete).

   **If incomplete tasks found:**
   - Display warning showing count of incomplete tasks
   - Ask the user to confirm they want to proceed
   - Proceed if the user confirms

   **If no tasks file exists:** Proceed without task-related warning.

4. **Assess delta spec sync state**

   Check for delta specs at `odd/changes/<name>/specs/`. If none exist, proceed without sync prompt.

   **If delta specs exist:**
   - Compare each delta spec with its corresponding main spec at `odd/specs/<capability>/spec.md`
   - Determine what changes would be applied
   - Show a combined summary before prompting

   **Delta format.** A delta spec groups requirements under repeated `## ADDED Requirements`,
   `## MODIFIED Requirements` and `## REMOVED Requirements` headings; the sections may repeat and
   appear in any order, so process them in file order. Each entry is one whole
   `### Requirement: <title>` block: the statement plus its `#### Scenario:` blocks (and, under
   `## REMOVED Requirements`, `**Reason**:` and `**Migration**:` lines). The main spec uses
   `# <capability> Specification`, `## Purpose`, `## Requirements`, then one
   `### Requirement: <title>` block per requirement in the same shape.

   **Matching.** A delta entry matches a main-spec requirement by its exact
   `### Requirement: <title>` heading text. A whole requirement block is the unit of change — never
   splice individual scenarios.

   **How each operation maps to the main spec:**
   - `## ADDED Requirements` — append the whole `### Requirement:` block at the end of
     `## Requirements`, keeping the delta's order. If that exact title already exists in the main
     spec, stop: an ADDED entry must not duplicate or overwrite an existing requirement.
   - `## MODIFIED Requirements` — replace the main spec's whole `### Requirement:` block, as it
     currently stands there, with the delta block: heading, statement and every scenario. Old
     scenarios the delta dropped are not kept. If the title is absent from the main spec, stop and
     report it; do not insert it as if it were ADDED.
   - `## REMOVED Requirements` — delete the main spec's whole `### Requirement:` block. The
     `**Reason**:` and `**Migration**:` lines are archive rationale for the delta file; they are
     never copied into the main spec. If the title is already absent, report it as already removed
     and make no edit.
   - Renames are not a delta operation: a retitled requirement arrives as a `REMOVED` of the old
     heading plus an `ADDED` of the new one. Never rename or rewrite a heading the delta does not
     name.
   - A `MODIFIED` entry is not a retitle: its `### Requirement:` heading text is identical to the
     one already in the main spec, and only the statement and scenarios under that heading change.

   **Main spec files.** If `odd/specs/<capability>/spec.md` does not exist and the delta only adds
   requirements, create it with that same shape (`# <capability> Specification`, `## Purpose`,
   `## Requirements`) and apply the deltas. Author its `## Purpose` from this change's delta and the
   other capability specs, in the register and level of detail they already use — today the single
   line `TBD - created by archiving change <change-name>. Update Purpose after archive.` — never
   copied from an archived change.
   If it does not exist and the delta modifies or removes requirements, stop and report the
   capability — there is nothing to modify.

   A block that already matches the main spec needs no edit; count it as already synced rather than
   rewriting it.

   **Prompt options:**
   - If changes needed: "Sync now (recommended)", "Archive without syncing"
   - If already synced: "Archive now", "Sync anyway", "Cancel"

   If the user chooses sync, apply the deltas yourself into `odd/specs/<capability>/spec.md` (the
   main spec is a plain file; there is no sync tool in this repository). Proceed to archive
   regardless of the choice.

5. **Perform the archive**

   Create the archive directory if it doesn't exist:
   ```bash
   mkdir -p odd/changes/archive
   ```

   Generate target name using current date: `YYYY-MM-DD-<change-name>`

   **Check if target already exists:**
   - If yes: Fail with error, suggest renaming existing archive or using different date
   - If no: Move the change directory to archive

   ```bash
   mv odd/changes/<name> odd/changes/archive/YYYY-MM-DD-<name>
   ```

6. **Display summary**

   Show archive completion summary including:
   - Change name
   - Schema that was used
   - Archive location
   - Spec sync status (synced / sync skipped / no delta specs)
   - Note about any warnings (incomplete artifacts/tasks)

**Output On Success**

```
## Archive Complete

**Change:** <change-name>
**Schema:** <schema-name>
**Archived to:** odd/changes/archive/YYYY-MM-DD-<name>/
**Specs:** ✓ Synced to main specs

All artifacts complete. All tasks complete.
```

**Output On Success (No Delta Specs)**

```
## Archive Complete

**Change:** <change-name>
**Schema:** <schema-name>
**Archived to:** odd/changes/archive/YYYY-MM-DD-<name>/
**Specs:** No delta specs

All artifacts complete. All tasks complete.
```

**Output On Success With Warnings**

```
## Archive Complete (with warnings)

**Change:** <change-name>
**Schema:** <schema-name>
**Archived to:** odd/changes/archive/YYYY-MM-DD-<name>/
**Specs:** Sync skipped (user chose to skip)

**Warnings:**
- Archived with 2 incomplete artifacts
- Archived with 3 incomplete tasks
- Delta spec sync was skipped (user chose to skip)

Review the archive if this was not intentional.
```

**Output On Error (Archive Exists)**

```
## Archive Failed

**Change:** <change-name>
**Target:** odd/changes/archive/YYYY-MM-DD-<name>/

Target archive directory already exists.

**Options:**
1. Rename the existing archive
2. Delete the existing archive if it's a duplicate
3. Wait until a different date to archive
```

**Guardrails**
- Always prompt for change selection if not provided
- Use the artifact list (`ls odd/changes/<name>`) for completion checking
- Don't block archive on warnings - just inform and confirm
- Preserve .openspec.yaml when moving to archive (it moves with the directory)
- Show clear summary of what happened
- If sync is requested, apply the delta specs into `odd/specs/` yourself (agent-driven)
- If delta specs exist, always run the sync assessment and show the combined summary before prompting
