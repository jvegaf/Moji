// Run: pnpm test  (equivalently: node --test electron/settingsMigration.test.ts)
//
// No test framework is installed: Node's built-in runner executes this file directly and strips
// the TypeScript types, so this needs a Node that does that by default (22.18+, 23.6+), which is
// what the `engines` range allows; on Node 20.x the runner cannot load TypeScript and `pnpm test`
// does not run.
//
// The module under test is loaded through `createRequire` with its `.ts` extension because that
// is how Node resolves a sibling TypeScript file at runtime; the `typeof import('./…')` cast keeps
// the call sites fully typed without the typechecker rejecting the extension.
//
// Every case builds its fixtures in a fresh system temp directory and removes it again.

import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  cpSync,
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  renameSync,
  rmSync,
  statSync,
  symlinkSync,
  writeFileSync,
  type PathLike
} from 'node:fs'
import { spawnSync } from 'node:child_process'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const { migrateLegacySettingsDir, MIGRATION_MARKER } = createRequire(import.meta.url)(
  './settingsMigration.ts'
) as typeof import('./settingsMigration')

/** The directory the previous fork shipped; its contents must survive into the new one. */
const LEGACY = 'moji-plus'
const TARGET = 'moji-next'
/** The pid this suite claims; it only names the staging directory. */
const PID = 4242

const realFs = {
  existsSync,
  readdir: (path: string): string[] => readdirSync(path),
  isSymbolicLink: (path: string): boolean => lstatSync(path).isSymbolicLink(),
  isDirectory: (path: string): boolean => statSync(path).isDirectory(),
  mkdir: (path: string): void => mkdirSync(path),
  copyTree(source: string, destination: string): void {
    cpSync(source, destination, {
      recursive: true,
      force: false,
      errorOnExist: true,
      dereference: true,
      preserveTimestamps: true
    })
  },
  rename: renameSync,
  remove(path: string): void {
    rmSync(path, { recursive: true, force: true })
  },
  writeFile: (path: string, data: string): void => writeFileSync(path, data, 'utf-8'),
  isPidAlive(pid: number): boolean {
    try {
      process.kill(pid, 0)
      return true
    } catch (err) {
      return (err as NodeJS.ErrnoException).code !== 'ESRCH'
    }
  }
}

/** The real filesystem with one capability replaced, so a case can fail exactly once. */
function fsWith(overrides: Partial<typeof realFs>): typeof realFs {
  return { ...realFs, ...overrides }
}

function recordingLog(): { log: { info(message: string): void; warn(message: string): void }; lines: string[] } {
  const lines: string[] = []
  return { log: { info: (message) => lines.push(message), warn: (message) => lines.push(message) }, lines }
}

function tempAppData(t: { after(fn: () => void): void }): string {
  const dir = mkdtempSync(join(tmpdir(), 'settings-migration-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  return dir
}

/** Run the migration the way `main.ts` does, with one case per knob it can vary. */
function migrate(
  appData: string,
  extra: { fs?: typeof realFs; log?: ReturnType<typeof recordingLog>['log']; pid?: number } = {}
): ReturnType<typeof migrateLegacySettingsDir> {
  return migrateLegacySettingsDir({
    appDataDir: appData,
    legacyName: LEGACY,
    targetName: TARGET,
    pid: extra.pid ?? PID,
    fs: extra.fs ?? realFs,
    log: extra.log ?? recordingLog().log
  })
}

/** Build the tree a returning user has on disk: settings, drafts and legacy `drafts.json`. */
function writeLegacyTree(appData: string, language = 'pt-BR'): string {
  const legacyDir = join(appData, LEGACY)
  mkdirSync(join(legacyDir, 'drafts'), { recursive: true })
  writeFileSync(join(legacyDir, 'settings.json'), JSON.stringify({ language }))
  writeFileSync(join(legacyDir, 'drafts', 'manifest.json'), JSON.stringify({ version: 1, drafts: [] }))
  writeFileSync(join(legacyDir, 'drafts', 'recovered.md'), '# recovered\n')
  writeFileSync(join(legacyDir, 'drafts.json'), JSON.stringify({ drafts: [] }))
  return legacyDir
}

/** Every file under `dir` with its bytes, so a case can prove a tree was left untouched. */
function snapshot(dir: string): Record<string, string> {
  const out: Record<string, string> = {}
  const collect = (current: string): void => {
    for (const entry of readdirSync(current, { withFileTypes: true })) {
      const path = join(current, entry.name)
      if (entry.isDirectory()) collect(path)
      else out[path.slice(dir.length)] = readFileSync(path, 'utf8')
    }
  }
  collect(dir)
  return out
}

/** A pid that has certainly exited, for the stale-staging sweep. */
function deadPid(): number {
  const child = spawnSync(process.execPath, ['-e', '0'])
  return child.pid ?? 999_999
}

test('carries settings, drafts and legacy drafts.json into the new directory', (t) => {
  const appData = tempAppData(t)
  writeLegacyTree(appData)
  const { log, lines } = recordingLog()

  const result = migrate(appData, { log })

  assert.equal(result.outcome, 'migrated')
  assert.equal(result.merged, false)
  assert.equal(result.error, null)
  const targetDir = join(appData, TARGET)
  assert.deepEqual(JSON.parse(readFileSync(join(targetDir, 'settings.json'), 'utf8')), { language: 'pt-BR' })
  assert.deepEqual(JSON.parse(readFileSync(join(targetDir, 'drafts', 'manifest.json'), 'utf8')), {
    version: 1,
    drafts: []
  })
  assert.equal(readFileSync(join(targetDir, 'drafts', 'recovered.md'), 'utf8'), '# recovered\n')
  assert.ok(existsSync(join(targetDir, 'drafts.json')))
  assert.ok(existsSync(join(targetDir, MIGRATION_MARKER)))
  assert.equal(lines.length, 1)
})

test('a second run is a no-op once the target carries the marker', (t) => {
  const appData = tempAppData(t)
  writeLegacyTree(appData)
  assert.equal(migrate(appData).outcome, 'migrated')

  const targetDir = join(appData, TARGET)
  const targetSettings = join(targetDir, 'settings.json')
  writeFileSync(targetSettings, JSON.stringify({ language: 'de' }))
  const before = { target: statSync(targetDir).mtimeMs, settings: statSync(targetSettings).mtimeMs }

  const second = migrate(appData)

  assert.equal(second.outcome, 'skipped-target-present')
  assert.equal(second.merged, false)
  assert.deepEqual(JSON.parse(readFileSync(targetSettings, 'utf8')), { language: 'de' })
  // A skip writes nothing at all: not the marker, not a payload entry, not a staging directory.
  assert.equal(statSync(targetDir).mtimeMs, before.target)
  assert.equal(statSync(targetSettings).mtimeMs, before.settings)
  assert.deepEqual(readdirSync(appData).sort(), [LEGACY, TARGET].sort())
})

test('the legacy directory keeps every file it had', (t) => {
  const appData = tempAppData(t)
  const legacyDir = writeLegacyTree(appData)
  const before = snapshot(legacyDir)

  assert.equal(migrate(appData).outcome, 'migrated')

  assert.ok(existsSync(legacyDir))
  assert.deepEqual(snapshot(legacyDir), before)
})

test('a target without the marker is merged into, and nothing already there is overwritten', (t) => {
  const appData = tempAppData(t)
  writeLegacyTree(appData)
  const targetDir = join(appData, TARGET)
  mkdirSync(targetDir, { recursive: true })
  writeFileSync(join(targetDir, 'settings.json'), JSON.stringify({ language: 'en' }))
  const settingsMtime = statSync(join(targetDir, 'settings.json')).mtimeMs

  const result = migrate(appData)

  assert.equal(result.outcome, 'migrated')
  assert.equal(result.merged, true)
  // The user's own post-rename settings win; the drafts that only exist in the legacy tree arrive.
  assert.deepEqual(JSON.parse(readFileSync(join(targetDir, 'settings.json'), 'utf8')), { language: 'en' })
  assert.equal(statSync(join(targetDir, 'settings.json')).mtimeMs, settingsMtime)
  assert.ok(existsSync(join(targetDir, 'drafts', 'manifest.json')))
  assert.ok(existsSync(join(targetDir, 'drafts.json')))
  assert.ok(existsSync(join(targetDir, MIGRATION_MARKER)))
})

test('a partially merged target is completed on the next launch', (t) => {
  const appData = tempAppData(t)
  writeLegacyTree(appData)
  const targetDir = join(appData, TARGET)
  // The shape a crash mid-merge leaves: one payload entry placed, no marker.
  mkdirSync(join(targetDir, 'drafts'), { recursive: true })
  writeFileSync(join(targetDir, 'drafts', 'manifest.json'), JSON.stringify({ version: 1, drafts: [] }))
  assert.equal(existsSync(join(targetDir, MIGRATION_MARKER)), false)

  const result = migrate(appData)

  assert.equal(result.outcome, 'migrated')
  assert.equal(result.merged, true)
  assert.deepEqual(JSON.parse(readFileSync(join(targetDir, 'settings.json'), 'utf8')), { language: 'pt-BR' })
  assert.ok(existsSync(join(targetDir, 'drafts.json')))
  // The merge leaves the entry that was already there alone and writes the marker last.
  assert.equal(readFileSync(join(targetDir, 'drafts', 'recovered.md'), 'utf8'), '# recovered\n')
  assert.ok(existsSync(join(targetDir, MIGRATION_MARKER)))

  const third = migrate(appData)
  assert.equal(third.outcome, 'skipped-target-present')
})

test('a filesystem error is reported as failed instead of thrown', (t) => {
  const appData = tempAppData(t)
  const legacyDir = writeLegacyTree(appData)
  const before = snapshot(legacyDir)
  const { log, lines } = recordingLog()
  const failingFs = fsWith({
    copyTree(): void {
      throw new Error('EACCES: permission denied')
    }
  })

  const result = migrate(appData, { fs: failingFs, log })

  assert.equal(result.outcome, 'failed')
  assert.equal(result.merged, false)
  assert.match(result.error ?? '', /EACCES/)
  assert.equal(lines.length, 1)
  assert.match(lines[0], /EACCES/)
  assert.deepEqual(snapshot(legacyDir), before)
  assert.equal(existsSync(join(appData, TARGET)), false)
  assert.equal(existsSync(join(appData, `${TARGET}.migrating.${PID}`)), false)
})

test('a copy that dies midway never publishes a target, and the next start still migrates', (t) => {
  const appData = tempAppData(t)
  const legacyDir = writeLegacyTree(appData)
  const before = snapshot(legacyDir)
  const { log, lines } = recordingLog()
  const targetDir = join(appData, TARGET)
  const stagingDir = join(appData, `${TARGET}.migrating.${PID}`)
  // The disk fills while copying and the process then dies, so the partial tree it already wrote
  // is never cleaned up: that leftover staging directory is the only trace it leaves.
  const crashingFs = fsWith({
    copyTree(_source: string, destination: string): void {
      mkdirSync(destination, { recursive: true })
      writeFileSync(join(destination, 'settings.json'), '{"language":"pt')
      throw new Error('ENOSPC: no space left on device, copyfile')
    },
    remove(): void {
      throw new Error('EACCES: cannot clean up')
    }
  })

  const failed = migrate(appData, { fs: crashingFs, log })

  assert.equal(failed.outcome, 'failed')
  assert.match(failed.error ?? '', /ENOSPC/)
  assert.equal(lines.length, 1)
  assert.match(lines[0], /ENOSPC/)
  // Nothing was published: a half-copied directory must never become the app's userData.
  assert.equal(existsSync(targetDir), false)
  assert.equal(existsSync(stagingDir), true)
  // The legacy tree is still exactly as it was, and remains the only complete copy.
  assert.deepEqual(snapshot(legacyDir), before)

  // The next start migrates for real, discarding the leftover staging directory.
  const healthy = migrate(appData)

  assert.equal(healthy.outcome, 'migrated')
  assert.deepEqual(JSON.parse(readFileSync(join(targetDir, 'settings.json'), 'utf8')), { language: 'pt-BR' })
  assert.deepEqual(JSON.parse(readFileSync(join(targetDir, 'drafts', 'manifest.json'), 'utf8')), {
    version: 1,
    drafts: []
  })
  assert.equal(existsSync(join(targetDir, 'drafts.json')), true)
  assert.equal(existsSync(stagingDir), false)
  assert.deepEqual(snapshot(legacyDir), before)
})

test('a staging directory left by an earlier crash does not corrupt a successful run', (t) => {
  const appData = tempAppData(t)
  writeLegacyTree(appData)
  const stale = join(appData, `${TARGET}.migrating.${deadPid()}`)
  mkdirSync(stale, { recursive: true })
  writeFileSync(join(stale, 'settings.json'), JSON.stringify({ language: 'stale' }))
  writeFileSync(join(stale, 'half-copied.md'), 'truncated')

  const result = migrate(appData)

  assert.equal(result.outcome, 'migrated')
  const targetDir = join(appData, TARGET)
  assert.deepEqual(JSON.parse(readFileSync(join(targetDir, 'settings.json'), 'utf8')), { language: 'pt-BR' })
  assert.equal(existsSync(join(targetDir, 'half-copied.md')), false)
  assert.equal(existsSync(stale), false)
})

test('a staging directory owned by a live process is left alone', (t) => {
  const appData = tempAppData(t)
  writeLegacyTree(appData)
  // pid 1 is always running; the sweep may only reclaim staging left by an exited process.
  const live = join(appData, `${TARGET}.migrating.1`)
  mkdirSync(live, { recursive: true })
  writeFileSync(join(live, 'in-progress.md'), 'another launch is copying right now')

  const result = migrate(appData)

  assert.equal(result.outcome, 'migrated')
  assert.deepEqual(JSON.parse(readFileSync(join(appData, TARGET, 'settings.json'), 'utf8')), { language: 'pt-BR' })
  assert.equal(existsSync(join(live, 'in-progress.md')), true)
})

test('a legacy directory that is a symlink is copied, not re-linked', (t) => {
  // Both adapters: one that follows links and one that preserves them, which is what the copy the
  // app shipped before this design did. The published target must be a real directory either way,
  // because the migration creates it and copies into it instead of copying the root over.
  const linkPreservingFs = fsWith({
    copyTree(source: string, destination: string): void {
      cpSync(source, destination, { recursive: true, force: false, errorOnExist: true, preserveTimestamps: true })
    }
  })

  for (const [name, fs] of [
    ['following', realFs],
    ['link-preserving', linkPreservingFs]
  ] as const) {
    const appData = tempAppData(t)
    const real = join(appData, 'real-profile')
    mkdirSync(real, { recursive: true })
    writeFileSync(join(real, 'settings.json'), JSON.stringify({ language: 'pt-BR' }))
    symlinkSync(real, join(appData, LEGACY))

    const result = migrate(appData, { fs })

    assert.equal(result.outcome, 'migrated', name)
    assert.equal(lstatSync(join(appData, TARGET)).isSymbolicLink(), false, name)
    // Writing through the new directory must not land in the directory the legacy name points at.
    writeFileSync(join(appData, TARGET, 'settings.json'), JSON.stringify({ language: 'en' }))
    assert.deepEqual(JSON.parse(readFileSync(join(real, 'settings.json'), 'utf8')), { language: 'pt-BR' }, name)
  }
})

test('a full Electron profile migrates settings and drafts and nothing else', (t) => {
  const appData = tempAppData(t)
  const legacy = writeLegacyTree(appData)
  mkdirSync(join(legacy, 'Cache'), { recursive: true })
  writeFileSync(join(legacy, 'Cache', 'blob.bin'), Buffer.alloc(1024, 7))
  writeFileSync(join(legacy, 'Cookies'), Buffer.from([0, 1, 255]))
  symlinkSync('host-1234', join(legacy, 'SingletonLock'))
  symlinkSync('/nonexistent/sock', join(legacy, 'SingletonSocket'))

  assert.equal(migrate(appData).outcome, 'migrated')

  const targetDir = join(appData, TARGET)
  assert.deepEqual(JSON.parse(readFileSync(join(targetDir, 'settings.json'), 'utf8')), { language: 'pt-BR' })
  assert.equal(existsSync(join(targetDir, 'Cache')), false)
  assert.equal(existsSync(join(targetDir, 'Cookies')), false)
  assert.equal(existsSync(join(targetDir, 'SingletonLock')), false)
  assert.equal(existsSync(join(targetDir, 'SingletonSocket')), false)
})

test('an empty legacy directory publishes no target', (t) => {
  const appData = tempAppData(t)
  mkdirSync(join(appData, LEGACY))

  const result = migrate(appData)

  assert.equal(result.outcome, 'skipped-missing-legacy')
  assert.equal(existsSync(join(appData, TARGET)), false)
  assert.deepEqual(readdirSync(appData), [LEGACY])
})

test('a machine without the legacy directory is left alone', (t) => {
  const appData = tempAppData(t)

  const result = migrate(appData)

  assert.equal(result.outcome, 'skipped-missing-legacy')
  assert.equal(result.merged, false)
  assert.equal(result.error, null)
  assert.equal(existsSync(join(appData, TARGET)), false)
  assert.equal(result.legacyDir, join(appData, LEGACY))
  assert.equal(result.targetDir, join(appData, TARGET))
})

test('a target that is a symlink is refused, never written through, and retried next launch', (t) => {
  const appData = tempAppData(t)
  writeLegacyTree(appData)
  const elsewhere = join(appData, 'dotfiles-profile')
  mkdirSync(elsewhere)
  writeFileSync(join(elsewhere, 'settings.json'), JSON.stringify({ language: 'de' }))
  symlinkSync(elsewhere, join(appData, TARGET))

  const first = migrate(appData)

  assert.equal(first.outcome, 'failed')
  assert.match(first.error ?? '', /symbolic link/)
  // Nothing was written through the link into the directory it points at.
  assert.equal(existsSync(join(elsewhere, MIGRATION_MARKER)), false)
  assert.equal(existsSync(join(elsewhere, 'drafts')), false)
  assert.deepEqual(JSON.parse(readFileSync(join(elsewhere, 'settings.json'), 'utf8')), { language: 'de' })
  // Refused, not latched: the next launch tries again and refuses again.
  assert.equal(migrate(appData).outcome, 'failed')
  assert.equal(lstatSync(join(appData, TARGET)).isSymbolicLink(), true)
})

test('a failure while merging into an existing unmarked target leaves no marker and completes later', (t) => {
  const appData = tempAppData(t)
  writeLegacyTree(appData)
  const targetDir = join(appData, TARGET)
  mkdirSync(join(targetDir, 'drafts'), { recursive: true })
  writeFileSync(join(targetDir, 'drafts', 'mine.md'), 'the user own draft')
  let copies = 0
  const failingFs = fsWith({
    copyTree(source: string, destination: string): void {
      if (++copies === 2) throw new Error('ENOSPC: no space left on device')
      realFs.copyTree(source, destination)
    }
  })

  const failed = migrate(appData, { fs: failingFs })

  assert.equal(failed.outcome, 'failed')
  assert.equal(failed.merged, false)
  assert.equal(existsSync(join(targetDir, MIGRATION_MARKER)), false)

  const second = migrate(appData)

  assert.equal(second.outcome, 'migrated')
  assert.equal(second.merged, true)
  assert.equal(readFileSync(join(targetDir, 'drafts', 'mine.md'), 'utf8'), 'the user own draft')
  assert.ok(existsSync(join(targetDir, 'drafts', 'recovered.md')))
  assert.ok(existsSync(join(targetDir, 'settings.json')))
  assert.ok(existsSync(join(targetDir, MIGRATION_MARKER)))
})

test('a copy that dies after a partial write leaves no truncated payload file and is completed later', (t) => {
  const appData = tempAppData(t)
  const legacyDir = writeLegacyTree(appData)
  const targetDir = join(appData, TARGET)
  mkdirSync(targetDir, { recursive: true })
  writeFileSync(join(targetDir, 'settings.json'), JSON.stringify({ language: 'en' }))
  const userSettings = readFileSync(join(targetDir, 'settings.json'), 'utf8')
  // The disk fills while `drafts.json` is being written: the destination is already created and
  // holds only a prefix of the source when the error surfaces.
  const partialFs = fsWith({
    copyTree(source: string, destination: string): void {
      if (source.endsWith('drafts.json')) {
        writeFileSync(destination, readFileSync(source, 'utf8').slice(0, 8))
        throw new Error('ENOSPC: no space left on device')
      }
      realFs.copyTree(source, destination)
    }
  })

  const failed = migrate(appData, { fs: partialFs })

  assert.equal(failed.outcome, 'failed')
  assert.match(failed.error ?? '', /ENOSPC/)
  assert.equal(existsSync(join(targetDir, MIGRATION_MARKER)), false)
  // A truncated file must never become the app's copy of a payload file: whatever exists at the
  // final path is either complete or absent, and no staging leftover stays behind either.
  const legacyFiles = snapshot(legacyDir)
  for (const [suffix, contents] of Object.entries(snapshot(targetDir))) {
    if (suffix === '/settings.json') continue
    assert.equal(contents, legacyFiles[suffix], `truncated payload file left at ${suffix}`)
  }
  for (const name of readdirSync(join(targetDir, 'drafts'))) {
    assert.equal(name.endsWith('.migrating'), false, `staging leftover ${name}`)
  }

  const second = migrate(appData)

  assert.equal(second.outcome, 'migrated')
  assert.equal(second.merged, true)
  assert.equal(readFileSync(join(targetDir, 'settings.json'), 'utf8'), userSettings)
  for (const [suffix, contents] of Object.entries(legacyFiles)) {
    if (suffix === '/settings.json') continue
    assert.equal(readFileSync(join(targetDir, suffix), 'utf8'), contents, suffix)
  }
  assert.ok(existsSync(join(targetDir, MIGRATION_MARKER)))
})

test('reclaiming a staging path that is a symlink unlinks it and keeps its target', (t) => {
  const appData = tempAppData(t)
  writeLegacyTree(appData)
  const victim = join(appData, 'dotfiles')
  mkdirSync(join(victim, 'keep'), { recursive: true })
  writeFileSync(join(victim, 'keep', 'precious'), 'do not delete')
  const stale = join(appData, `${TARGET}.migrating.${deadPid()}`)
  symlinkSync(victim, stale)

  assert.equal(migrate(appData).outcome, 'migrated')

  assert.equal(existsSync(join(victim, 'keep', 'precious')), true)
  assert.equal(existsSync(stale), false)
})

test('a launch that loses the publishing race damages nothing and leaves no staging', (t) => {
  const appData = tempAppData(t)
  writeLegacyTree(appData)
  assert.equal(migrate(appData, { pid: 1001 }).outcome, 'migrated')
  const targetDir = join(appData, TARGET)
  const winner = snapshot(targetDir)
  // This launch was told, before the winner published, that the target did not exist.
  const racingFs = fsWith({
    existsSync: (path: PathLike): boolean => (path === targetDir ? false : existsSync(path))
  })

  const loser = migrate(appData, { pid: 1002, fs: racingFs })

  assert.equal(loser.outcome, 'failed')
  assert.equal(loser.merged, false)
  assert.match(loser.error ?? '', /ENOTEMPTY|EEXIST/)
  assert.deepEqual(snapshot(targetDir), winner)
  assert.equal(readdirSync(appData).some((name) => name.startsWith(`${TARGET}.migrating.`)), false)
})
