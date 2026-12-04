import { app, BrowserWindow, dialog, ipcMain, Menu, nativeTheme, protocol, shell } from 'electron'
import { readFile, stat, writeFile } from 'node:fs/promises'
import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { randomUUID } from 'node:crypto'
import { dirname, isAbsolute, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  IPC,
  type AutoSaveDraft,
  type DocumentChangedEvent,
  type DocumentMetadata,
  type DocumentSizeProfile,
  type DocumentStreamMessage,
  type DraftAppendResult,
  type DraftPersistProblem,
  type DraftResult,
  type OpenDialogResult,
  type OpenLinkedDocumentResult,
  type OpenResult,
  type RestoredDraft,
  type Settings,
  type UpdateState,
  type WriteResult
} from './shared'
import { getSettings, updateSettings } from './settings'
import { appendDraftEdits, getDrafts, removeDraft, saveDraft } from './drafts'
import { isDraftId } from './draftStore'
import { isDraftPersistError } from './draftCapacity'
import { areDraftEditBatches } from './draftJournal'
import { assetContentType, assetPathFromUrl, authorizedAsset } from './assetPaths'
import { FileCapabilities } from './fileCapabilities'
import { isMarkdown, sanitizeDraft, sanitizeSettingsPatch, suggestedMarkdownName } from './ipcInput'
import { linkedDocumentPath, plusOpenDialogFilters, plusSaveDialogFilters } from './plusDocumentTypes'
import { cancelExport, exportDiagramPng, exportDocument } from './export'
import { benchmarkRequested, recordBenchmark } from './benchmark'
import { createUpdateController, type UpdateController } from './updater'
import { mapWithConcurrency } from './openPool'
import { readFileChunks } from './documentStream'
import { stripLeadingBom } from './documentDecoder'
import { AssetCache } from './assetCache'
import { contentHash, DocumentWatcher } from './documentWatcher'
import { beginMainMeasure, captureMainMemory, getMainPerformanceReport } from './performance'
import { APP_NAME, BRAND_NAME, DESKTOP_NAME, LEGACY_SETTINGS_DIRECTORY, SETTINGS_DIRECTORY } from './brand'
import { migrateLegacySettingsDir } from './settingsMigration'
import { systemAccentColor, watchSystemAccentColor } from './plusAppearance'
import { applyWindowDocument, sanitizeMessageBox, sanitizeWindowDocument } from './plusWindow'
import { applyPlusMenu, configureAboutPanel } from './plusMenu'
import { installEditContextMenu, popupRendererMenu, setContextMenuLabels } from './plusContextMenu'
import {
  closeSettingsWindow,
  openSettingsWindow,
  sendToOtherWindows,
  settingsWebContents,
  SETTINGS_WINDOW_CHANNELS
} from './plusSettingsWindow'

let mainWindow: BrowserWindow | null = null
/** Files an open reached main before the renderer's `onOpenDocument` listener was confirmed
 *  mounted (see IPC.rendererReady). Flushed in order once it fires. */
let pendingOpenPaths: string[] = []
/** True once the renderer's `onOpenDocument` listener is confirmed mounted (see IPC.rendererReady). */
let rendererReady = false
let forceQuit = false
let pendingQuit = false
let updateController: UpdateController | null = null
let persistWindowBoundsTimer: NodeJS.Timeout | null = null
/** True from `requestClose()` until the renderer answers `confirmClose`, or the window is gone. */
let closePending = false
const capabilities = new FileCapabilities()
const assetCache = new AssetCache(readFile)
const documentWatcher = new DocumentWatcher((event: DocumentChangedEvent) => {
  if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send(IPC.documentChanged, event)
})
const openManySessions = new Map<string, AbortController>()
const pendingOpenManySessions = new Map<string, { filePaths: string[]; sender: Electron.WebContents }>()

protocol.registerSchemesAsPrivileged([{
  scheme: 'moji-asset',
  // `corsEnabled` plus the header below is what lets a canvas draw a `moji-asset://` image and
  // still call `toDataURL`/`toBlob`: without both, Chromium treats the image as cross-origin
  // and taints the canvas, so exporting a diagram that references a local image throws
  // `SecurityError` instead of producing a PNG.
  privileges: { secure: true, standard: true, supportFetchAPI: true, corsEnabled: true }
}])

if (process.platform === 'linux') {
  app.setDesktopName(DESKTOP_NAME)
}

/**
 * macOS spells `app.name` throughout the application menu: "About …", "Hide …", "Quit …".
 * That name comes from the lowercase npm package name, so the menu would read "Quit moji".
 *
 * `app.name` also decides where `userData` lives, so renaming the app would move the
 * settings directory and orphan the preferences of everyone already running Moji, on every
 * platform. The name is corrected for display and the settings directory is pinned to the
 * one shipped builds already use. Moji Next pins its own directory (see `brand.ts`) so it
 * can be installed next to the original Moji without sharing settings or drafts.
 */
app.setName(APP_NAME)
// `--user-data-dir` is Chromium's own switch for pointing an instance at a different
// profile, and pinning the path unconditionally silently overrode it. Honouring it costs
// nothing in normal use, where the switch is absent, and it is what lets a test run
// against a throwaway profile instead of the one belonging to whoever runs it.
if (!process.argv.some((arg) => arg.startsWith('--user-data-dir='))) {
  const appDataDir = app.getPath('appData')
  // The directory this app reads was renamed, so whatever the previous release left behind is
  // carried forward once, here: `settings.ts` and `draftStore.ts` resolve their files from
  // `app.getPath('userData')` the first time they run, and every consumer expects the new path
  // to already hold the user's settings and drafts. A failure is logged and startup continues
  // with fresh settings (see `settingsMigration.ts`).
  migrateLegacySettingsDir({
    appDataDir,
    legacyName: LEGACY_SETTINGS_DIRECTORY,
    targetName: SETTINGS_DIRECTORY,
    fs: {
      existsSync,
      readdir: (path) => readdirSync(path),
      isSymbolicLink: (path) => lstatSync(path).isSymbolicLink(),
      isDirectory: (path) => statSync(path).isDirectory(),
      mkdir: (path) => mkdirSync(path),
      copyTree(source, destination) {
        // `dereference` is what keeps the copy real: the legacy directory may be a symlink (a
        // dotfiles or `XDG_CONFIG_HOME` setup), and publishing a link would make this app write
        // into the directory it is supposed to be migrating away from.
        cpSync(source, destination, {
          recursive: true,
          force: false,
          errorOnExist: true,
          dereference: true,
          preserveTimestamps: true
        })
      },
      rename: renameSync,
      remove(path) {
        rmSync(path, { recursive: true, force: true })
      },
      writeFile: (path, contents) => writeFileSync(path, contents, 'utf-8'),
      // `kill(pid, 0)` only probes: ESRCH is the one answer that means the process is gone.
      // EPERM (another user's process) still means it is running.
      isPidAlive(pid) {
        try {
          process.kill(pid, 0)
          return true
        } catch (err) {
          return (err as NodeJS.ErrnoException).code !== 'ESRCH'
        }
      }
    },
    pid: process.pid,
    log: {
      info: (message) => console.info(message),
      warn: (message) => console.warn(message)
    }
  })
  app.setPath('userData', join(appDataDir, SETTINGS_DIRECTORY))
}

const NORMAL_DOCUMENT_SIZE_LIMIT = 5 * 1024 * 1024
const LARGE_DOCUMENT_SIZE_LIMIT = 20 * 1024 * 1024
const DOCUMENT_OPEN_CONCURRENCY = 3
const SAMPLE_FILES = new Set([
  'markdown-guide.en.md',
  'markdown-guide.en-GB.md',
  'markdown-guide.pt-BR.md',
  'markdown-guide.pt-PT.md',
  'markdown-guide.es.md',
  'markdown-guide.fr.md',
  'markdown-guide.de.md',
  'markdown-guide.it.md',
  'markdown-guide.nl.md',
  'markdown-guide.ar.md',
  'markdown-guide.hi.md',
  'markdown-guide.ja.md',
  'markdown-guide.zh.md',
  'markdown-guide.zh-TW.md',
  'markdown-guide.ru.md',
])

function asString(value: unknown): string | null {
  return typeof value === 'string' ? value : null
}

function lastDialogDirectory(): string | undefined {
  const directory = getSettings().lastDialogDirectory
  return typeof directory === 'string' && directory.length > 0 ? directory : undefined
}

function rememberDialogDirectory(filePath: string): void {
  updateSettings({ lastDialogDirectory: dirname(filePath) })
}

function dialogDefaultPath(fileName: string): string {
  const directory = lastDialogDirectory()
  return directory ? join(directory, fileName) : fileName
}

function documentSizeProfile(sizeBytes: number): DocumentSizeProfile {
  if (sizeBytes <= NORMAL_DOCUMENT_SIZE_LIMIT) return 'normal'
  if (sizeBytes <= LARGE_DOCUMENT_SIZE_LIMIT) return 'large'
  return 'very-large'
}

/**
 * Grant access to a path the user chose.
 *
 * Every caller sits on a path that came from a dialog, the command line, a file
 * association or a drop — never from the renderer naming a file of its own accord.
 */
function grantDocument(documentPath: string): void {
  capabilities.grant(documentPath)
}

function registerAssetProtocol(): void {
  protocol.handle('moji-asset', async (request) => {
    const filePath = assetPathFromUrl(request.url)
    const asset = filePath ? await authorizedAsset(filePath, capabilities.directories) : null
    if (!asset) {
      return new Response('Forbidden', { status: 403 })
    }
    try {
      const bytes = await assetCache.read(asset.path, asset)
      return new Response(new Uint8Array(bytes), {
        headers: { 'content-type': assetContentType(asset.path), 'access-control-allow-origin': '*' }
      })
    } catch {
      return new Response('Not found', { status: 404 })
    }
  })
}

function filesFromArgv(argv: string[]): string[] {
  // Skip the executable (and, in dev, the script path). Collect every real .md file: a
  // multi-file selection passed to "Open with Moji" arrives as one argv, not one launch per file.
  const files: string[] = []
  for (const arg of argv.slice(1)) {
    if (arg.startsWith('-')) continue
    if (isMarkdown(arg) && existsSync(arg)) files.push(arg)
  }
  return files
}

function samplePath(sampleName: unknown): string | null {
  if (typeof sampleName !== 'string' || !SAMPLE_FILES.has(sampleName)) return null
  return join(app.getAppPath(), 'samples', sampleName)
}

async function readDocument(filePath: unknown, signal?: AbortSignal, writable = true): Promise<OpenResult> {
  if (!isMarkdown(filePath)) return { ok: false, error: 'unsupported' }
  if (signal?.aborted) return { ok: false, canceled: true }
  const finishMeasure = beginMainMeasure('document:open')
  let sizeBytes = 0
  try {
    const fileStat = await stat(filePath)
    if (!fileStat.isFile()) return { ok: false, error: 'unsupported' }
    if (signal?.aborted) return { ok: false, canceled: true }
    const content = stripLeadingBom(await readFile(filePath, { encoding: 'utf-8', signal }))
    sizeBytes = fileStat.size
    // Packaged guides (`readSample`) pass `writable: false`: their directory still needs to be
    // readable for relative images, but `IPC.save` must never be able to overwrite a file that
    // ships inside the app just because it was opened once.
    if (writable) grantDocument(filePath)
    else capabilities.grantAssetDirectory(filePath)
    void captureMainMemory('main:memory:document-open')
    return {
      ok: true,
      path: filePath,
      content,
      sizeBytes: fileStat.size,
      sizeProfile: documentSizeProfile(fileStat.size)
    }
  } catch (err) {
    if (signal?.aborted) return { ok: false, canceled: true }
    return { ok: false, error: (err as Error).message }
  } finally {
    finishMeasure({ sizeBytes })
  }
}

/** Validates a document and measures it without reading a single byte of content. */
type DocumentMetadataResult = { ok: true; metadata: DocumentMetadata; mtimeMs: number } | { ok: false; error: string }

/**
 * Validates and measures a document, keeping the reason a lookup failed.
 *
 * A missing/wrong-extension file and a share that timed out or a permission error look
 * identical if both collapse to `null`; callers that decide whether to forget a recent file
 * (the renderer) need to tell "this path is not a document" from "this document could not be
 * read right now" apart.
 */
async function resolveDocumentMetadata(filePath: unknown): Promise<DocumentMetadataResult> {
  if (!isMarkdown(filePath)) return { ok: false, error: 'unsupported' }
  try {
    const fileStat = await stat(filePath)
    if (!fileStat.isFile()) return { ok: false, error: 'unsupported' }
    return {
      ok: true,
      metadata: { path: filePath, sizeBytes: fileStat.size, sizeProfile: documentSizeProfile(fileStat.size) },
      mtimeMs: fileStat.mtimeMs
    }
  } catch (err) {
    return { ok: false, error: (err as Error).message }
  }
}

async function statDocument(filePath: unknown): Promise<DocumentMetadata | null> {
  const result = await resolveDocumentMetadata(filePath)
  return result.ok ? result.metadata : null
}

/**
 * Streams a document to the renderer as UTF-8 chunks over a `MessagePort`.
 *
 * The renderer decodes incrementally, so no step of the delivery ever holds a second full copy of
 * the document: main reads one chunk at a time and never builds the UTF-16 string that
 * `ipcRenderer.invoke` would have had to serialize.
 */
async function streamDocumentToPort(filePath: unknown, port: Electron.MessagePortMain): Promise<void> {

  const finishMeasure = beginMainMeasure('document:open-stream')
  let sizeBytes = 0
  let chunks = 0
  // The renderer may close its end mid-stream (window closed, reload). Reporting the failure must
  // never throw a second time out of an unawaited call.
  const postError = (error: string): void => {
    try {
      port.postMessage({ type: 'error', error } satisfies DocumentStreamMessage)
    } catch {
      // Port already gone; the pending read is abandoned with it.
    }
  }

  try {
    // Renderer-supplied paths never grant themselves. A user or OS open entry point must have
    // authorized this exact file before its bytes can cross the IPC boundary.
    if (!capabilities.allows(filePath)) {
      postError('forbidden')
      return
    }
    const result = await resolveDocumentMetadata(filePath)
    if (!result.ok) {
      postError(result.error)
      return
    }
    const metadata = result.metadata

    sizeBytes = metadata.sizeBytes
    port.postMessage({ type: 'meta', ...metadata } satisfies DocumentStreamMessage)
    // The bytes the renderer now holds become the version external changes are compared against.
    const hash = contentHash()
    for await (const chunk of readFileChunks(metadata.path)) {
      chunks += 1
      hash.update(new Uint8Array(chunk.buffer, 0, chunk.byteLength))
      // No transfer list: `MessagePortMain.postMessage` only accepts `MessagePortMain` entries
      // there and rejects anything else with `TypeError: Port at index 0 is not a valid port`,
      // which would abort the read on its very first chunk. The buffer is copied by the
      // structured clone instead, and released as soon as the next chunk replaces it.
      port.postMessage({ type: 'chunk', buffer: chunk.buffer, byteLength: chunk.byteLength } satisfies DocumentStreamMessage)
    }
    port.postMessage({ type: 'end' } satisfies DocumentStreamMessage)
    documentWatcher.setBaseline(metadata.path, { size: metadata.sizeBytes, mtimeMs: result.mtimeMs, hash: hash.digest('hex') })
    void captureMainMemory('main:memory:document-open')
  } catch (err) {
    postError((err as Error).message)
  } finally {
    finishMeasure({ sizeBytes, chunks })
    port.close()
  }
}

/**
 * Reads many files with bounded concurrency, streaming each result to the renderer as it
 * completes instead of waiting for the whole batch. Lets a large selection show progress and
 * be canceled mid-flight without discarding files already opened.
 */
async function runOpenManySession(sessionId: string, filePaths: string[], sender: Electron.WebContents): Promise<void> {
  const controller = new AbortController()
  openManySessions.set(sessionId, controller)
  const total = filePaths.length
  let completed = 0
  const errors: string[] = []

  const send = (channel: string, payload: unknown): void => {
    if (!sender.isDestroyed()) sender.send(channel, payload)
  }

  try {
    await mapWithConcurrency(
      filePaths,
      DOCUMENT_OPEN_CONCURRENCY,
      // Only stats every selected file. The renderer pulls each one's bytes back through the
      // same streamed `readPathStream` read a single open uses, once it sees the metadata
      // pushed below — this batch never holds document content in main at all.
      async (filePath) => {
        const result = await resolveDocumentMetadata(filePath)
        if (result.ok) grantDocument(result.metadata.path)
        return result
      },
      {
        signal: controller.signal,
        onResult: (result) => {
          completed += 1
          if (result.ok) {
            send(IPC.openManyProgress, { sessionId, completed, total, document: result.metadata })
          } else {
            errors.push(result.error)
            send(IPC.openManyProgress, { sessionId, completed, total, error: result.error })
          }
        }
      }
    )
  } finally {
    openManySessions.delete(sessionId)
    send(IPC.openManyDone, { sessionId, canceled: controller.signal.aborted, errors })
  }
}

async function openLocalPath(fileUrl: unknown): Promise<WriteResult> {
  if (typeof fileUrl !== 'string' || !fileUrl.startsWith('file:')) return { ok: false, error: 'unsupported' }

  try {
    const filePath = fileURLToPath(fileUrl)
    if (!isAbsolute(filePath)) return { ok: false, error: 'File not found.' }
    const authorizedPath = await capabilities.resolveLinkedPath(filePath)
    if (!authorizedPath) return { ok: false, error: 'forbidden' }
    const error = await shell.openPath(authorizedPath)
    return error ? { ok: false, error } : { ok: true, path: authorizedPath }
  } catch (err) {
    return { ok: false, error: (err as Error).message }
  }
}

/**
 * Moji Next: a preview link that points at another Markdown document of this workspace.
 *
 * The href comes from document content, so it is untrusted: the pure helper only names a local
 * Markdown file, and `capabilities` still decides whether that file sits inside a directory the
 * user already opened. A denial is typed and silent — no shell call, no dialog, no error log —
 * and the renderer falls back to the OS delegation it would have used anyway (see FORK.md).
 */
async function openLinkedDocument(fileUrl: unknown): Promise<OpenLinkedDocumentResult> {
  const linkedPath = typeof fileUrl === 'string' ? linkedDocumentPath(fileUrl) : null
  if (!linkedPath) return { ok: false, error: 'unsupported' }

  const authorizedPath = await capabilities.resolveLinkedPath(linkedPath)
  if (!authorizedPath) return { ok: false, error: 'forbidden' }
  // Exactly the grant a normal open makes, for this one file: `grant` records the file itself
  // and its own directory, never a parent of the directory that was already authorised.
  grantDocument(authorizedPath)
  return { ok: true, path: authorizedPath }
}

/**
 * Single funnel for every open entry point (association, CLI, dialog, drop). Only metadata is
 * pushed: the renderer pulls the bytes through `readPathStream`, so document text crosses the
 * process boundary exactly once, in one place.
 */
async function openDocument(filePath: string): Promise<void> {
  const metadata = await statDocument(filePath)
  // This funnel is only reached from the OS or a dialog, so it is where the path earns
  // the right to be streamed back when the renderer asks for its bytes.
  if (metadata) grantDocument(metadata.path)
  // A window can exist before its renderer has mounted the listener this push relies on
  // (fresh window still loading, or a second-instance file arriving mid-boot). Sending the
  // event then would be dropped on the floor, so it waits for the same signal `flushPendingOpenPaths`
  // reacts to.
  if (!mainWindow || mainWindow.isDestroyed() || !rendererReady) {
    if (metadata) pendingOpenPaths.push(filePath)
    return
  }
  if (metadata) mainWindow.webContents.send(IPC.openDocument, metadata)
}

function flushPendingOpenPaths(): void {
  rendererReady = true
  if (pendingOpenPaths.length > 0) {
    const paths = pendingOpenPaths
    pendingOpenPaths = []
    for (const path of paths) void openDocument(path)
  }
}

function revealMainWindow(): void {
  if (!mainWindow || mainWindow.isDestroyed()) return
  if (mainWindow.isMinimized()) mainWindow.restore()
  mainWindow.show()
  mainWindow.focus()
}

function openAssociatedDocument(filePath: string): void {
  if (!mainWindow || mainWindow.isDestroyed()) {
    pendingOpenPaths.push(filePath)
    if (app.isReady()) createWindow()
    return
  }

  revealMainWindow()
  void openDocument(filePath)
}

/**
 * Closes or quits without waiting on the renderer.
 *
 * The unsaved-changes guard exists to give the renderer a chance to ask the user, but a
 * renderer whose event loop is genuinely stuck — not merely awaiting the user's answer in a
 * dialog, which costs the main thread nothing while it waits — must not be able to keep the
 * app open forever. This is only reached from Chromium's own hang detector (`unresponsive`) or
 * a crashed renderer (`render-process-gone`), never from a timer racing the user's decision.
 * This is the same path `confirmClose(true)` takes.
 */
function forceCloseOrQuit(): void {
  if (!mainWindow) return
  forceQuit = true
  if (pendingQuit) {
    pendingQuit = false
    app.quit()
  } else {
    mainWindow.close()
  }
}

function requestClose(): void {
  if (closePending) return
  closePending = true
  mainWindow?.webContents.send(IPC.requestClose)
}

/** Quit the whole app, not just the window. On macOS closing the last window keeps the app alive. */
function requestQuit(): void {
  if (!mainWindow) {
    forceQuit = true
    app.quit()
    return
  }
  pendingQuit = true
  requestClose()
}

/**
 * macOS routes clipboard and window shortcuts through the application menu: with no
 * menu installed, Cmd+C/V/X/A never reach the renderer. Windows and Linux keep no menu
 * at all, since every action lives in the in-app top bar.
 */
function installApplicationMenu(): void {
  if (process.platform !== 'darwin') {
    Menu.setApplicationMenu(null)
    return
  }

  Menu.setApplicationMenu(
    Menu.buildFromTemplate([
      {
        label: app.name,
        submenu: [
          { role: 'about' },
          { type: 'separator' },
          { role: 'services' },
          { type: 'separator' },
          { role: 'hide' },
          { role: 'hideOthers' },
          { role: 'unhide' },
          { type: 'separator' },
          // Custom quit so the unsaved-changes guard runs before the app exits.
          { label: `Quit ${app.name}`, accelerator: 'Command+Q', click: () => requestQuit() }
        ]
      },
      {
        label: 'Edit',
        submenu: [
          { role: 'undo' },
          { role: 'redo' },
          { type: 'separator' },
          { role: 'cut' },
          { role: 'copy' },
          { role: 'paste' },
          { role: 'pasteAndMatchStyle' },
          { role: 'delete' },
          // The renderer scopes Select All to the document instead of the whole window.
          { label: 'Select All', accelerator: 'Command+A', click: () => mainWindow?.webContents.send(IPC.selectAll) },
          { type: 'separator' },
          { label: 'Speech', submenu: [{ role: 'startSpeaking' }, { role: 'stopSpeaking' }] }
        ]
      },
      // No default Miniaturize here: its Command+M would fight the editor's own "exit editor
      // focus" binding (`Mod-m` in Editor.tsx), which the settings screen advertises. The
      // window's yellow traffic light still minimizes without a menu item for it.
      {
        label: 'Window',
        submenu: [
          { role: 'zoom' },
          { type: 'separator' },
          { role: 'front' }
        ]
      }
    ])
  )
}

function unavailableUpdateState(): UpdateState {
  return { status: 'unsupported', currentVersion: app.getVersion() }
}

function initializeUpdater(): void {
  updateController = createUpdateController((state) => {
    if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send(IPC.updateState, state)
  })

  // Let renderer finish loading before network check; current state remains queryable over IPC.
  setTimeout(() => {
    void updateController?.check()
  }, 3000)
}

function windowOptionsFromSettings(): Pick<Electron.BrowserWindowConstructorOptions, 'height' | 'width' | 'x' | 'y'> {
  const bounds = getSettings().windowBounds
  if (!bounds) return { width: 1000, height: 760 }
  return {
    x: bounds.x,
    y: bounds.y,
    width: bounds.width,
    height: bounds.height
  }
}

function persistWindowBounds(win: BrowserWindow): void {
  if (win.isDestroyed() || win.isMinimized() || win.isFullScreen()) return
  // Normal bounds even when maximized, so un-maximizing after a restart returns to the right size.
  updateSettings({ windowBounds: win.getNormalBounds(), windowMaximized: win.isMaximized() })
}

function schedulePersistWindowBounds(win: BrowserWindow): void {
  if (persistWindowBoundsTimer) clearTimeout(persistWindowBoundsTimer)
  persistWindowBoundsTimer = setTimeout(() => {
    persistWindowBoundsTimer = null
    persistWindowBounds(win)
  }, 400)
}

/**
 * Accept IPC only from this application's own top-level frame.
 *
 * Without this every handler answers whoever calls it. A subframe or a page that ended up
 * somewhere unexpected would reach the same file APIs as the app itself, so the sender is
 * checked once, centrally, rather than being assumed by twenty handlers.
 */
function isTrustedSender(event: Electron.IpcMainInvokeEvent | Electron.IpcMainEvent, channel = ''): boolean {
  // Moji Next: the Settings window reaches only the settings channels (plusSettingsWindow.ts).
  const fromSettings = event.sender === settingsWebContents() && SETTINGS_WINDOW_CHANNELS.has(channel)
  if (!fromSettings && (!mainWindow || mainWindow.isDestroyed())) return false
  if (!fromSettings && event.sender !== mainWindow?.webContents) return false
  // Top frame only: a nested frame never legitimately drives the app.
  return event.senderFrame === null || event.senderFrame === event.sender.mainFrame
}

/** `ipcMain.handle`, refusing anything that did not come from the app window. */
function handleFromRenderer(
  channel: string,
  listener: (event: Electron.IpcMainInvokeEvent, ...args: never[]) => unknown
): void {
  ipcMain.handle(channel, (event, ...args) => {
    if (!isTrustedSender(event, channel)) throw new Error('forbidden')
    return (listener as (event: Electron.IpcMainInvokeEvent, ...args: unknown[]) => unknown)(event, ...args)
  })
}

/** `ipcMain.on`, refusing anything that did not come from the app window. */
function onFromRenderer(
  channel: string,
  listener: (event: Electron.IpcMainEvent, ...args: never[]) => void
): void {
  ipcMain.on(channel, (event, ...args) => {
    if (!isTrustedSender(event, channel)) return
    ;(listener as (event: Electron.IpcMainEvent, ...args: unknown[]) => void)(event, ...args)
  })
}

function createWindow(): void {
  // `forceQuit` is what lets an approved close through the guard. On Windows and Linux the
  // process ends with the window, so it never outlives its purpose. On macOS the app stays
  // alive, so a window opened afterwards would inherit the raised flag and close without
  // ever asking about unsaved changes. Every new window starts with the guard armed.
  forceQuit = false
  pendingQuit = false
  rendererReady = false
  closePending = false

  // Paths in persisted recent history and the last session came from earlier user-authorized
  // opens. Restore them before the renderer can request their bytes.
  const { recentFiles, session } = getSettings()
  for (const filePath of recentFiles) {
    if (isMarkdown(filePath)) grantDocument(filePath)
  }
  for (const entry of session?.documents ?? []) {
    if (isMarkdown(entry.path)) grantDocument(entry.path)
  }

  // `themeSource` drives `prefers-color-scheme` in the renderer and native controls, so the
  // first paint already uses the persisted appearance.
  nativeTheme.themeSource = getSettings().appearance

  const iconPath = app.isPackaged ? join(process.resourcesPath, 'icon.png') : join(app.getAppPath(), 'build', 'plus', 'icon.png')
  mainWindow = new BrowserWindow({
    ...windowOptionsFromSettings(),
    minWidth: 640,
    minHeight: 480,
    show: false,
    icon: existsSync(iconPath) ? iconPath : undefined,
    backgroundColor: windowBackgroundColor(),
    autoHideMenuBar: true,
    // No native title bar: the top bar fills that area and keeps the OS window controls.
    // macOS draws its traffic lights over the top-left corner; Windows and Linux get a native
    // controls overlay on the top-right, painted with the chrome colors of the resolved theme.
    titleBarStyle: 'hidden',
    // Moji Next: the macOS toolbar is a single 52px row over a sidebar material (see FORK.md).
    ...(process.platform === 'darwin'
      ? { trafficLightPosition: { x: 20, y: 19 }, vibrancy: 'sidebar' as const, visualEffectState: 'followWindow' as const }
      : { titleBarOverlay: titleBarOverlay() }),
    webPreferences: {
      preload: join(__dirname, '../preload/preload.js'),
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
      webSecurity: true
    }
  })

  installEditContextMenu(mainWindow)

  mainWindow.once('ready-to-show', () => {
    mainWindow?.setMenuBarVisibility(false)
    if (getSettings().windowMaximized) mainWindow?.maximize()
    revealMainWindow()
    // Any file still pending is delivered once the renderer confirms its listener is mounted
    // (`IPC.rendererReady`), not here: first paint does not guarantee `onOpenDocument` is wired up yet.
    if (benchmarkRequested()) {
      void recordBenchmark(mainWindow as BrowserWindow, openDocument)
        .then(() => app.quit())
        .catch((error: Error) => { console.error('Benchmark failed:', error); app.exit(1) })
    }
  })

  const sendFullscreen = (): void => {
    if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send(IPC.fullscreenChanged, mainWindow.isFullScreen())
  }
  mainWindow.on('enter-full-screen', sendFullscreen)
  mainWindow.on('leave-full-screen', sendFullscreen)
  mainWindow.on('enter-html-full-screen', sendFullscreen)
  mainWindow.on('leave-html-full-screen', sendFullscreen)

  // Open external links in the OS browser, never in-app.
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('http:') || url.startsWith('https:')) void shell.openExternal(url)
    return { action: 'deny' }
  })

  mainWindow.webContents.on('will-navigate', (event, url) => {
    event.preventDefault()
    if (url.startsWith('http:') || url.startsWith('https:')) void shell.openExternal(url)
    else if (url.startsWith('file:')) void openLocalPath(url)
  })

  // Close guard: ask the renderer before closing when there are unsaved edits.
  mainWindow.on('close', (e) => {
    persistWindowBounds(mainWindow as BrowserWindow)
    if (forceQuit) return
    e.preventDefault()
    requestClose()
  })

  // `fs.watch` can miss changes (network shares, sleep); coming back to the app re-checks.
  mainWindow.on('focus', () => {
    void documentWatcher.checkAll()
  })

  mainWindow.on('resize', () => {
    if (mainWindow) schedulePersistWindowBounds(mainWindow)
  })

  mainWindow.on('move', () => {
    if (mainWindow) schedulePersistWindowBounds(mainWindow)
  })

  mainWindow.on('maximize', () => {
    if (mainWindow) schedulePersistWindowBounds(mainWindow)
  })

  mainWindow.on('unmaximize', () => {
    if (mainWindow) schedulePersistWindowBounds(mainWindow)
  })

  mainWindow.on('closed', () => {
    closeSettingsWindow()
    if (persistWindowBoundsTimer) {
      clearTimeout(persistWindowBoundsTimer)
      persistWindowBoundsTimer = null
    }
    closePending = false
    pendingOpenManySessions.clear()
    documentWatcher.close()
    mainWindow = null
  })

  // Chromium's own hang detector: fires only when the renderer's main thread stops responding
  // to input, never while it is merely awaiting the user's answer in a dialog. A renderer stuck
  // like this can never answer `requestClose`, so a close or quit already in flight is forced
  // through instead of leaving the app stuck open.
  mainWindow.webContents.on('unresponsive', () => {
    if (closePending || pendingQuit) forceCloseOrQuit()
  })

  // A crashed renderer mid-close can never answer `requestClose` either, so finish the close
  // it was already asked to make. Outside of a close/quit in flight, a crash is not this guard's
  // job to paper over: reload instead of silently discarding the window and any other open tabs.
  mainWindow.webContents.on('render-process-gone', (_event, details) => {
    if (closePending || pendingQuit) {
      forceCloseOrQuit()
      return
    }
    if (!mainWindow || mainWindow.isDestroyed()) return

    // A renderer that never launches or failed signature verification will only crash again
    // after a reload, so this is the one place a reload loop is worse than stopping.
    if (details.reason === 'launch-failed' || details.reason === 'integrity-failure') {
      dialog.showErrorBox(
        `${BRAND_NAME} could not start`,
        `The window failed to load (${details.reason}). The app will quit.`
      )
      app.exit(1)
      return
    }

    // A transient crash (OOM, GPU, ...) reloads the window. Recovery drafts are restored from
    // disk, but edits to on-disk documents that only existed in the renderer's memory are gone —
    // the user should be told rather than finding an empty, silently-reset workspace.
    rendererReady = false
    mainWindow.reload()
    void dialog.showMessageBox(mainWindow, {
      type: 'warning',
      message: `${BRAND_NAME} recovered after a crash.`,
      detail: getSettings().autoSave
        ? 'The window was reloaded. Untitled documents and unsaved changes already kept as recovery drafts were restored; edits made in the last moments before the crash may be missing.'
        : 'The window was reloaded. Any changes you had not saved to files on disk were lost.'
    })
  })

  if (process.env['ELECTRON_RENDERER_URL']) {
    void mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'])
    mainWindow.webContents.openDevTools()
  } else {
    void mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

// Moji Next: shared by the Settings window (plusSettingsWindow.ts).
function preloadPath(): string {
  return join(__dirname, '../preload/preload.js')
}

function appIconPath(): string | undefined {
  const iconPath = app.isPackaged ? join(process.resourcesPath, 'icon.png') : join(app.getAppPath(), 'build', 'plus', 'icon.png')
  return existsSync(iconPath) ? iconPath : undefined
}

function loadRenderer(win: BrowserWindow, hash: string): void {
  if (process.env['ELECTRON_RENDERER_URL']) void win.loadURL(`${process.env['ELECTRON_RENDERER_URL']}#${hash}`)
  else void win.loadFile(join(__dirname, '../renderer/index.html'), { hash })
}

/**
 * Describes a failed draft write to the renderer.
 *
 * A refusal for memory or disk carries its measurements so the renderer can name what is missing;
 * anything else keeps travelling as its message. Either way the draft in the editor is untouched,
 * so the renderer can retry after the user frees space.
 */
function draftFailure(err: unknown): { error: string; problem?: DraftPersistProblem } {
  const error = (err as Error).message
  return isDraftPersistError(err) ? { error, problem: err.problem } : { error }
}

/** Matches `--bg` of the resolved theme so resizes and reloads never flash the other palette. */
function windowBackgroundColor(): string {
  // Moji Next: transparent so the vibrancy material shows through the chrome on macOS.
  if (process.platform === 'darwin') return '#00000000'
  return nativeTheme.shouldUseDarkColors ? '#1e1e1e' : '#ffffff'
}

/** Windows/Linux window controls overlay: `--chrome-bg` and `--text-muted` of the resolved theme. */
function titleBarOverlay(): { color: string; symbolColor: string; height: number } {
  // Moji Next: as tall as the single-row toolbar, on the content background it sits on.
  return nativeTheme.shouldUseDarkColors
    ? { color: '#1e1e1e', symbolColor: '#c8c8c8', height: 52 }
    : { color: '#ffffff', symbolColor: '#5c5c5c', height: 52 }
}

/**
 * Records what this app just wrote as the known version of `filePath`, so the watcher event
 * the write itself triggers is recognised as ours and a later save does not see a conflict.
 */
async function rememberWrittenDocument(filePath: string, content: string): Promise<void> {
  try {
    const fileStat = await stat(filePath)
    documentWatcher.setBaseline(filePath, {
      size: fileStat.size,
      mtimeMs: fileStat.mtimeMs,
      hash: contentHash().update(content, 'utf-8').digest('hex')
    })
  } catch {
    // The write succeeded; without a snapshot the next change is simply compared by content.
  }
}

/** True when saving would overwrite a change another application made since the file was read. */
async function saveWouldOverwriteExternalChange(filePath: string): Promise<boolean> {
  try {
    return await documentWatcher.diverged(filePath)
  } catch {
    // Unreadable right now: let the write itself report the problem.
    return false
  }
}

/**
 * Prepares a stored draft for the renderer at startup.
 *
 * A file draft's path was granted when the user first opened it, so it is granted again. The
 * file's current bytes decide two things: whether the text the edits started from is still on
 * disk (then it is handed back as `savedContent`, so undoing every edit reads as clean again),
 * and what the watcher compares against. When the file changed while the app was closed, the
 * watcher keeps the old hash, so it reports the change and a save asks before overwriting it.
 */
async function restoreDraft(draft: AutoSaveDraft): Promise<RestoredDraft> {
  if (draft.path === undefined || !isMarkdown(draft.path)) return draft
  grantDocument(draft.path)
  if (draft.baseHash === undefined) return { ...draft, savedContent: null }
  try {
    const fileStat = await stat(draft.path)
    const bytes = await readFile(draft.path)
    const hash = contentHash().update(bytes).digest('hex')
    if (fileStat.isFile() && hash === draft.baseHash) {
      documentWatcher.setBaseline(draft.path, { size: fileStat.size, mtimeMs: fileStat.mtimeMs, hash })
      return { ...draft, savedContent: stripLeadingBom(bytes.toString('utf-8')) }
    }
  } catch {
    // Gone or unreadable: the watcher reports it once the document is watched.
  }
  // Size and mtime that never match force the watcher to compare by content.
  documentWatcher.setBaseline(draft.path, { size: -1, mtimeMs: -1, hash: draft.baseHash })
  return { ...draft, savedContent: null }
}

function registerIpc(): void {
  handleFromRenderer(IPC.getSettings, (): Settings => getSettings())
  handleFromRenderer(IPC.getAccentColor, (): string | null => systemAccentColor())
  onFromRenderer(IPC.setWindowDocument, (_e, value: unknown) => {
    const doc = sanitizeWindowDocument(value)
    if (doc && mainWindow && !mainWindow.isDestroyed()) applyWindowDocument(mainWindow, doc, (path) => capabilities.allows(path))
  })
  onFromRenderer(IPC.setMenu, (_e, value: unknown) => applyPlusMenu(value, mainWindow, IPC.menuCommand, { quit: requestQuit }))
  onFromRenderer(IPC.setContextMenuLabels, (_e, value: unknown) => setContextMenuLabels(value))
  handleFromRenderer(IPC.showMessageBox, async (_e, value: unknown): Promise<number> => {
    const box = sanitizeMessageBox(value)
    if (!box || !mainWindow || mainWindow.isDestroyed()) return box?.cancelId ?? 0
    return (await dialog.showMessageBox(mainWindow, { ...box, noLink: true })).response
  })
  handleFromRenderer(IPC.showContextMenu, (_e, value: unknown, position: unknown) => (mainWindow ? popupRendererMenu(value, mainWindow, position) : null))

  for (const channel of [IPC.getSettings, IPC.setSettings, IPC.getAccentColor]) {
    SETTINGS_WINDOW_CHANNELS.add(channel)
  }
  onFromRenderer(IPC.openSettingsWindow, () => openSettingsWindow({ preload: preloadPath(), icon: appIconPath(), load: (win) => loadRenderer(win, 'settings') }))

  handleFromRenderer(IPC.setSettings, (_e, value: unknown): Settings => {
    const patch = sanitizeSettingsPatch(value)
    if (patch.recentFiles) patch.recentFiles = patch.recentFiles.filter((filePath) => capabilities.allows(filePath))
    if (patch.session) {
      // A path the user never opened is dropped; the tab's draft, if any, still counts.
      const documents = patch.session.documents
        .map((entry) => (entry.path === undefined || capabilities.allows(entry.path) ? entry : { draftId: entry.draftId, scrollLine: entry.scrollLine }))
        .filter((entry) => entry.path !== undefined || entry.draftId !== undefined)
      patch.session = { documents, activeIndex: Math.min(patch.session.activeIndex, Math.max(0, documents.length - 1)) }
    }
    const next = updateSettings(patch)
    if (nativeTheme.themeSource !== next.appearance) nativeTheme.themeSource = next.appearance
    sendToOtherWindows(_e.sender, IPC.settingsChanged, next)
    return next
  })

  handleFromRenderer(IPC.getDrafts, async (): Promise<RestoredDraft[]> => {
    const drafts = await getDrafts()
    return Promise.all(drafts.map(restoreDraft))
  })

  handleFromRenderer(IPC.saveDraft, async (_e, value: unknown): Promise<DraftResult> => {
    const draft = sanitizeDraft(value)
    if (!draft) return { ok: false, error: 'invalid-draft' }
    if (draft.path !== undefined) {
      // Only a file the user opened can carry edits that are reopened with it later.
      if (!capabilities.allows(draft.path)) return { ok: false, error: 'forbidden' }
      const baseHash = documentWatcher.baselineHash(draft.path)
      if (baseHash !== undefined) draft.baseHash = baseHash
    }
    try {
      await saveDraft(draft)
      return { ok: true }
    } catch (err) {
      return { ok: false, ...draftFailure(err) }
    }
  })

  handleFromRenderer(
    IPC.appendDraftEdits,
    async (_e, id: unknown, batches: unknown, expectedLength: unknown): Promise<DraftAppendResult> => {
      if (!isDraftId(id) || !areDraftEditBatches(batches)) return { ok: false, reason: 'error', error: 'invalid-draft' }
      if (typeof expectedLength !== 'number' || !Number.isInteger(expectedLength) || expectedLength < 0) {
        return { ok: false, reason: 'error', error: 'invalid-draft' }
      }
      try {
        const outcome = await appendDraftEdits(id, batches, expectedLength)
        if (outcome === 'out-of-sync' || outcome === 'unknown-draft') return { ok: false, reason: outcome }
        return { ok: true }
      } catch (err) {
        return { ok: false, reason: 'error', ...draftFailure(err) }
      }
    }
  )

  handleFromRenderer(IPC.removeDraft, async (_e, value: unknown): Promise<DraftResult> => {
    if (!isDraftId(value)) return { ok: false, error: 'invalid-draft' }
    try {
      await removeDraft(value)
      return { ok: true }
    } catch (err) {
      return { ok: false, error: (err as Error).message }
    }
  })

  handleFromRenderer(IPC.openDialog, async (event): Promise<OpenDialogResult> => {
    const options: Electron.OpenDialogOptions = {
      properties: ['openFile', 'multiSelections'],
      filters: plusOpenDialogFilters(),
      defaultPath: lastDialogDirectory()
    }
    const { canceled, filePaths } = mainWindow
      ? await dialog.showOpenDialog(mainWindow, options)
      : await dialog.showOpenDialog(options)
    if (canceled || filePaths.length === 0) return { ok: false, canceled: true }
    rememberDialogDirectory(filePaths[0])
    const sessionId = randomUUID()
    // Renderer registers its local session after this invoke resolves, then explicitly starts
    // the work. Starting here can send progress before that registration and silently lose files.
    pendingOpenManySessions.set(sessionId, { filePaths, sender: event.sender })
    return { ok: true, sessionId, total: filePaths.length }
  })

  handleFromRenderer(IPC.startOpenMany, (event, sessionId: unknown): void => {
    if (typeof sessionId !== 'string') return
    const pending = pendingOpenManySessions.get(sessionId)
    if (!pending || pending.sender !== event.sender) return
    pendingOpenManySessions.delete(sessionId)
    void runOpenManySession(sessionId, pending.filePaths, event.sender)
  })

  handleFromRenderer(IPC.cancelOpenMany, (_e, sessionId: unknown): void => {
    if (typeof sessionId !== 'string') return
    pendingOpenManySessions.delete(sessionId)
    openManySessions.get(sessionId)?.abort()
  })

  handleFromRenderer(IPC.authorizeDroppedPath, async (_e, filePath: unknown): Promise<string> => {
    const metadata = await statDocument(filePath)
    if (!metadata) return ''
    grantDocument(metadata.path)
    return metadata.path
  })

  onFromRenderer(IPC.readPathStream, (event, filePath: unknown): void => {
    const [port] = event.ports
    if (!port) return
    void streamDocumentToPort(filePath, port)
  })

  onFromRenderer(IPC.rendererReady, (): void => flushPendingOpenPaths())

  onFromRenderer(IPC.requestQuit, (): void => requestQuit())

  onFromRenderer(IPC.watchDocuments, (_e, paths: unknown): void => {
    if (!Array.isArray(paths)) return
    // Only documents the user opened or saved; packaged guides are never granted, so never watched.
    documentWatcher.watch(paths.filter((path): path is string => typeof path === 'string' && capabilities.allows(path)))
  })

  handleFromRenderer(IPC.openLocalPath, (_e, fileUrl: unknown): Promise<WriteResult> => openLocalPath(fileUrl))

  handleFromRenderer(IPC.openLinkedDocument, (_e, fileUrl: unknown): Promise<OpenLinkedDocumentResult> => openLinkedDocument(fileUrl))

  handleFromRenderer(IPC.readSample, (_e, name: unknown): Promise<OpenResult> => {
    const path = samplePath(name)
    return path ? readDocument(path, undefined, false) : Promise.resolve({ ok: false, error: 'unsupported' })
  })

  handleFromRenderer(IPC.save, async (_e, filePath: unknown, content: unknown, options: unknown): Promise<WriteResult> => {
    const path = asString(filePath)
    if (!path || !isMarkdown(path) || typeof content !== 'string') return { ok: false, error: 'unsupported' }
    // A Markdown extension is not authorisation. Only a file the user opened or chose in
    // the save dialog can be written to.
    if (!capabilities.allows(path)) return { ok: false, error: 'forbidden' }
    const overwrite = typeof options === 'object' && options !== null && (options as { overwrite?: unknown }).overwrite === true
    // Another application changed the file since it was read: never overwrite that silently.
    if (!overwrite && await saveWouldOverwriteExternalChange(path)) return { ok: false, error: 'conflict' }
    try {
      await writeFile(path, content, 'utf-8')
      await rememberWrittenDocument(path, content)
      rememberDialogDirectory(path)
      return { ok: true, path }
    } catch (err) {
      return { ok: false, error: (err as Error).message }
    }
  })

  handleFromRenderer(IPC.saveAs, async (_e, content: unknown, suggestedName?: unknown): Promise<WriteResult> => {
    if (typeof content !== 'string') return { ok: false, error: 'unsupported' }
    const fileName = suggestedMarkdownName(suggestedName)
    const options: Electron.SaveDialogOptions = {
      defaultPath: dialogDefaultPath(fileName),
      filters: plusSaveDialogFilters(fileName)
    }
    const { canceled, filePath } = mainWindow
      ? await dialog.showSaveDialog(mainWindow, options)
      : await dialog.showSaveDialog(options)
    if (canceled || !filePath) return { ok: false, canceled: true }
    rememberDialogDirectory(filePath)
    grantDocument(filePath)
    try {
      await writeFile(filePath, content, 'utf-8')
      await rememberWrittenDocument(filePath, content)
      return { ok: true, path: filePath }
    } catch (err) {
      return { ok: false, error: (err as Error).message }
    }
  })

  handleFromRenderer(IPC.export, (event, request: unknown): Promise<WriteResult> =>
    exportDocument(request, (progress) => {
      if (!event.sender.isDestroyed()) event.sender.send(IPC.exportProgress, progress)
    }, BrowserWindow.fromWebContents(event.sender) ?? undefined)
  )
  handleFromRenderer(IPC.cancelExport, (): void => cancelExport())
  handleFromRenderer(IPC.exportDiagramPng, (event, request: unknown): Promise<WriteResult> =>
    exportDiagramPng(request, BrowserWindow.fromWebContents(event.sender) ?? undefined)
  )

  handleFromRenderer(IPC.getUpdateState, (): UpdateState => updateController?.getState() ?? unavailableUpdateState())

  handleFromRenderer(IPC.getPerformanceReport, () => getMainPerformanceReport())

  handleFromRenderer(
    IPC.checkForUpdate,
    (): Promise<UpdateState> => updateController?.check() ?? Promise.resolve(unavailableUpdateState())
  )

  handleFromRenderer(IPC.confirmClose, (_e, shouldClose: unknown): void => {
    // The renderer answered, so the force-close guard no longer needs to fire.
    closePending = false
    if (shouldClose === true && mainWindow) {
      forceQuit = true
      if (pendingQuit) {
        pendingQuit = false
        app.quit()
      } else {
        mainWindow.close()
      }
    } else if (shouldClose === false) {
      pendingQuit = false
    }
  })
}

// --- App lifecycle ---------------------------------------------------------

const gotLock = app.requestSingleInstanceLock()
if (!gotLock) {
  app.quit()
} else {
  app.on('second-instance', (_e, argv) => {
    const files = filesFromArgv(argv)
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore()
      mainWindow.focus()
    }
    for (const file of files) void openDocument(file)
  })

  // macOS / Linux file association via open-file event.
  app.on('open-file', (e, filePath) => {
    e.preventDefault()
    openAssociatedDocument(filePath)
  })

  // Dock "Quit" and Cmd+Q must pass through the unsaved-changes guard like any other exit.
  app.on('before-quit', (e) => {
    if (forceQuit || !mainWindow) return
    e.preventDefault()
    requestQuit()
  })

  app.whenReady().then(() => {
    pendingOpenPaths.push(...filesFromArgv(process.argv))
    registerAssetProtocol()
    registerIpc()
    installApplicationMenu()
    if (process.platform === 'darwin') configureAboutPanel()
    createWindow()
    initializeUpdater()

    nativeTheme.on('updated', () => {
      mainWindow?.setBackgroundColor(windowBackgroundColor())
      if (process.platform !== 'darwin') mainWindow?.setTitleBarOverlay(titleBarOverlay())
    })
    watchSystemAccentColor((color) => sendToOtherWindows(null, IPC.accentColorChanged, color))

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow()
    })
  })

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit()
  })
}
