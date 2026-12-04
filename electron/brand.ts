import packageJson from '../package.json'

/**
 * Identity of this distribution, kept in one place so upstream Moji changes merge with
 * as few conflicts as possible. Moji Next is a derivative of Moji by Alex Ishida and of Moji Plus
 * by João Melo; the `UPSTREAM` credits must stay visible in the app and in the documentation.
 *
 * This is also the one file allowed to name the upstream repository, its author and the fork it
 * succeeds: `scripts/check-branding.cjs` exempts it on purpose, so every other file takes these
 * values from here instead of repeating them.
 */
/** Official name: app bundle, installers, settings and licence. */
export const APP_NAME = 'Moji Next'
/** How the app is written wherever people read it (menus, About, Welcome, messages, docs). */
export const BRAND_NAME = 'Moji Next'
export const APP_VERSION: string = packageJson.version

/** Separate from upstream's `moji` directory so both apps can be installed side by side. */
export const SETTINGS_DIRECTORY = 'moji-next'
/**
 * Directory the previous fork release used, read once at startup and carried forward into
 * `SETTINGS_DIRECTORY` (see `settingsMigration.ts`). Never written, moved or deleted.
 */
export const LEGACY_SETTINGS_DIRECTORY = 'moji-plus'
export const DESKTOP_NAME = 'moji-next.desktop'

export const REPOSITORY_URL = 'https://github.com/jvegaf/Moji'
export const RELEASES_URL = `${REPOSITORY_URL}/releases`

export const AUTHOR = {
  name: 'Jose Vega',
  profileUrl: 'https://github.com/jvegaf'
} as const

export const UPSTREAM = {
  name: 'Moji',
  author: 'Alex Ishida',
  profileUrl: 'https://github.com/alexishida',
  repositoryUrl: 'https://github.com/alexishida/Moji',
  license: 'MIT',
  /** Upstream release this build is based on; updated by `scripts/sync-upstream.sh`. */
  baseVersion: packageJson.upstreamVersion
} as const
