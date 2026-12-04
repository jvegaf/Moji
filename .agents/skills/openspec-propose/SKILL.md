---
name: openspec-propose
description: Propose a new change with all artifacts generated in one step. Use when the user wants to quickly describe what they want to build and get a complete proposal with design, specs, and tasks ready for implementation.
license: MIT
compatibility: No external tooling. Works on plain files under odd/; the openspec CLI is optional and not installed in this repository.
metadata:
  author: openspec
  version: "1.0"
  generatedBy: "1.3.1"
---

Propose a new change - create the change and generate all artifacts in one step.

I'll create a change with artifacts:
- proposal.md (what & why)
- design.md (how)
- tasks.md (implementation steps)

When ready to implement, use the `openspec-apply-change` skill.

---

**Input**: The user's request should include a change name (kebab-case) OR a description of what they want to build.

**Steps**

1. **If no clear input provided, ask what they want to build**

   Ask the user to answer (open-ended, no preset options):
   > "What change do you want to work on? Describe what you want to build or fix."

   From their description, derive a kebab-case name (e.g., "add user authentication" → `add-user-auth`).

   **IMPORTANT**: Do NOT proceed without understanding what the user wants to build.

2. **Create the change directory**
   ```bash
   mkdir -p odd/changes/<name>/specs
   ```
   This scaffolds the change at `odd/changes/<name>/`. Add the minimal metadata file the archived
   changes carry, `odd/changes/<name>/.openspec.yaml`:
   ```yaml
   schema: spec-driven
   created: YYYY-MM-DD
   ```

3. **Get the artifact build order**
   ```bash
   ls odd/changes/<name>
   ```
   For the `spec-driven` schema the artifacts are, in dependency order:
   - `proposal.md` — what changes and why, plus the capabilities it touches
   - `design.md` — how it will be built
   - `specs/<capability>/spec.md` — delta requirements per capability
   - `tasks.md` — the implementation checklist (implementation needs this one)

4. **Create artifacts in sequence until apply-ready**

   Track your progress through the artifact list above; each artifact only needs the ones before it.

   There is no `openspec` CLI in this repository, so write each artifact file yourself:

   a. **For each artifact, in dependency order**:
      - Read the artifacts already written for this change - that is your context
      - Use the archived changes under `odd/changes/archive/` as the structural template
      - Write the file at its path inside `odd/changes/<name>/`
      - Show brief progress: "Created <artifact-id>"

   b. **Continue until `tasks.md` exists** and every capability named in `proposal.md` has a delta
      spec at `odd/changes/<name>/specs/<capability>/spec.md`

   c. **If an artifact requires user input** (unclear context):
      - Ask the user to clarify
      - Then continue with creation

5. **Show final status**
   ```bash
   ls -R odd/changes/<name>
   ```

**Output**

After completing all artifacts, summarize:
- Change name and location
- List of artifacts created with brief descriptions
- What's ready: "All artifacts created! Ready for implementation."
- Prompt: "Run the `openspec-apply-change` skill or ask me to implement to start working on the tasks."

**Artifact Creation Guidelines**

- The archived changes under `odd/changes/archive/` define what each artifact should contain - follow them
- Read contract artifacts (`proposal.md`, `design.md`, `odd/specs/<capability>/spec.md`) for context before writing new ones
- Use the archived artifacts as the structure for your output file - fill in its sections
- **IMPORTANT**: project rules and constraints are for YOU, not content for the file
  - Do NOT copy rule text or instruction blocks into the artifact
- Requirements inside a spec use `### Requirement:` with `#### Scenario:` blocks, as the archived specs do

**Guardrails**
- Create ALL artifacts needed for implementation (proposal, design, delta specs, tasks)
- Always read dependency artifacts before creating a new one
- If context is critically unclear, ask the user - but prefer making reasonable decisions to keep momentum
- If a change with that name already exists, ask if user wants to continue it or create a new one
- Verify each artifact file exists after writing before proceeding to next
