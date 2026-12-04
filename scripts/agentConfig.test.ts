// Run: pnpm test  (equivalently: node --test scripts/agentConfig.test.ts)
//
// No test framework is installed: Node's built-in runner executes this file directly and strips
// the TypeScript types, so this needs a Node that does that by default (22.18+, 23.6+), which is
// what the `engines` range allows; on Node 20.x the runner cannot load TypeScript and `pnpm test`
// does not run. `pnpm run verify` (typecheck + branding guard) still works on 20.19.
//
// This suite guards the universal agent-configuration layout: the old trees stay gone, AGENTS.md is
// the single instruction surface, every path it names exists, every markdown link under odd/rules/
// resolves from its own directory, the rules moved intact, the skills are portable and complete,
// specs and history keep their shape, and no live file points at a removed tree.
//
// The repository root is resolved from this file, never from process.cwd(), so the suite means the
// same thing from any working directory. Every assertion names the offending path.

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')

/**
 * A reference to a removed agent-configuration tree, matched anywhere in a file's text. The
 * trailing slash on the directory trees keeps a bare mention (`.claude-agent`, say) from matching,
 * while `.ai-framework` is matched with or without one. Both content sweeps use this definition.
 */
const REMOVED_TREE = /(?:\.ai-framework|\.claude\/|\.codex\/|openspec\/)/

function repoPath(relativePath: string): string {
  return join(ROOT, relativePath)
}

function read(relativePath: string): string {
  return readFileSync(repoPath(relativePath), 'utf8')
}

function exists(relativePath: string): boolean {
  return existsSync(repoPath(relativePath))
}

/** Lists the immediate subdirectories of a repo-relative directory and fails if it is missing. */
function subdirectories(relativeDir: string): string[] {
  assert.ok(exists(relativeDir), `expected directory is missing: ${relativeDir}`)
  return readdirSync(repoPath(relativeDir), { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort()
}

/** Collects every tracked file matching one of `extensions`, using git as the source of truth. */
function trackedFiles(extensions: ReadonlySet<string>): string[] {
  const result = spawnSync('git', ['ls-files', '-z'], { cwd: ROOT, encoding: 'utf8' })
  assert.equal(result.status, 0, `git ls-files failed in ${ROOT}: ${result.stderr}`)
  return result.stdout
    .split('\0')
    .filter(Boolean)
    .filter((file) => extensions.has(file.slice(file.lastIndexOf('.'))))
}

test('the old agent-configuration trees are gone', () => {
  for (const removed of ['.ai-framework', '.claude', '.codex', 'openspec']) {
    assert.equal(exists(removed), false, `${removed} still exists at the repository root`)
  }
})

test('AGENTS.md is the single instruction surface and CLAUDE.md imports it', () => {
  assert.ok(exists('AGENTS.md'), 'AGENTS.md is missing')
  assert.ok(read('AGENTS.md').trim().length > 0, 'AGENTS.md is empty')
  assert.equal(read('CLAUDE.md'), '@AGENTS.md\n', 'CLAUDE.md must be exactly "@AGENTS.md" plus a newline')
})

/**
 * Paths AGENTS.md is allowed to name without them existing today. They are written as templates
 * (an agent fills `<...>` in), so they are not asserted to resolve; an explicit allowlist is used
 * instead of a looser "any token with angle brackets" rule so a real typo cannot hide behind it.
 */
const AGENTS_PLACEHOLDERS = new Set(['odd/specs/<capacidad>/spec.md', '<nombre>/SKILL.md'])

/** A backticked token with a slash and no spaces is treated as a repository path. */
function pathLikeTokens(line: string): string[] {
  return [...line.matchAll(/`([^`]+)`/g)]
    .map((match) => match[1])
    .filter((token) => token.includes('/') && !/\s/.test(token))
}

test('every path AGENTS.md names resolves', () => {
  const lines = read('AGENTS.md').split('\n')
  lines.forEach((line, index) => {
    const location = `AGENTS.md:${index + 1}`
    const tokens = [...line.matchAll(/`([^`]+)`/g)].map((match) => match[1])
    // Directories named on this line, for bare filenames listed inside their bullet.
    const directories = pathLikeTokens(line).filter((token) => token.endsWith('/'))
    for (const token of tokens) {
      if (AGENTS_PLACEHOLDERS.has(token)) continue
      if (token.includes('/')) {
        assert.ok(exists(token), `${location}: path does not resolve: ${token}`)
        continue
      }
      // A bare filename is a path only when it carries a file extension; prose is not.
      if (!/^[A-Za-z0-9_.-]+\.[A-Za-z0-9]+$/.test(token)) continue
      if (exists(token)) continue
      const inNamedDirectory = directories.some((directory) => exists(`${directory}${token}`))
      assert.ok(inNamedDirectory, `${location}: file ${token} is not at the root nor in ${directories.join(', ')}`)
    }
  })
})

/** Markdown inline-link and reference-definition targets, with their line numbers. */
function markdownLinks(text: string): { target: string; line: number }[] {
  const links: { target: string; line: number }[] = []
  const lineStarts = [0]
  for (let i = 0; i < text.length; i++) if (text[i] === '\n') lineStarts.push(i + 1)
  const lineOf = (offset: number): number => {
    let low = 0
    let high = lineStarts.length - 1
    while (low < high) {
      const middle = Math.ceil((low + high) / 2)
      if (lineStarts[middle] <= offset) low = middle
      else high = middle - 1
    }
    return low + 1
  }
  const inline = /!?\[[^\]]*\]\(\s*([^)\s]+)(?:\s+"[^"]*")?\s*\)/g
  for (const match of text.matchAll(inline)) links.push({ target: match[1], line: lineOf(match.index ?? 0) })
  const reference = /^\[[^\]]+\]:\s*(\S+)/gm
  for (const match of text.matchAll(reference)) links.push({ target: match[1], line: lineOf(match.index ?? 0) })
  return links
}

test("every markdown link under odd/rules/ resolves from the file's own directory", () => {
  const rulesDir = 'odd/rules'
  assert.ok(exists(rulesDir), `${rulesDir}/ is missing`)
  const files = readdirSync(repoPath(rulesDir))
    .filter((name) => name.endsWith('.md'))
    .sort()
  assert.ok(files.length > 0, `${rulesDir}/ has no markdown files`)
  for (const file of files) {
    const relativeFile = `${rulesDir}/${file}`
    for (const { target, line } of markdownLinks(read(relativeFile))) {
      if (/^(?:https?:|mailto:)/.test(target)) continue
      const withoutAnchor = target.split('#')[0]
      if (withoutAnchor === '') continue
      const resolved = resolve(repoPath(rulesDir), withoutAnchor)
      assert.ok(existsSync(resolved), `${relativeFile}:${line}: link does not resolve: ${target}`)
    }
  }
})

test('the rule documents moved intact and FORK.md still prevails over RULES.md', () => {
  const expected = ['RULES.md', 'FORK.md', 'DESIGN.md']
  for (const name of expected) {
    const relativeFile = `odd/rules/${name}`
    assert.ok(exists(relativeFile), `missing rule document: ${relativeFile}`)
    assert.ok(read(relativeFile).trim().length > 0, `empty rule document: ${relativeFile}`)
  }

  // FORK.md states precedence in one sentence and scopes it with these four sections; assert that
  // sentence plus the section headings rather than pinning the whole document.
  const fork = read('odd/rules/FORK.md')
  const precedence = fork.split('\n').find((line) => /prevalece[mn]/.test(line))
  assert.ok(precedence, 'odd/rules/FORK.md: no sentence states that its rules prevail')
  assert.match(precedence, /RULES\.md/, 'odd/rules/FORK.md: the prevailing sentence does not name RULES.md')
  for (const heading of [
    /^## Identidad$/m,
    /^## Créditos\b/m,
    /^## Versión$/m,
    /^## Sincronización con el upstream$/m
  ]) {
    assert.match(fork, heading, `odd/rules/FORK.md: missing section ${heading}`)
  }
})

/** Splits a SKILL.md frontmatter block without a YAML dependency; keys are top-level only. */
function frontmatter(text: string, relativeFile: string): Map<string, string> {
  const lines = text.split('\n')
  assert.equal(lines[0], '---', `${relativeFile}: does not start with a frontmatter block`)
  const end = lines.indexOf('---', 1)
  assert.notEqual(end, -1, `${relativeFile}: frontmatter block is not closed`)
  const fields = new Map<string, string>()
  for (const line of lines.slice(1, end)) {
    const match = /^([A-Za-z0-9_-]+):\s*(.*)$/.exec(line)
    if (match) fields.set(match[1], match[2].trim())
  }
  return fields
}

/**
 * A skill reference that continues with a dynamic segment names a path the skill creates at run
 * time, not a file that exists today: `<...>` is filled by the user, `*` is a glob, and
 * `YYYY-MM-DD-` is the archive prefix the skill generates. Only the static prefix before that
 * segment must exist; every other reference must point at a real path.
 */
function staticPrefix(reference: string): string {
  const dynamic = reference.search(/<|\*|YYYY-MM-DD/)
  return dynamic === -1 ? reference : reference.slice(0, dynamic)
}

test('the skills are portable and complete', () => {
  const skillsRoot = '.agents/skills'
  const skillDirs = subdirectories(skillsRoot)
  assert.ok(skillDirs.length > 0, `${skillsRoot}/ contains no skill directories`)
  for (const dir of skillDirs) {
    const relativeFile = `${skillsRoot}/${dir}/SKILL.md`
    assert.ok(exists(relativeFile), `skill directory has no SKILL.md: ${skillsRoot}/${dir}`)
    const text = read(relativeFile)
    const fields = frontmatter(text, relativeFile)
    for (const field of ['name', 'description']) {
      assert.ok((fields.get(field) ?? '').length > 0, `${relativeFile}: frontmatter is missing ${field}`)
    }
    assert.doesNotMatch(
      text,
      /\bopenspec\s+(?:list|status|new|instructions|validate)\b/,
      `${relativeFile}: invokes the openspec CLI, which is not installed`
    )
    assert.doesNotMatch(text, REMOVED_TREE, `${relativeFile}: references a removed tree`)
    for (const match of text.matchAll(/(?:^|[`\s])((?:odd|\.agents)\/[A-Za-z0-9_./*<>-]+)/gm)) {
      const reference = match[1]
      const prefix = staticPrefix(reference)
      assert.ok(exists(prefix), `${relativeFile}: path does not resolve: ${reference}`)
    }
  }
})

test('specs and archived changes keep their shape', () => {
  const specs = subdirectories('odd/specs')
  assert.ok(specs.length > 0, 'odd/specs/ contains no capability directories')
  for (const capability of specs) {
    const spec = `odd/specs/${capability}/spec.md`
    assert.ok(exists(spec), `capability directory has no spec.md: odd/specs/${capability}`)
  }

  const archived = subdirectories('odd/changes/archive')
  assert.ok(archived.length > 0, 'odd/changes/archive/ contains no archived change')
  for (const change of archived) {
    const metadata = `odd/changes/archive/${change}/.openspec.yaml`
    assert.ok(exists(metadata), `archived change has no .openspec.yaml: odd/changes/archive/${change}`)
  }
})

/**
 * Files that may legitimately name a removed tree. Each exemption is a precise path or a precise
 * section, never a whole directory: a live document that names a dead path is a defect.
 */
function exemptFromOldTreeSweep(file: string): boolean {
  // Current changelog entries and the mirror of the upstream project describe their own history.
  if (file === 'CHANGELOG.md') return true
  if (file.startsWith('docs/upstream/')) return true
  // Archived changes quote the paths of their time.
  if (file.startsWith('odd/changes/archive/')) return true
  // The upstream sync script must name the upstream tree in its sed patterns.
  if (file === 'scripts/sync-upstream.sh') return true
  // This feature document names the removed paths on purpose.
  if (file === 'odd/tasks/agent-config-universal.md') return true
  // This suite names every removed tree to assert its absence.
  return file === 'scripts/agentConfig.test.ts'
}

/** The part of a file that must not name a removed tree; task logs are history and are skipped. */
function liveText(file: string, text: string): string {
  if (!file.startsWith('odd/tasks/') || !file.endsWith('.md')) return text
  const log = text.indexOf('\n## Log')
  return log === -1 ? text : text.slice(0, log)
}

test('no live file points at a removed tree', () => {
  const swept = new Set(['.md', '.ts', '.tsx', '.js', '.cjs', '.mjs', '.sh', '.json', '.yml', '.yaml', '.html'])
  const offenders: string[] = []
  for (const file of trackedFiles(swept)) {
    if (exemptFromOldTreeSweep(file)) continue
    // git still tracks a path the working tree no longer has while the deletion is unstaged: there
    // is no content left to review, and reading it would crash the sweep with ENOENT instead of
    // reporting the files that must be checked.
    if (!exists(file)) continue
    const lines = liveText(file, read(file)).split('\n')
    lines.forEach((line, index) => {
      if (REMOVED_TREE.test(line)) offenders.push(`${file}:${index + 1}: ${line.trim()}`)
    })
  }
  assert.deepEqual(offenders, [], `live files still name a removed tree:\n${offenders.join('\n')}`)
})
