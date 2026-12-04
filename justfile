# Moji Next: just recipes that mirror the pnpm scripts in package.json.
#
# Every recipe only delegates to its pnpm script (or to the sync script), so the
# pnpm scripts stay the single source of truth for what each task does.
# Requires Node ^20.19.0 || >=22.12.0 (see "engines" in package.json).
#
# Note: just runs recipes with sh by default, including on Windows, so a POSIX
# shell (Git Bash, MSYS2, WSL, ...) must be on PATH. The Windows packaging
# recipe uses electron-builder's own cross-platform logic; it is not a native
# PowerShell/cmd path.

# List the available recipes.
default:
    @just --list

# Install dependencies from the lockfile (pnpm install --frozen-lockfile) plus the Electron binary.
install:
    pnpm install --frozen-lockfile

# Run the app in development mode with hot reload.
dev:
    pnpm run dev

# Run in development mode with the update flow mocked.
dev-update:
    pnpm run dev:update

# Build main, preload and renderer bundles with electron-vite.
build:
    pnpm run build

# Type-check the project with tsc (no emit).
typecheck:
    pnpm run typecheck

# Preview the production build.
preview:
    pnpm run preview

# Run typecheck and the branding check (used before packaging).
verify:
    pnpm run verify

# Check the flake package and published refs; needs nix, so it is deliberately not part of verify.
check-flake:
    scripts/check-flake.sh

# Regenerate the app icons from their sources.
icons:
    pnpm run icons

# Generate the benchmark input corpus.
benchmark-corpus:
    pnpm run benchmark:corpus

# Measure IPC transport performance.
benchmark-ipc:
    pnpm run benchmark:ipc

# Build, generate the corpus and record a new benchmark baseline.
benchmark-record:
    pnpm run benchmark:record

# Compare a benchmark run against the recorded baseline.
benchmark-compare:
    pnpm run benchmark:compare

# Package the app for every platform configured in electron-builder.
dist:
    pnpm run dist

# Package the app for Windows only (see the sh note at the top of this file).
dist-win:
    pnpm run dist:win

# Package the app for Linux only.
dist-linux:
    pnpm run dist:linux

# Package the app for macOS only.
dist-mac:
    pnpm run dist:mac

# Merge the upstream Moji changes into a sync branch; extra args go to the script.
sync-upstream *args:
    scripts/sync-upstream.sh {{ args }}
