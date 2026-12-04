#!/usr/bin/env node
// Moji Next: fails when an upstream merge brings text or links that still identify the app as
// "Moji" (without " Next") or as the previous fork brand ("Moji+"/"Moji Plus"), or that point at
// the original repository outside the credits.
// Fix: override the key in `src/locales/brand/<language>.json` or use `electron/brand.ts`.
const { readdirSync, readFileSync, statSync } = require('node:fs')
const { join, relative } = require('node:path')

const root = join(__dirname, '..')
const localesDir = join(root, 'src/locales')
const brandDir = join(localesDir, 'brand')

// Credit keys that deliberately mention the original Moji.
const CREDIT_KEYS = new Set(['aboutDialog.whyNameBody', 'aboutDialog.upstreamBody'])
// Bare "Moji" is only valid as the upstream credit, and this app writes it as "Moji Next".
const UNBRANDED = /\bMoji\b(?! Next)/
// The previous fork brand is not written anywhere in the effective UI.
const OLD_BRAND = /Moji\s*\+|\bMoji Plus\b/
// Glued forms are half-applied renames, not the brand "Moji Next".
const GLUED_NEXT = /\bMojiNext\b/
const GLUED_OLD = /\bMojiPlus\b/

function flatten(object, prefix = '', out = {}) {
  for (const [key, value] of Object.entries(object)) {
    const path = prefix ? `${prefix}.${key}` : key
    if (value && typeof value === 'object') flatten(value, path, out)
    else out[path] = value
  }
  return out
}

const problems = []

for (const file of readdirSync(localesDir).filter((name) => name.endsWith('.json'))) {
  const base = flatten(JSON.parse(readFileSync(join(localesDir, file), 'utf8')))
  let overlay = {}
  try {
    overlay = flatten(JSON.parse(readFileSync(join(brandDir, file), 'utf8')))
  } catch {
    problems.push(`src/locales/brand/${file}: missing overlay`)
  }
  const overlayKeys = new Set(Object.keys(overlay))
  const effective = { ...base, ...overlay }
  for (const [key, value] of Object.entries(effective)) {
    if (CREDIT_KEYS.has(key)) continue
    if (typeof value !== 'string') continue
    const origin = overlayKeys.has(key) ? `src/locales/brand/${file}` : `src/locales/${file}`
    if (GLUED_NEXT.test(value)) {
      problems.push(`${origin} ${key}: write "Moji Next" with a space: ${JSON.stringify(value)}`)
    } else if (GLUED_OLD.test(value)) {
      problems.push(`${origin} ${key}: use "Moji Next" instead of the previous brand: ${JSON.stringify(value)}`)
    } else if (OLD_BRAND.test(value)) {
      problems.push(`${origin} ${key}: use "Moji Next" instead of the previous brand: ${JSON.stringify(value)}`)
    } else if (UNBRANDED.test(value)) {
      problems.push(`${origin} ${key}: ${JSON.stringify(value)}`)
    }
  }
}

// Links and fixed text in the code: the original repository and author only appear in `brand.ts`.
function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    return statSync(path).isDirectory() ? walk(path) : [path]
  })
}

const UPSTREAM_AUTHOR = /alexishida/i
// Upstream profile/repository references are credits; presenting the upstream author as this
// app's author is not.
const CREDIT_URL = /(?:https?:\/\/\S*(?:alexishida|jacbmelo)|(?:alexishida|jacbmelo)\/Moji)\b/i
const SOURCE_OLD_BRAND = /Moji\s*\+|\bMoji Plus\b/
const SOURCE_UNBRANDED = /['"`>]Moji\b(?! Next)/

// Exact attribution phrases are credits. Only these phrases are removed before the brand checks:
// naming an author or an upstream repository anywhere else on the line does not excuse a live
// old-brand string, so `'Moji Plus' // by Alex Ishida` is still reported.
const CREDIT_PHRASES = [
  /Moji\s*(?:\+|Plus)\s+by\s+Jo[aã]o Melo/gi,
  /Moji\s+by\s+Alex Ishida/gi,
  /https?:\/\/\S*(?:alexishida|jacbmelo)\/Moji/gi,
  /(?:alexishida|jacbmelo)\/Moji\b/gi
]

function scrubCredits(line) {
  let out = line
  for (const phrase of CREDIT_PHRASES) out = out.replace(phrase, '')
  return out
}

function reportLine(file, line, index) {
  if (GLUED_NEXT.test(line)) {
    problems.push(`${file}:${index + 1}: write "Moji Next" with a space: ${line.trim()}`)
    return
  }
  if (GLUED_OLD.test(line)) {
    problems.push(`${file}:${index + 1}: use "Moji Next" instead of the previous brand: ${line.trim()}`)
    return
  }
  if (UPSTREAM_AUTHOR.test(line) && !CREDIT_URL.test(line)) {
    problems.push(`${file}:${index + 1}: ${line.trim()}`)
    return
  }
  const scrubbed = scrubCredits(line)
  if (SOURCE_OLD_BRAND.test(scrubbed)) {
    problems.push(`${file}:${index + 1}: previous brand, use "Moji Next": ${line.trim()}`)
  } else if (SOURCE_UNBRANDED.test(scrubbed)) {
    problems.push(`${file}:${index + 1}: ${line.trim()}`)
  }
}

const sourceFiles = [...walk(join(root, 'electron')), ...walk(join(root, 'src'))].filter((path) =>
  /\.(ts|tsx|html)$/.test(path)
)
for (const path of sourceFiles) {
  const file = relative(root, path)
  if (file === join('electron', 'brand.ts')) continue
  readFileSync(path, 'utf8')
    .split('\n')
    .forEach((line, index) => reportLine(file, line, index))
}

// This file's own regex sources, documentation comments and diagnostic message must name the
// banned strings. Exempt exactly those constructs; every other line of the guard is still
// scanned, so a leaked literal added elsewhere in this file is still reported.
const GUARD_FILE = relative(root, __filename)
function isGuardDefinition(file, line) {
  if (file !== GUARD_FILE) return false
  return (
    /^\s*\/\//.test(line) ||
    /=\s*\//.test(line) ||
    /\/[a-z]*,?\s*$/.test(line) ||
    /\.test\(line\)/.test(line) ||
    line.startsWith('const UPSTREAM_REFERENCE') ||
    line.includes('check-branding: references to the original Moji')
  )
}

// Shell helpers, Node scripts and build metadata are live maintainer-facing text, so they get
// the same scan. Binaries (png/ico/icns) are skipped by extension; the metainfo `<releases>`
// block is immutable history (S10), so it is stripped rather than silently skipped as a whole
// file.
const textFiles = [
  ...walk(join(root, 'scripts')).filter((path) => /\.(sh|cjs|mjs)$/.test(path)),
  ...walk(join(root, 'build')).filter((path) => /\.(svg|desktop|xml)$/.test(path)),
  // A flake.nix carries the app name in its description, so the root Nix files are scanned too.
  ...readdirSync(root).filter((name) => name.endsWith('.nix')).map((name) => join(root, name))
]
// Exact copies of the original project's packaging files are reference material, like
// docs/upstream: history, not this app's identity. This names one file only.
const UPSTREAM_REFERENCE = new Set([join('build', 'metainfo', 'com.alexishida.moji.metainfo.xml')])
for (const path of textFiles) {
  const file = relative(root, path)
  if (UPSTREAM_REFERENCE.has(file)) continue
  let text = readFileSync(path, 'utf8')
  if (file.endsWith('.xml')) text = text.replace(/<releases>[\s\S]*?<\/releases>/g, '')
  text.split('\n').forEach((line, index) => {
    if (isGuardDefinition(file, line)) return
    reportLine(file, line, index)
  })
}

// The identity files are text too: productName/appId and the description are exactly where a
// bad merge reintroduces the old brand. Only the sanctioned lineage/copyright constructs the
// spec requires (S2/S11) are exempt; any other old-brand or glued form is reported.
function isSanctionedIdentityCredit(file, line) {
  if (file === 'package.json') {
    return /^\s*"description":\s*"Moji Next: a derivative of Moji and Moji Plus,/.test(line)
  }
  if (file === 'electron-builder.yml') {
    return (
      /^\s*# Moji Next is a derivative of Moji .+ and Moji Plus .+ by Jo[aã]o Melo/.test(line) ||
      /^\s*copyright: Copyright .+ Based on Moji, Copyright .+ Alex Ishida and Moji Plus, Copyright .+ Jo[aã]o Melo/.test(line)
    )
  }
  return false
}

for (const name of ['electron-builder.yml', 'package.json', 'justfile']) {
  readFileSync(join(root, name), 'utf8')
    .split('\n')
    .forEach((line, index) => {
      if (isSanctionedIdentityCredit(name, line)) return
      reportLine(name, line, index)
    })
}

// No email addresses in the fork's code, configuration or documentation: the author is
// identified by the GitHub profile (`AUTHOR.profileUrl` in `brand.ts`).
const EMAIL = /[\w.+-]+@[\w-]+\.[\w.-]+/
const identityFiles = [
  ...sourceFiles,
  ...walk(join(root, 'build')).filter((path) => /\.(xml|desktop)$/.test(path)),
  ...['package.json', 'electron-builder.yml', 'README.md', 'CHANGELOG.md', 'CREDITS.md', 'LICENSE'].map((name) =>
    join(root, name)
  )
]
for (const path of identityFiles) {
  readFileSync(path, 'utf8')
    .split('\n')
    .forEach((line, index) => {
      if (EMAIL.test(line)) problems.push(`${relative(root, path)}:${index + 1}: email: ${line.trim()}`)
    })
}

if (problems.length > 0) {
  console.error(
    'check-branding: references to the original Moji outside the credits, the previous fork brand ("Moji+"/"Moji Plus"), a glued "MojiNext"/"MojiPlus", or email addresses:\n'
  )
  for (const problem of problems) console.error(`  ${problem}`)
  console.error('\nOverride the key in src/locales/brand/ or use electron/brand.ts.')
  process.exit(1)
}
console.log('check-branding: ok')
