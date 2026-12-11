<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="src/assets/brand/logo-mark.png" />
    <source media="(prefers-color-scheme: light)" srcset="src/assets/brand/logo-mark-on-light.png" />
    <img src="src/assets/brand/logo-mark-on-light.png" alt="Moji Next" width="200" />
  </picture>
</p>

<h1 align="center">Moji Next</h1>

<p align="center"><em>In Japanese, <strong>moji</strong> (文字) means "character", "letter" or "written symbol".</em></p>

<p align="center">A lightweight, clean desktop app for opening, reading, editing, and exporting Markdown files, on macOS, Windows, and Linux.</p>

<p align="center"><strong>Current version:</strong> v1.10.0</p>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/next/screenshot-dark.png" />
    <source media="(prefers-color-scheme: light)" srcset="docs/next/screenshot-light.png" />
    <img src="docs/next/screenshot-light.png" alt="Moji Next showing the Markdown guide in preview mode, with the outline open" width="100%" />
  </picture>
</p>

<p align="center">
  <img src="build/next/installer.svg" alt="Moji Next installer" width="72" />
</p>

<p align="center">
  <strong>Download v1.10.0:</strong>
  <a href="https://github.com/jvegaf/Moji/releases/download/v1.10.0/Moji-Next.Setup.1.10.0.exe">Windows</a>
  ·
  <a href="https://github.com/jvegaf/Moji/releases/download/v1.10.0/Moji-Next-1.10.0-universal.dmg">macOS (DMG)</a>
  ·
  <a href="https://github.com/jvegaf/Moji/releases/download/v1.10.0/Moji-Next-1.10.0-x86_64.AppImage">Linux (AppImage)</a>
  ·
  <a href="https://github.com/jvegaf/Moji/releases/download/v1.10.0/Moji-Next-1.10.0-amd64.deb">Linux (DEB)</a>
  ·
  <a href="https://github.com/jvegaf/Moji/releases/download/v1.10.0/Moji-Next-1.10.0-x64.pkg.tar.zst">Linux (pacman)</a>
</p>

<p align="center">
  <a href="https://github.com/jvegaf/Moji/releases">Other downloads and earlier versions on GitHub Releases</a>
</p>

## Features

### Reading and writing

- **Preview**: sanitized Markdown with tables, task lists, footnotes, definition lists, subscript and superscript, highlight and insert marks, emoji shortcodes, KaTeX math (`$…$` and `$$…$$`), linkified URLs, syntax-highlighted code with copy buttons, and YAML front matter shown as a highlighted block.
- **Mermaid diagrams and images**: every fenced `mermaid` block renders as a diagram (flowcharts, sequence, Gantt, class, ER, state, journey). Click a diagram or image to inspect it with zoom, drag, a minimap, and PNG export.
- **Editor**: CodeMirror 6 with line numbers, undo history, wrapping, and Markdown formatting shortcuts.
- **Live preview**: a resizable split view keeps the rendered document beside the source while you edit, scrolling both panes together.
- **Outline**: a collapsible heading tree in preview and editor, which follows your reading position and can be navigated with the arrow keys.
- **Search and replace** across the visible text, with the active match and the match count.
- **Markdown guide**: a localized reference opened from the status bar, with each example's source beside its result.

### Documents and sessions

- **Tabs** for several documents, with close others, close to the right, close saved, and close all.
- **Markdown and plain text**: besides `.md` and `.markdown`, Moji Next opens `.mdown`, `.mkd`, `.mkdn`, `.markdn`, and `.mdx` as Markdown, and `.txt` files exactly as written, without Markdown formatting.
- **Session restore**: Moji Next reopens the tabs from last time, in the same order, each at the place where it was read, in the mode and layout you left.
- **Nothing lost**: new documents and unsaved changes are kept as recovery drafts between sessions; undoing every edit clears the unsaved-changes mark.
- **Changes made by other apps**: an open file changed elsewhere reloads automatically, or, when it has unsaved edits or was deleted, Moji Next asks what to do. Saving never overwrites a change made elsewhere without asking.
- **Large files** stream in and render incrementally; very large documents keep only the visible part on screen.
- **Recent files** on the Welcome screen.

### Export

- **PDF, HTML, and PNG**, with page size and orientation for PDF. Diagrams are embedded as SVG; exports can be cancelled and never leave a partial file.

### Interface

- **A native Mac interface, on every platform**: following Apple's Human Interface Guidelines, with the layout of Safari and Finder: a full-height sidebar, a single-row translucent toolbar with its controls in capsules and the document scrolling under it, Safari-style tabs shown with two or more documents, and the system font, colors, and accent color.
- **macOS**: a full menu bar with every command and its shortcut, native overlay scrollbars, and the standard About panel. Find and Replace is ⌥⌘F and leaving the editor with the keyboard is ⌃M, so ⌘H and ⌘M keep hiding and minimizing the app.
- **Windows and Linux**: the same layout, with the app menu behind a ☰ button in the top-left corner and the native window controls at the right of the toolbar.
- **Native dialogs and menus**: context menus with spelling suggestions, native alerts for unsaved and external changes, Export as a sheet over the document, and Settings in a window of its own.
- **Light and dark themes** for the whole app, following the system or chosen in Settings; exports are always light.
- **15 languages**: English (US and UK), Portuguese (Portugal and Brazil), Spanish, French, German, Italian, Dutch, Arabic, Hindi, Japanese, Chinese (Simplified and Traditional), and Russian.
- **Keyboard and accessibility**: shortcuts for every common action (listed in Settings), a visible focus ring, and support for reduced motion and increased contrast. With Vim navigation on, `Ctrl+M` (`⌃M` on macOS) moves a focus ring across the preview links: `j` and `k` step through them, `gg` and `G` go to the first and last, `Ctrl+D` and `Ctrl+U` scroll half a page and land on the link in the new view, and `Enter` opens a linked Markdown document in a new tab.

### Security

- Sandboxed renderer with context isolation, sanitized HTML, local images limited to the folders of documents you opened, and external links opened in your browser.

## Installation

Download the file for your system from the links above or from [GitHub Releases](https://github.com/jvegaf/Moji/releases/latest).

| System | File |
|---|---|
| macOS (Apple silicon and Intel) | `Moji-Next-<version>-universal.dmg` |
| Windows (x64) | `Moji-Next.Setup.<version>.exe` |
| Linux (x64) | `Moji-Next-<version>-x86_64.AppImage` or `Moji-Next-<version>-amd64.deb` |

### macOS

The app is not signed with an Apple Developer ID, so macOS blocks it the first time and may say it is damaged or cannot be checked. The app is fine.

1. Open the DMG and drag **Moji Next** into the **Applications** folder.
2. Open **Moji Next**. When macOS blocks it, close the dialog.
3. Open **System Settings > Privacy & Security**, scroll to **Security**, and click **Open Anyway** next to the message about Moji Next.
4. Confirm. macOS remembers the choice for this version.

On macOS 15 (Sequoia) and later, Control-clicking the app and choosing *Open* no longer skips the check. Instead of steps 2–4 you can clear the quarantine flag in Terminal:

```bash
xattr -dr com.apple.quarantine "/Applications/Moji Next.app"
```

### Windows

Run `Moji-Next.Setup.<version>.exe`. The installer is not signed, so Windows SmartScreen may show "Windows protected your PC": click **More info**, then **Run anyway**.

The installer is per user and needs no administrator rights. By default it installs to `%LOCALAPPDATA%\Programs\Moji Next`, and it lets you choose another folder. It adds Start menu and desktop shortcuts and associates `.md` and `.markdown` files with Moji Next.

### Linux

**AppImage** (any distribution, no installation):

```bash
chmod +x Moji-Next-<version>-x86_64.AppImage
./Moji-Next-<version>-x86_64.AppImage
```

**deb** (Debian, Ubuntu and derivatives):

```bash
sudo apt install ./Moji-Next-<version>-amd64.deb
```

The deb package installs the app to `/opt/Moji Next`, the `moji-next` command, a menu entry, and the icons.

**AUR** (Arch Linux): once the release workflow's AUR key is configured, it publishes `moji-next-bin`, which installs the same prebuilt package.

**Nix** (flake, Linux x64): the flake wraps the AppImage published in the release, so nothing is compiled and no Node or pnpm is needed. The package lives on the `next` branch, which is the ref these commands use: the default branch `main` does not carry it, and no existing tag does either:

```bash
nix profile install github:jvegaf/Moji/next
```

As a system input:

```nix
inputs.moji-next.url = "github:jvegaf/Moji/next";
# ...
environment.systemPackages = [ inputs.moji-next.packages.${pkgs.system}.default ];
```

With the overlay:

```nix
nixpkgs.overlays = [ inputs.moji-next.overlays.default ];
environment.systemPackages = [ pkgs.moji-next ];
```

The branch follows the latest commit, so pin it when reproducibility matters: `github:jvegaf/Moji/next` accepts a `flake.lock` revision, and the immutable ref `github:jvegaf/Moji/v<version>` becomes usable as soon as a release tag points at a commit that contains the flake package. No such tag exists yet: the package was added after the last release, so the first tag that carries it is the next one.

The package exists only for `x86_64-linux`, the only Linux binary the release publishes, and it installs the `moji-next` command, the menu entry, the icons and the metainfo. After a release, the only value to update in the flake is the AppImage hash.

## Updating

- **Windows**, **macOS**, and **Linux AppImage**: Moji Next checks GitHub Releases. When a newer version exists, it shows a notice with a link to the release page, where you download the new file. On macOS, drag the new app into **Applications** to replace the old one; because the app is not signed, macOS asks you to allow it again (see [macOS](#macos)).
- **Linux deb**: there is no update check. Download the new deb from GitHub Releases and install it over the current version.

Your settings are kept.

## Uninstalling

Removing the app keeps your settings and recovered drafts. To remove them as well, see [Removing settings and data](#removing-settings-and-data).

- **macOS**: quit Moji Next and move `/Applications/Moji Next.app` to the Trash.
- **Windows**: **Settings > Apps > Installed apps**, find **Moji Next**, and choose **Uninstall**. You can also run `Uninstall Moji Next.exe` from the installation folder.
- **Linux AppImage**: delete the `.AppImage` file.
- **Linux deb**: `sudo apt remove moji-next`.

### Removing settings and data

Moji Next keeps all its data in one folder per user, `moji-next`:

| System | Settings and data | Update cache |
|---|---|---|
| macOS | `~/Library/Application Support/moji-next` | none |
| Windows | `%APPDATA%\moji-next` | `%LOCALAPPDATA%\moji-next-updater` |
| Linux | `~/.config/moji-next` (and `~/.cache/moji-next`, if present) | `~/.cache/moji-next-updater` (AppImage) |

On first run, Moji Next carries the previous fork's data forward from its own `moji-plus` folder into `moji-next`. Only the settings payload moves: `settings.json`, the `drafts/` recovery store, and the flat `drafts.json` that older installs kept. The rest of the old profile is deliberately left behind, because the app rebuilds it: Chromium caches, `Cookies`, `Local Storage` and the lock files are regenerated in the new folder on the next start. The old folder is only ever read, never written, moved or deleted, and a carry-forward that fails is logged and does not block startup: the app opens with fresh settings and tries again on the next launch, until it succeeds. A retry re-copies the payload, so its cost is bounded by the size of your settings and drafts rather than the size of the whole profile.

When the whole payload is in place, the migration writes a marker file named `.settings-migration-complete` inside `moji-next`, last, and only then. That marker is the reliable sign that the carry-forward succeeded: the `moji-next` folder itself, and the `settings.json` and `drafts/` in it, are written by any normal launch, including one whose first attempt failed. If an earlier attempt was interrupted, the next launch finishes the job inside the same folder, adding what is still missing without overwriting any file you already have there. If the marker is missing, the payload has not been carried yet.

If `moji-next` is itself a symbolic link — as a dotfiles or `XDG_CONFIG_HOME` setup can leave it — the migration refuses to write through it, because it could end up writing into the old folder. It logs a warning naming that directory and retries on later launches, so such a setup never migrates on its own; replacing the link with a real directory lets it run.

The folder contains:

- `settings.json`: preferences, window size, position and maximized state, theme, language, recent files, the last folder used, the view mode and outline, and the tabs of the last session with each one's reading position.
- `drafts/`: recovery copies of untitled documents that were never saved to a file, and of unsaved changes to files.
- `drafts.json`: the flat recovery file older installs kept; present only when the migration carried one over.
- `.settings-migration-complete`: the migration's marker, written once the payload is in place (see above).
- Electron and Chromium caches (`Cache`, `GPUCache`, `Local Storage`, and others).

Once the marker exists, you can delete the old `moji-plus` folder by hand. Check for it first: `ls ~/.config/moji-next/.settings-migration-complete` on Linux, `ls ~/Library/Application\ Support/moji-next/.settings-migration-complete` on macOS, `dir "%APPDATA%\moji-next\.settings-migration-complete"` on Windows.

If that file is missing, your settings have not been carried over yet, so don't delete `moji-plus`. Nothing is gained by deleting it early, and the settings and drafts it holds would never reach `moji-next`.

> **Deleting the folder permanently removes the recovered drafts.** Save any untitled document, and any file with unsaved changes, that you want to keep before you delete it.

Quit Moji Next first, then:

**macOS**

```bash
rm -rf ~/Library/Application\ Support/moji-next
# macOS may also have created these; remove them if they exist:
rm -f ~/Library/Preferences/dev.jvegaf.mojinext.plist
rm -rf ~/Library/Saved\ Application\ State/dev.jvegaf.mojinext.savedState
rm -rf ~/Library/Caches/dev.jvegaf.mojinext
```

**Windows** (PowerShell)

```powershell
Remove-Item -Recurse -Force "$env:APPDATA\moji-next", "$env:LOCALAPPDATA\moji-next-updater" -ErrorAction SilentlyContinue
```

**Linux**

```bash
rm -rf ~/.config/moji-next ~/.cache/moji-next ~/.cache/moji-next-updater
```

## Requirements

- Node.js `^20.19.0 || >=22.12.0`
- pnpm

## Development

```bash
pnpm install
pnpm run dev
pnpm run verify
```

- `pnpm run verify` is the gate: TypeScript checks plus `scripts/check-branding.cjs`, which checks how the app is named in its texts and links.
- `pnpm test` runs the suite with Node's own test runner. It executes a TypeScript test file directly, so it needs Node 22.18 or newer: on the Node 20.19 that `engines` also allows it does not run, and `pnpm run verify` is the check there.
- `pnpm run dist`, `dist:win`, `dist:linux`, `dist:mac`: package the app into `release/`.
- GitHub Actions runs `pnpm run verify`, `pnpm test` and `pnpm run build` on Node 22.x for every push and pull request to `next` (`.github/workflows/ci.yml`), and the same workflow runs locally with `act`.
- A `vX.Y.Z` tag builds the app on Linux, Windows and macOS in `.github/workflows/release.yml`; each build publishes to a draft release, and the draft becomes public only when all three builds succeed. There is no GitHub release yet: the first run of that workflow creates it.

## History and the original Moji

Moji Next is a fork of **[Moji Plus](https://github.com/jacbmelo/Moji)**, the fork of **[Moji](https://github.com/alexishida/Moji)** created by **[Alex Ishida](https://github.com/alexishida)** and distributed under the MIT License. Almost all of its code, design, and translations come from the original application; the interface and the fork-specific document features come from Moji Plus, whose changes Moji Next keeps merging. All credit for the original application goes to its author; see [CREDITS.md](CREDITS.md).

Moji Next has its own name, version, and releases, and installs next to the original Moji without sharing settings or recovery drafts:

| | Moji | Moji Next |
|---|---|---|
| Repository | [alexishida/Moji](https://github.com/alexishida/Moji) | [jvegaf/Moji](https://github.com/jvegaf/Moji) |
| App ID | `com.alexishida.moji` | `dev.jvegaf.mojinext` |
| Settings folder | `moji` | `moji-next` |
| Updates | alexishida/Moji releases | jvegaf/Moji releases |

Because the app ID changed with the new name, an installation of the previous fork is not upgraded in place: Moji Next installs alongside it, and its settings are carried forward from the previous fork's folder on first run.

The current version is based on Moji v1.0.7. On top of it, Moji Next adds:

- An interface following Apple's Human Interface Guidelines, the same on macOS, Windows, and Linux, with a native menu bar on macOS and an app menu button on Windows and Linux.
- Native context menus, alerts, an Export sheet, and a Settings window.
- App-wide light and dark themes, and YAML front matter.
- Session and layout restore, recovery of unsaved changes to files, and per-document reading positions.
- Detection of changes made to open files by other applications.
- Plain text (`.txt`) and more Markdown extensions (`.mdown`, `.mkd`, `.mkdn`, `.markdn`, `.mdx`).
- Keyboard and accessibility improvements, and its own icon.

Every change is listed in [CHANGELOG.md](CHANGELOG.md); the original README and changelog are kept in [docs/upstream/](docs/upstream/).

### Keeping up with the original Moji

The original repository is configured as the `upstream` remote:

```bash
git remote add upstream https://github.com/alexishida/moji.git   # once
scripts/sync-upstream.sh
```

The script merges `upstream/main` into a `sync/upstream-<date>` branch, refreshes the copies in `docs/upstream/`, records the base version in `package.json` (`upstreamVersion`), and runs `pnpm run verify`. The full workflow, including how to publish a Moji Next release, is in [odd/rules/FORK.md](odd/rules/FORK.md).

The settings folder of the original Moji is `moji`, and the one of Moji Plus is `moji-plus`: removing Moji Next data never touches either of them.

## Credits and license

- Moji Next: Jose Vega, [github.com/jvegaf/Moji](https://github.com/jvegaf/Moji)
- Moji Plus: João Melo, [github.com/jacbmelo/Moji](https://github.com/jacbmelo/Moji)
- Original application: **Moji** by **Alex Ishida**, [github.com/alexishida/Moji](https://github.com/alexishida/Moji)

MIT © Alex Ishida (Moji) · MIT © João Melo (Moji Plus modifications) · MIT © Jose Vega (Moji Next modifications). See [LICENSE](LICENSE) and [CREDITS.md](CREDITS.md).
