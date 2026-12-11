# Changelog

All notable changes to Moji Next are documented in this file. Each release names the version of the original [Moji](https://github.com/alexishida/Moji) it is based on; the original changelog is kept in [docs/upstream/CHANGELOG.md](docs/upstream/CHANGELOG.md).

Format based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [Unreleased]

## [1.10.0] - 2026-12-11 — based on Moji 1.0.7

### Added

- A plain left click on a link to another Markdown document in the preview opens that document in a new tab in normal mode, instead of handing it to the system; a click with Ctrl, Cmd, Shift or Alt keeps the usual delegation.
- Nix installation from the flake: `packages.x86_64-linux.default` (alias `moji-next`), `apps.x86_64-linux.default` and `overlays.default` wrap the AppImage published in the release, so `nix profile install github:jvegaf/Moji/next` and the system-input and overlay forms install the app without compiling anything. The ref is the `next` branch because the default branch `main` and the existing tags predate the package; the immutable tag form becomes usable with the first release tag that contains it. The version comes from `package.json` and the package exists only for `x86_64-linux`, the only Linux binary the release publishes; the `nix develop` shell is unchanged.

## [1.9.1] - 2026-12-04 — based on Moji 1.0.7

### Added

- Continuous integration on GitHub Actions: every push and pull request to `next` runs the type and brand checks, the test suite and the build on Node 22.x with pnpm 11.
- Releases are built from a `vX.Y.Z` tag on Linux, Windows and macOS, and the GitHub release only becomes public when the three builds succeed, so a broken artifact never reaches the update check.
- Merging a version bump now releases it: once CI is green on `next`, a workflow tags that commit with the version in `package.json` and starts the release, and the tag is skipped when it already exists.
- An AUR package, `moji-next-bin`, built from the published Linux package and its metainfo and published by the release workflow when the AUR key is configured.
- A Nix development shell (`nix develop`) with Node, pnpm, `just` and git, for working on Linux and macOS without installing the toolchain on the system. It is a development environment only, not a hermetic build.

### Fixed

- The Arch package no longer asks for `http-parser` or `libappindicator-gtk3`, which no Arch repository provides, so the published `.pkg.tar.zst` installs again. The dependency list is now the one the payload really links.
- The Arch package (`pacman`) now builds on the release runner. `fpm` needs `bsdtar`, which Ubuntu does not ship, so the Linux job installs `libarchive-tools` before packaging.
- The workflows move `actions/checkout`, `actions/setup-node` and `pnpm/action-setup` to the majors that declare `node24`, since `@v4` targeted the deprecated `node20`.

## [1.8.0] - 2026-11-27 — based on Moji 1.0.7

### Added

- Vim link navigation (`Ctrl+M`, `⌃M` on macOS): a focus ring moves across the links in the preview with `j`/`k`, `gg`/`G` and `Ctrl+D`/`Ctrl+U`, and `Enter` opens a linked Markdown document in a new tab while other targets keep the usual delegation to the system.

## [1.7.0] - 2026-11-25 — based on Moji 1.0.7

### Added

- Command palette (`Ctrl+P` / `Cmd+P`) with a modal search box near the top of the window. It filters as you type and includes menu commands and user-facing settings; settings toggles apply directly, and multi-value settings open a drill-in selection.

## [1.5.2] - 2026-10-19 — based on Moji 1.0.7

### Added

- Plain text files (`.txt`) open in Moji+ and are shown exactly as written, in a monospaced font, without Markdown formatting or an outline. Save As keeps the `.txt` extension.
- More Markdown extensions open as Markdown: `.mdown`, `.mkd`, `.mkdn`, `.markdn`, and `.mdx`.
- On macOS and Linux, these files list Moji+ under Open With without making it their default app.

### Fixed

- Windows: installing an update or uninstalling no longer fails with "Moji Plus cannot be closed" on PCs whose policies block programs in the temporary folder. The installer now looks for the app by its process name instead of any program inside its folder, which caught the uninstaller itself. It takes effect from the update after the one that brings this fix, since an update runs the uninstaller of the version already installed.
- Ticking a task list checkbox in the preview now updates the document, so the change can be saved and undone. Before, the box changed on screen only.

## [1.5.1] - 2026-10-16 — based on Moji 1.0.7

### Fixed

- Moji+ 1.5.0 crashed at launch on macOS. The menu bar shows the app name as Moji Plus again until the brand spelling can be used there safely.

## [1.5.0] - 2026-10-16 — based on Moji 1.0.7

### Changed

- Buttons are capsules, as in macOS 26: the default action in the accent color, the others on a grey fill.
- Export has a capsule of its own in the toolbar, apart from the view options.
- The toolbar opens with a capsule of document actions before the title: New (a plus sign), Close and Save (a checkmark, the HIG's standard icon for Save), which is only enabled when there are changes to save. Close is there only with a single document, while the tab bar is hidden; with more documents each tab has its own.
- The close button of a tab is larger, as in Safari.
- The unsaved-changes mark on a tab is a small round dot in the accent color.
- Save is only enabled, in the menu and with ⌘S (Ctrl+S), when the document has changes to save; Save As stays available.
- The sidebar button sits on the top-right of the sidebar, as in Finder and Safari, and slides next to the window controls when the sidebar is hidden.

### Added

- Front matter is shown as a properties panel at the top of the document instead of a YAML code block: one row per key, lists as tags, links you can click and dates in short form, the same in the HTML, PDF and PNG exports. Front matter that is not a list of keys stays as YAML.
- A setting to always show the tab bar, even with a single document (off by default).

### Fixed

- On macOS the app menu, the Dock and Launchpad show the name as Moji+, like the rest of the app.

## [1.4.0] - 2026-10-15 — based on Moji 1.0.7

### Changed

- Saving a new document suggests a file name based on its content: a slug of the front matter title, the first heading or the first line (for example `# Relatório de Março` suggests `relatorio-de-marco.md`) instead of “Untitled.md”.
- The rendered Markdown has a more minimal style: headings without underlines, and tables that take the full column width with smaller text and horizontal rules only. Tables wider than the column overflow evenly on both sides in the preview; PDF and PNG exports scale them down to the page instead of cutting them off, and landscape uses the full width of the sheet.
- Headings are larger in the preview and in exports, so the hierarchy reads clearly without underlines.
- The DMG and the Windows installer have their own icon: the app icon with an orange install badge. The Windows uninstaller shows a grey remove badge.
- Showing and hiding the sidebar slides it in and out, as macOS apps do, and the selection of the Preview/Editor switch and of the tabs slides to the item you choose. The switch sits in the centre of the toolbar. On Windows and Linux the app menu button is a plain icon on the window.
- The Settings window looks like the settings of current macOS apps: the title names the selected pane, a toolbar of icon tabs sits under it, and each pane is a form with right-aligned labels, pop-up buttons, and checkboxes beside their text.

### Fixed

- Local images inside `<picture>` (a `<source srcset>` per theme, as GitHub READMEs use) now show in the preview and in exports, in the version that matches the theme.

## [1.3.0] - 2026-10-14 — based on Moji 1.0.7

### Changed

- Windows and Linux get the same interface and layout as macOS: the full-height sidebar, the single-row toolbar with its controls in capsules, Safari-style tabs, the document scrolling under the toolbar, and the same colors. The app menu (File, Edit, View, Window, Help) opens from a ☰ button in the top-left corner, as in the Claude desktop app, and the native minimize, maximize and close buttons sit at the right of the toolbar. The UI font is Segoe UI on Windows.

## [1.2.0] - 2026-10-14 — based on Moji 1.0.7

### Changed

- New app icon: the Markdown mark “M+” with a straight M and an orange “+”. The app is now written “Moji+” everywhere you read it; its official name, used by the installers, the app bundle and the settings folder, is still Moji Plus.
- The interface follows Apple's Human Interface Guidelines on macOS, with the layout of Safari and Finder: a translucent sidebar running the full height of the window under the traffic lights, a translucent toolbar and tab bar with the document title and their controls in capsules, the document scrolling under them, Safari-style tabs shown only with two or more documents, the system font, colors and accent color, native overlay scrollbars and a slimmer status bar.
- macOS has a full menu bar (File, Edit, View, Window, Help) with every command and its shortcut, and the standard About panel. Find and Replace is ⌥⌘F, since ⌘H hides the app; leaving the editor with the keyboard is ⌃M, so ⌘M minimizes.
- Settings opens in its own window, and Export as a sheet over the document instead of replacing it.
- Unsaved-changes and external-change prompts are native alerts (sheets on macOS) with Save, Don't Save and Cancel.
- The editor, the preview and the document tabs have native context menus, with spelling suggestions and Look Up.
- Keyboard focus is always visible, the outline can be navigated with the arrow keys, and reduced motion and increased contrast are honored. The UI font ships the weights it uses instead of synthesizing bold.

## [1.1.0] - 2026-10-02 — based on Moji 1.0.7

### Added

- Open documents are watched for changes made by other applications. A document without unsaved edits reloads automatically with a short notice; one with unsaved edits, or whose file was deleted or moved, asks whether to reload, save under another name, or keep the local version. Background tabs are asked about when selected.
- Moji Plus reopens the tabs from the last session, in the same order and with the same active tab. A new "Reopen open files on startup" option (Settings > General, on by default) controls whether files without changes come back.
- Unsaved changes to files are now kept as recovery drafts, like untitled documents, when "Keep new documents and unsaved changes between sessions" is on: quitting no longer asks, and the files reopen with their changes and the unsaved-changes mark, whatever the reopen option says. Closing the tab still asks. If the file changed or was deleted while Moji Plus was closed, the external-change prompt appears.
- Saving a file that changed on disk since it was read no longer overwrites it silently: Moji Plus offers to replace it, save under another name, reload, or cancel. Atomic saves (temp file + rename) are detected, and the check also runs when the window regains focus.

### Changed

- The app reopens in the mode it was left in (preview or editor), with the outline shown or hidden, full width on or off, and the window maximized if it was. Full width used to reset on every launch.
- Each document keeps its reading position: switching tabs, or quitting and reopening, returns to the place it was read, in the preview and in the editor. A tab no longer opens at the scroll offset of the tab shown before it.
- Closing the tab of an untitled document with content now asks whether to save it, like a file with unsaved changes. With recovery drafts on it used to close without asking and discard the text.
- Undoing every edit (or retyping the original text) clears the unsaved-changes mark instead of leaving the document marked as changed.
- The recovery option is now labelled "Keep new documents and unsaved changes between sessions", since it also covers files.

## [1.0.2] - 2026-10-02 — based on Moji 1.0.7

### Changed

- The status bar token count is now shown as an estimate (~N), with a tooltip explaining it assumes about 4 characters per token.
- Select All (Cmd/Ctrl+A, and Edit > Select All on macOS) in the preview now selects only the rendered document instead of the whole window.

### Fixed

- Local images in raw HTML `<img>` tags with a relative path now load in the preview and in exports, like Markdown `![](...)` images.
- The About panel scrolls when the window is too small to show all of it.

## [1.0.1] - 2026-09-29 — based on Moji 1.0.7

### Added

- macOS now checks GitHub Releases for a newer Moji Plus and shows the same notice as Windows and Linux. Installing the update is still manual.

### Changed

- On Windows and Linux, scrollbars now stay hidden until you scroll or move the pointer over them, and fade out again about a second later, like on macOS. They are also thinner.

### Fixed

- PDF export no longer frames every page in a dark margin: the export forces the light color scheme, so the page margins print white.

## [1.0.0] - 2026-09-29 — based on Moji 1.0.7

### Added

- Light and dark themes now apply to the whole app — top bar, tabs, outline, status bar, source editor, settings/export/about panels, and dialogs — not only the Markdown preview. The app follows the OS theme by default, the top-bar toggle switches between light and dark, and Settings > General has a Theme option (System / Light / Dark). Exports still always use the light theme.
- YAML front matter at the top of a document (`---` … `---`) now renders as a syntax-highlighted YAML code block in the preview and in HTML, PDF, and PNG exports, instead of leaking into the page as a rule and a heading.
- Moji Plus identity: own name, app ID (`com.jacbmelo.mojiplus`), version, settings directory (`moji-plus`), and GitHub Releases (`jacbmelo/Moji`), so it installs next to the original Moji without sharing settings or recovery drafts.
- Own app icon and logo: the Markdown mark with "M+", in ink and seal red, with the right leg of the M ending in a brush stroke that crosses the frame, after the original Moji logo. The Welcome screen and About panel use a dark-ink version of the logo in the light theme. Vector sources are in `build/plus/`, and `npm run icons` regenerates the PNG files.
- About panel section "Based on" crediting Moji, its author Alex Ishida, the original repository, and the Moji version this build is based on.
- `scripts/sync-upstream.sh` to merge changes from the original Moji, and `scripts/check-branding.cjs` (run by `npm run verify`) to flag texts still naming the original app outside the credits.

### Changed

- The native title bar is gone: the top bar now fills the top of the window and keeps the native window controls — the traffic lights on macOS and the system controls overlay on Windows and Linux, painted in the colors of the active theme. Empty top bar space drags the window.
