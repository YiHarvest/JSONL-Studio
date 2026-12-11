<div align="center">

# JSONL Studio

**Clear JSONL, one record at a time. Safe edits, on your desktop.**

A local desktop reader and lightweight editor for datasets, evaluations, Agent Traces and tool logs. Built with **Tauri 2 + Rust + React + TypeScript**, initially targeting macOS Apple Silicon and Arch Linux.

[![Checks](https://github.com/YiHarvest/JSONL-Studio/actions/workflows/ci.yml/badge.svg)](https://github.com/YiHarvest/JSONL-Studio/actions/workflows/ci.yml)
[![Web](https://github.com/YiHarvest/JSONL-Studio/actions/workflows/pages.yml/badge.svg)](https://github.com/YiHarvest/JSONL-Studio/actions/workflows/pages.yml)
[![Installers](https://github.com/YiHarvest/JSONL-Studio/actions/workflows/release.yml/badge.svg)](https://github.com/YiHarvest/JSONL-Studio/actions/workflows/release.yml)
[![MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

[Web app](#web-app) · [Download](#download-and-install) · [Features](#features) · [Architecture](#architecture) · [Shortcuts](#shortcuts) · [Development](#development-and-validation) · [简体中文](README.md)

**[Open web app](https://yiharvest.github.io/JSONL-Studio/) · [Download preview](https://github.com/YiHarvest/JSONL-Studio/releases)**

</div>

> **Current status:** `v0.1.0-beta.5` adds node-by-node lazy trees for records over 2 MiB and validates new-file JSON/JSONL before applying, keeping malformed drafts in the editor. Release attachments are authoritative; macOS installers are published only after signing and notarization checks.

## Web app

Visit **[yiharvest.github.io/JSONL-Studio](https://yiharvest.github.io/JSONL-Studio/)** and select Open to choose a local `.json`, `.jsonl`, or `.ndjson` file. You can also select New to paste data. Data stays in the current browser's memory and is never uploaded.

The web app accepts files and pasted content up to 8 MiB. Reloading or closing the page clears the session. Use the desktop app to open larger files or save changes to disk.

Opening a `.json` file keeps its object, array, or scalar as one root value, even when it spans multiple lines. A `.json` file whose contents are one JSON value per line is shown per physical line instead. `.jsonl` and `.ndjson` always use one record per physical line. The desktop app saves edited JSON files as `.json`.

## Download and install

Installers contain the application code. **No Node.js, Rust or source checkout is required.**

| Platform            | Release attachment                             | Installation                                                  |
| ------------------- | ---------------------------------------------- | ------------------------------------------------------------- |
| Arch/Linux x86_64   | `JSONL-Studio_<version>_linux-x86_64.AppImage` | Make executable and launch                                    |
| macOS Apple Silicon | `JSONL-Studio_<version>_macos-aarch64.dmg`     | When a signed attachment is available, drag into Applications |
| Checksums           | `SHA256SUMS`                                   | Verify installer SHA-256                                      |

### Arch Linux

Download the AppImage from [Releases](https://github.com/YiHarvest/JSONL-Studio/releases). Allow execution in your file manager's properties, or run:

```fish
chmod +x ./JSONL-Studio_*_linux-x86_64.AppImage
./JSONL-Studio_*_linux-x86_64.AppImage
```

If FUSE 2 is needed: `sudo pacman -S fuse2`. Without FUSE, use `./JSONL-Studio_*_linux-x86_64.AppImage --appimage-extract-and-run`. AppImage normally does not register an application-menu entry or MIME associations automatically. Open or drag files into the app; native Arch packaging and AUR are still being prepared.

For a blank WebKit window, try:

```fish
env WEBKIT_DISABLE_DMABUF_RENDERER=1 LIBGL_ALWAYS_SOFTWARE=1 ./JSONL-Studio_*_linux-x86_64.AppImage
```

### macOS

Download the signed **Apple Silicon** DMG, drag into Applications, then launch JSONL Studio. Finder/Open With activation code is included; complete device verification is tracked in [validation](docs/validation.md). Intel/Universal installers are not available yet.

Public macOS packages require Developer ID signing, notarization and Staple. If no DMG is attached, that platform has not been published; Gatekeeper bypass is unnecessary.

### Verify downloads

Download `SHA256SUMS` and your installer into the same directory:

```fish
# Linux: check only downloaded attachments
sha256sum --ignore-missing -c SHA256SUMS
# macOS: compare the result to the matching SHA256SUMS entry
shasum -a 256 JSONL-Studio_*_macos-aarch64.dmg
```

## Features

| Capability           | Current implementation                                                            |
| -------------------- | --------------------------------------------------------------------------------- |
| One line, one record | Physical-line indexing and isolated invalid-line errors                           |
| Reading              | Tree, Pretty, wrapped Raw, single-line Raw and original source range              |
| Tree interaction     | Independent folding, Alt/Option recursion, depth controls, 50-child batches       |
| Import               | New document, paste JSON/JSONL, JSON-array conversion                             |
| Editing              | CodeMirror record editing, append, duplicate and delete                           |
| Search               | Loaded-range filter, whole-file Raw/Key/Value search, jump and expand hits        |
| Save                 | Temporary file, flush and atomic replacement; external conflicts refuse overwrite |
| Recovery             | Local checkpoints of applied edits                                                |
| Appearance           | Chinese/English, light/dark/system theme                                          |

Tree and Pretty preserve large numeric tokens. Saving retains unchanged bytes, including malformed records and line endings.

## Architecture

```mermaid
flowchart LR
  F[Local JSONL file] --> I[Rust line-offset index]
  I --> D[Document and edit pieces]
  D --> P[Bounded record range]
  P --> V[Virtual record cards and JSON tree]
  D --> W[Temporary file and atomic save]
  D --> R[Local recovery checkpoint]
```

Rust owns authoritative file content. The frontend receives only a bounded range, including in All mode. See [architecture](docs/architecture.md) and [editing/save contracts](docs/m2.md).

## Shortcuts

| Action                 | macOS            | Linux                     |
| ---------------------- | ---------------- | ------------------------- |
| Open / New             | `⌘O` / `⌘N`      | `Ctrl+O` / `Ctrl+N`       |
| Save / Save As         | `⌘S` / `⇧⌘S`     | `Ctrl+S` / `Ctrl+Shift+S` |
| Find / Go to line      | `⌘F` / `⌘G`      | `Ctrl+F` / `Ctrl+G`       |
| Recursive node folding | `Option + click` | `Alt + click`             |

## Current limits

- Page: up to 1,000 lines / 8 MiB. Record preview/edit: 2 MiB. Paste: 8 MiB. Added edit buffers: 32 MiB.
- Search retains up to 500 hits. Key/Value search skips malformed and oversized preview records.
- Recovering disk edits requires the original source to remain unchanged; unapplied editor drafts are not checkpointed.
- 100 MB `<2 seconds`, 1 GB `<300 MB` and 50–60 FPS are targets, not certified results. See [benchmarks](docs/validation.md).
- GNOME/KDE associations, macOS device behavior and public installer qualification are verified separately.

## Development and validation

Development requires Node.js 22.12+, Rust stable and [Tauri prerequisites](https://v2.tauri.app/start/prerequisites/).

```fish
git clone https://github.com/YiHarvest/JSONL-Studio.git
cd JSONL-Studio
# Arch Linux development dependencies
sudo pacman -S --needed base-devel rust nodejs npm webkit2gtk-4.1 gtk3 librsvg patchelf
npm ci
npm run tauri dev
```

On macOS install Xcode Command Line Tools first: `xcode-select --install`.

```fish
npm run lint
npm run format:check
npm test
npm run build
npx playwright install chromium
npm run test:e2e
cargo fmt --manifest-path src-tauri/Cargo.toml --check
cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings
cargo test --manifest-path src-tauri/Cargo.toml
```

`npm run dev` starts browser development mode, and `npm run build:web` produces the GitHub Pages subpath build. The web app handles selected files and pasted content in memory; desktop Rust handles disk reading and writing. Submit each functional module through a PR targeting `dev`; the maintainer merges manually and GitHub deletes the feature branch.

## Feedback and documents

[Report issues](https://github.com/YiHarvest/JSONL-Studio/issues) with your OS, version, reproduction steps and a synthetic or de-identified minimal sample.

[Product](docs/product.md) · [Tree interaction](docs/tree-interaction.md) · [Release](docs/release.md) · [Contributing](CONTRIBUTING.md) · [Security](SECURITY.md)

## License

[MIT](LICENSE) © YiHarvest. README presentation follows [oh-my-traex](https://github.com/YiHarvest/oh-my-traex): centered introduction, navigation and layered documentation.
