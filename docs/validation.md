# Validation record

## Local environment

Arch Linux x86_64, AMD Ryzen 5 4600H (6 cores / 12 threads), approximately 15 GiB RAM. Node 26.10.0, Rust 1.96.0, GTK 3.24.52, WebKitGTK 2.54.1. Existing desktop workloads and Rust compilation were active during the benchmark run.

## Checks

- Frontend lint, strict TypeScript and production build passed.
- Vitest: 4 tests passed (lossless numbers/strings, nested tree, pointer escaping, depth guard, matching locale keys).
- Playwright Chromium: 3 scenarios passed (reading/errors/views/navigation, array import/lazy tree/preferences, recursive folding/copy).
- Full Rust test run: 7 core tests passed, including source-preservation regression.
- Desktop `cargo check` and all-target clippy with `-D warnings` passed.
- npm audit after upgrading Vitest: zero reported vulnerabilities.
- Linux debug desktop executable built successfully and launched under Xvfb. The Chinese/system-dark welcome screen rendered in WebKitGTK.
- CLI activation of the real 100 MiB file rendered 100 tree records and the correct 93,633-line index in WebKitGTK.
- Benchmark generator passed ruff and black checks. Prettier formatting check passed.

## M2 checks

- Save now reuses the already validated temporary-file index after atomic rename, instead of rescanning the saved file and retaining two new index allocations. Metadata changes after rename are rejected. The index-allocation reuse regression passes; Rust core tests total 17.

- M2 frontend lint, strict TypeScript and production build passed; CodeMirror is a separate lazy-loaded chunk.
- Playwright: all 4 scenarios passed, including invalid edit rejection, large-integer editing, duplicate/delete/add and full-document search with pointer expansion.
- Rust: 16 tests cover baseline reading plus edit sequencing, source and destination conflict refusal, failed writes, recovery roundtrip, stale revisions, invalid bytes, BOM insertion and Unix permissions/symlink protection.
- Full desktop build and clippy checks run on local Arch Linux. Browser tests use bounded preview inputs; disk saving and recovery correctness are verified by Rust filesystem tests.
- Embedded-resource desktop build passed. Initial Xvfb snapshots were incomplete with DRI3 warnings; enabling `WEBKIT_DISABLE_DMABUF_RENDERER=1` and `LIBGL_ALWAYS_SOFTWARE=1` rendered the full Chinese/system-dark M2 window successfully. This verifies software rendering, not GPU performance.
- Recovery requires the original disk source to remain available and unchanged. Unapplied CodeMirror drafts are not checkpointed.
- M1 performance measurements below remain unchanged; M2 does not certify the existing latency, FPS or full-app memory targets.

## Reader workspace and search checks

- The reader workspace keeps file metadata in a collapsible left sidebar and full-file search results in a collapsible right sidebar. At a 2,708 × 1,640 viewport with both sidebars open, the center editor measured 2,162 px wide and the document had no horizontal overflow.
- The second toolbar was removed. Open/new/save commands and whole-file search share the 52 px native titlebar row; view modes, add-record and tree-depth controls live in the collapsible left navigator.
- The separate paste command was removed. New opens a bounded 8 MiB inline document draft that accepts JSON, JSON arrays or JSONL, supports native clipboard editing plus Copy all, and hands applied content to the Rust document.
- Language and theme preferences render as icon-only 27 px controls while retaining native select menus, keyboard access and accessible labels.
- Record editing uses an inline CodeMirror instance inside the selected record card. Adding a record from a one-record page navigates directly to the inserted physical line; the document remains dirty until the explicit Save command writes it to disk.
- At a 900 × 700 viewport, sidebars switch to overlays, the center editor retains the full 900 px layout width, and the single-row titlebar does not overflow.
- Search starts after a 250 ms input debounce, scans the Rust-backed document in bounded batches, preserves all visible records, and highlights every visible case-insensitive match in Tree, Pretty, Raw, source and result-preview surfaces. Rendering is capped at 1,000 highlights per text surface.
- Content font scaling supports 80–180%, persists locally, updates virtual tree row measurements, and exposes `Cmd/Ctrl +`, `Cmd/Ctrl -` and `Cmd/Ctrl 0`.
- Frontend strict TypeScript, ESLint, Prettier, Vitest (5 tests), production build and Playwright Chromium (5 scenarios) passed. Playwright covers automatic full-file search, result navigation, visible yellow highlights and font scaling.
- Rust fmt, all-target/all-feature clippy with `-D warnings`, and all 17 Rust tests passed. No Rust document-content or IPC contract changed in this UI module.

## Oversized record preview fix

- Records larger than 2 MiB are represented as neutral preview-limited records rather than parse failures. The frontend receives only the first 2 MiB, disables edit/duplicate for that record and labels copy as copying the current preview.
- Initial range statistics exclude preview-limited records from both valid and error counts and show a separate limited count. Explicit file validation streams every complete physical line in Rust with `IgnoredAny`, so syntax after the preview boundary is checked without constructing a full JSON value or transferring it to JavaScript.
- Rust tests cover a valid oversized record, invalid syntax beyond the 2 MiB preview boundary, invalid UTF-8 isolation and the `Document` validation path. All 19 Rust tests, fmt and all-target clippy with `-D warnings` passed.
- Frontend ESLint, Prettier, Vitest (5 tests) and production build passed. Playwright Chromium passed all 6 scenarios, including the 2 MiB+ record regression.
- A 1,200 × 820 Playwright visual check measured equal body client/scroll widths of 1,200 px, a 940 px record card and a 1,200 px titlebar. The limited state, separate validation count and long raw preview rendered without page-level horizontal overflow.
- Pretty editing remains unavailable for oversized records because it requires the complete record in the frontend. Raw and Original surfaces show only the bounded preview; explicit validation is complete.

## Lazy tree for oversized records

- Oversized records now expose a Rust-backed lazy Tree view while Raw and Original remain capped at the first 2 MiB. The frontend requests the root or one expanded route at a time and never receives the complete record.
- Each tree response contains at most 50 direct children. Scalar text previews are capped at 500 bytes, routes are capped at 128 levels and the existing frontend tree remains capped at 10,000 flattened rows.
- Routes use per-level child indexes rather than object keys, so duplicate keys remain separately addressable. Displayed JSON Pointer and JSONPath labels retain escaped source keys.
- Rust tests cover multi-megabyte strings, nested object/array routes, child pagination, duplicate source tokens, invalid paths and invalid UTF-8. The desktop `Session` and edited `Document` paths are covered in addition to the parser unit tests.
- Playwright covers a 2 MiB+ record in Tree mode, lazy loading through array item 99, switching to bounded Raw and returning to Tree. The full 6-scenario suite passed.
- Playwright visual checks at 1,200 × 820 and 900 × 700 measured body scroll width equal to client width. The tree measured 938 px and 874 px respectively, retained nested hierarchy and scalar truncation, and produced no page-level horizontal overflow.

## New-file draft validation

- New-file Apply now validates before replacing the empty scratch document. Complete JSON, JSON arrays, valid JSONL and the exact empty document are accepted; malformed or blank physical lines return a 1-based line/column issue.
- Invalid input remains in the textarea, the draft surface stays open and the document does not gain a record or unsaved marker. The permissive sample-data path remains separate so invalid-line isolation can still be demonstrated.
- Rust tests cover complete JSON, arrays, multi-line Pretty JSON, JSONL, malformed second lines, empty documents and whitespace-only invalid input. Playwright reproduces `{hihi}` and verifies the localized error plus unchanged document state before applying valid content.

## GitHub Pages web app

- The web build uses the explicit `/JSONL-Studio/` Vite base path. The normal desktop build retains `/`, so the Pages deployment does not change Tauri asset resolution.
- Playwright Chromium passed 8 development-server scenarios and the same 8 scenarios against the production Pages subpath. Coverage includes loading under `/JSONL-Studio/`, creating pasted JSON/JSONL, editing, validation, search, lazy trees, preferences, and a 390 x 844 viewport with no body-level horizontal overflow.
- A browser pass against the production subpath build at 996 x 590 loaded all resources without failed requests or console errors. The body client and scroll widths both measured 996 px; New opened the document draft and two pasted records rendered successfully.
- Browser mode hides disk-only Open/Save commands and uses an in-memory document capped at 8 MiB. Reloading or closing the page discards the session. Desktop disk reads, oversized-record lazy parsing, recovery, and atomic saves remain Rust-only.
- The deployment workflow validates lint, formatting, Vitest, the production Pages build, and Playwright before uploading the `dist` artifact. The live URL is `https://yiharvest.github.io/JSONL-Studio/` after the workflow is merged into `dev` and GitHub Pages is enabled with GitHub Actions as its source.

## Opening JSON files

- `.json` opens as one root value, including multiline objects and arrays. `.jsonl` and `.ndjson` still open one record per physical line. Desktop JSON root edits save atomically to `.json`, retaining the supplied numeric tokens; large roots use the existing 2 MiB preview and lazy tree.
- All 25 Rust tests passed on Linux, including standalone JSON save and recovery, malformed roots, and bounded lazy reading.
- The web file picker accepts all three extensions up to 8 MiB, with no writeback to disk. Frontend lint, formatting, unit tests and builds passed. Playwright Chromium passed 10 scenarios each on the dev server and the production Pages subpath, including the picker, multiline JSON editing, large integer and exponent spelling, NDJSON blank-line isolation, and rejection above the web size limit.
- JSON Lines stored under a `.json` name opens per physical line when the file is not one root and most of its non-blank lines are complete JSON values. The desktop app saves it back under the same `.json` name.
- Rust for that change was checked on Windows: `cargo fmt --check` passed, `cargo clippy --all-targets -- -D warnings` passed with and without the `desktop` feature, and `cargo test` passed 26 tests with the `desktop` feature on the `x86_64-pc-windows-msvc` host. ESLint, Prettier (with `--end-of-line auto`, because this checkout uses CRLF), Vitest (8 tests), the production build, and Playwright Chromium (11 scenarios on the dev server) passed. The Pages subpath run was not repeated.
- A pasted or drafted root that spans several lines opens as one JSON document named `Untitled.json` in both apps, with its text kept verbatim. A single-line value and an array still import as JSON Lines. A desktop recovery checkpoint stores the document format, so restoring keeps that distinction; checkpoints written earlier still restore as JSON Lines.
- Rust for that change was checked on Windows with the CI commands: `cargo fmt --check`, `cargo clippy --all-targets --locked -- -D warnings`, and `cargo test --locked` (28 tests). `node --test scripts/release.test.mjs`, ESLint, Vitest (8 tests), the production build, and Playwright Chromium (12 scenarios on the dev server) passed. Prettier passed only with `--end-of-line auto`, because this checkout uses CRLF. The Pages subpath run was not repeated.
- The desktop file picker, native activation code, and bundle associations accept `.json`. macOS Finder and Linux file-manager association behavior still require verification on the installed packages.

## Source tokens and line endings

- Desktop import writes array elements and a single-line value as they were typed, instead of parsing and serializing them again. Tokens such as `1e2`, `1.2300e+02`, and `-0.0` now survive an import, which matches the web app.
- `.gitattributes` stores text files with LF and checks them out with LF on every platform. No file in the index needed conversion, because all text files were already stored with LF.
- Checked on Windows with the CI commands: `cargo fmt --check`, `cargo clippy --all-targets --locked -- -D warnings`, and `cargo test --locked` (29 tests) passed. `node --test scripts/release.test.mjs`, ESLint, `npm run format:check`, Vitest (8 tests), and the production build passed. Playwright Chromium passed 12 scenarios on the dev server. One run timed out in the first scenario while the dev server was starting, and a second run passed. The Pages subpath run was not repeated.

## Search highlight offsets

- Highlights lowercase text without a host locale, like search does, and map folded indexes back to the original text when lowercasing expands `İ` (U+0130) into two code units. Before the fix, a match after `İ` was highlighted one character late, and Turkish-locale browsers could list a hit without highlighting it.
- Checked on Windows with the CI commands: `cargo fmt --check`, `cargo clippy --all-targets --locked -- -D warnings`, and `cargo test --locked` (29 tests) passed. `node --test scripts/release.test.mjs`, ESLint, `npm run format:check`, Vitest (10 tests), and the production build passed. Playwright Chromium passed 12 scenarios on the dev server on the first run. Rust was not changed. The Pages subpath run was not repeated.

## Browser document BOM

- In the browser session, a UTF-8 BOM now stays on the first physical line when the first record is replaced, when a record is inserted before it and when it is deleted or duplicated. Before this change the BOM was lost on replacement, and an insert before it left the following record unreadable because the BOM moved to the second line. The desktop document already kept the BOM.
- Vitest covers those four edits in `src/bridge.test.ts`. Three of the tests fail without the fix.
- Checked on Windows with the CI commands: `cargo fmt --check`, `cargo clippy --all-targets --locked -- -D warnings` and `cargo test --locked` (29 tests) passed. `node --test scripts/release.test.mjs`, ESLint, `npm run format:check`, Vitest (14 tests) and the production build passed. Playwright Chromium passed 12 scenarios on the dev server on its second run; the first run timed out in `page.goto` of the first scenario while the dev server was starting. The Pages subpath run was not repeated.

## Record editor language state

- Switching language while a record editor is open now reconfigures its accessible label without recreating CodeMirror, so an unapplied draft is preserved. A Playwright regression edits L1, switches English to Chinese, applies `{"preserved":"unsaved draft"}`, and verifies the resulting card.
- Checked on Windows: `node --test scripts/release.test.mjs` (2 tests), ESLint, Prettier, Vitest (14 tests), the production build and Playwright Chromium (13 scenarios on the dev server) passed. `cargo fmt --check` passed. Local `cargo clippy --locked` was blocked by a Windows target lock while replacing `src-tauri/target/debug/build/cssparser-macros/.../cssparser_macros-*.dll` (`LNK1104` / access denied); no Rust source changed. PR #28 CI passed frontend, Rust on Ubuntu 24.04 and macOS 15, plus the Linux/macOS package preparation jobs, and merged as `bf3ab2a`. The Pages subpath suite was not repeated for this frontend-only change.

## Rust structured-search hit limit

- Object and array traversal now checks the 100-hit budget on every iteration, not only at recursive entry. A single record can no longer return more than 100 structured-search hits in one Rust page. Existing JSON Pointer escaping and cross-line scan boundaries are unchanged.
- Regression tests cover 150 matching object keys and 150 matching array strings. The object test returned 150 before the fix and exactly `/needle_0` through `/needle_99` afterwards; the array test returns `/items/0` through `/items/99`.
- Checked on Windows: `cargo fmt --check`, all-target/default-feature clippy with `-D warnings`, and all 31 Rust tests passed in an isolated `CARGO_TARGET_DIR` at `src-tauri/target/search-check` because the ordinary target still had the `cssparser-macros` DLL lock. `node --test scripts/release.test.mjs` (2 tests), ESLint, Prettier, Vitest (14 tests), the production build and Playwright Chromium (13 scenarios) also passed. PR #30 CI passed frontend, Rust on Ubuntu 24.04 and macOS 15, and Linux/macOS package preparation, and merged as `a14ab8e`. The frontend runner spent 20m43s, mostly installing Playwright browser dependencies; no check failed or was cancelled. The Pages subpath suite was not repeated.

## Resumable structured-search cursors

- Rust search now counts each record actually processed, stops at the exact record that fills the hit or scan budget, and returns the following physical line. `hasMore` accounts for unread records in the current byte-bounded page, so reaching 100 hits no longer skips the rest of that page. Large-record pages no longer increment the scan budget by 100 when they contain fewer records.
- Regression tests cover resuming at L2 after 100 key hits in L1 and scanning 81 approximately 2 MiB raw records to EOF. All 33 Rust tests passed on Windows with default desktop features, plus all-target clippy `-D warnings` and fmt in the isolated `src-tauri/target/search-check` target. Release script tests (2), ESLint, Prettier, Vitest (14), production build and Playwright (13) passed. The first full Playwright run had two `page.goto` startup timeouts while the other 11 scenarios passed; the two affected scenarios passed separately and the complete suite passed on rerun in 41.3s.

## Record editor drafts across navigation

- Record-editor text is now persisted by editing-session ID in an App ref and synchronized by CodeMirror update/destroy callbacks. Tree-depth rebuilds, virtualization unmount/remount and page navigation no longer reset a draft. Closing discards the session; successful application removes its saved text. A browser before-unload warning is shown while a record editor is open.
- The Playwright regression uses 120 JSONL records and verifies one unique draft survives Depth 3, scrolling out of and back into the virtual list, and Next/Previous page before applying it to L1. Disabling draft synchronization made the test fail at the depth-switch assertion with the original JSON restored, confirming the regression covers the defect.
- Checked on Windows: release script tests (2), ESLint, Prettier, Vitest (14), strict TypeScript/production build and Playwright Chromium (14 scenarios) passed. Rust source and IPC were unchanged; the Rust 33-test/clippy result from the current `dev` baseline applies. The Pages subpath suite was not repeated.

## npm audit dependency updates

- PR #34 updated `i18next` to 26.3.4 (compatible with react-i18next 15), Vite to 7.3.8, and non-breaking development-tool transitive versions. `npm audit` and `npm audit --omit=dev` both report zero vulnerabilities; no major React, ESLint or i18next 27 migration was included.
- After rebasing onto the editor-draft change, Windows validation passed `npm ci`, release script tests (2), ESLint, Prettier, Vitest (14), production build and Playwright Chromium (14 scenarios). PR #34 CI passed frontend, Rust on Ubuntu 24.04 and macOS 15, and Linux/macOS package preparation, and merged as `76db962`. The Pages subpath suite was not repeated.

## Browser bridge parity

- The browser session now matches the Rust document in four places. Structured key and value search skips lines that do not parse instead of reporting them, stops at exactly 100 hits on the record that fills the budget and resumes on the following line; record edits above 2 MiB are rejected before anything changes; and a pasted multiline root with a leading BOM opens as one JSON document instead of JSONL lines.
- Vitest adds four cases in `src/bridge.test.ts`; three of them fail without the fix. A Playwright regression checks that a malformed line is invisible to key search but still found by raw search.
- Checked on Windows: release script tests (2), ESLint, Prettier, Vitest (18 tests) and the production build passed. The first full Playwright run timed out in the first scenario's `page.goto` and while the second scenario waited for the lazy record editor; the remaining 13 scenarios passed. The complete suite then passed on every rerun (15 scenarios, about 30s). The Pages subpath suite passed with 15 scenarios against `vite preview` built with `VITE_BASE_PATH=/JSONL-Studio/`; `npm run test:e2e:web` itself cannot run in a Windows shell because it sets the variable with shell syntax. Rust was not changed, so the 33-test, clippy and fmt result from the current `dev` baseline applies.

## Pretty-printed array import

- Importing a JSON array as records now removes whitespace outside strings for each element before it becomes a physical line, in the Rust import and in the browser draft import. Before this change a pretty-printed element such as an object spanning three lines was indexed as three records, and only its first line was valid JSON. Number tokens, string contents and duplicate keys are kept as written. The whitespace removal that the record editor already used is now one shared Rust function, `compact_json`, so edits and imports compact records identically.
- Regression tests import a pretty-printed array with a nested object, a nested array and `null`. Rust and Vitest each expect exactly three valid records; both tests returned ten lines before the fix. A Playwright regression drafts the same array through the new-file editor and checks two cards and no invalid record.
- Checked on Windows: `cargo fmt --check`, all-target clippy `-D warnings` and all 34 Rust tests passed in the isolated `src-tauri/target/search-check` target. Release script tests (2), ESLint, Prettier, Vitest (19 tests), the production build and Playwright Chromium (16 scenarios on the dev server) passed. The Pages subpath suite was not repeated.

## Dev-server test readiness

- On this Windows machine a full Playwright run sometimes lost its first two scenarios: `page.goto` waited for `load` until the 30s limit, then the next scenario waited for the lazily imported record editor until its limit, while the remaining scenarios passed. The run uses one worker, so the two timeouts place the stall in the first minute after the dev server started, and only requests for modules that were not compiled yet were affected. 50 later runs, including CPU saturation and two concurrent runs, did not reproduce it.
- The cause was found when a slow start was captured with the server still running. Vite's file watcher walks the project at startup, including `src-tauri/target` (about 6,600 directories and 16,000 files after local Rust checks), and the walk runs on the server thread, so nothing is served while it lasts. A CPU profile of that start showed the watcher's directory handlers and native `fs.watch` starts as the main cost. Over a 45s window after startup, two runs with the default config used 15.1–16.7s of server CPU and left a static page waiting for up to 5.5s; with that directory ignored, two runs used 1.1–1.3s and 0.55s. The slow start that was captured used about 50s of CPU and served a static page after 16s. The earlier timeouts were not profiled, so attributing them to the same walk is an inference.
- `server.watch.ignored` in `vite.config.ts` now excludes the Rust build directory, and `server.warmup.clientFiles` compiles `src/main.tsx` and the lazy record editor when the server starts. `webServer.url` points at `/src/App.tsx` for the dev server instead of `/`: Vite serves `/` from disk before it can compile anything, and `App.tsx` is the slowest module of the first page (6.3s on the first request after a start, against 185ms for `main.tsx`). Playwright waits for that response and the server timeout is 180s, so a slow cold start delays the suite instead of consuming the first scenarios' 30s budgets. A stand-in server with an 8s first compile made the first test fail with the old readiness URL and pass with the new one. After the change two measured starts used 0.8–1s of server CPU, the longest pause while serving a static page was 0.59s, and `App.tsx`, `main.tsx`, `model.ts` and the record editor were already compiled 0.6s after the server answered.
- One separate startup failure was captured: `esbuild.exe` crashed at process start with `Exception 0x80000003` inside the Go runtime's DLL loading, so Vite could not load its config and Playwright reported that the server process exited. It occurred once in about 45 starts; 30 timed starts of the same service each took 27–34ms. This is an environment-level failure and is not addressed by this change.
- `npm run build:web` and `npm run test:e2e:web` set environment variables with shell syntax, so they could not run in a Windows shell. They now use `cross-env`. Rust was not changed.
- Checked on Windows after merging the current `dev`: release script tests (2), ESLint, Prettier, Vitest (19 tests), the production build, `npm run test:e2e` (16 scenarios, about 19s instead of about 31s) and `npm run test:e2e:web` (16 scenarios) passed. `npm audit --omit=dev` reports no vulnerabilities and `npm ci --dry-run` succeeds with the updated lockfile. Rust was not changed, so the 34-test, clippy and fmt result from the current `dev` baseline applies.

## CI concurrency and action versions

- The Checks and Preview installers workflows now share a concurrency group per pull request or branch, and a newer push to a pull request cancels its older run. Pushes to `dev`, `main` and release tags are grouped by ref and are never cancelled. The deploy workflow already behaved this way. This matters most for macOS runners: on the previous pull request five macOS jobs waited 15 minutes each and then failed to obtain one.
- `actions/checkout` and `actions/setup-node` move from v4 to v5, the first major that runs on Node 24. The runs had reported both actions as targeting the deprecated Node 20. Other actions were not reported and are unchanged. v6 and v7 of both actions exist and were not evaluated.
- No application code changed. Locally the three workflow files parse as YAML and `npm run format:check`, ESLint and release script tests pass. Workflow behaviour can only be confirmed by the workflows themselves, which this pull request exercises: a pull request run of all three triggers and, after merging, pushes to `dev`.

## In-range dependency updates

- `npm update` moved 100 packages within their declared ranges; `package.json` is unchanged. The direct packages are `@codemirror/commands` 6.11.2, `@codemirror/view` 6.44.5, `@playwright/test` and `playwright` 1.66.1, `@tanstack/react-virtual` 3.15.5, `@types/node` 24.19.5, `@types/react` 19.3.4, `prettier` 3.10.3, `react` and `react-dom` 19.3.1, `typescript-eslint` 8.79.0 and `vitest` 5.1.2, plus transitive packages.
- The three `@tauri-apps` packages stay where they were: `api` 2.12.2 and `plugin-dialog` 2.8.1 match the minor versions of the locked Rust crates, and `cli` stays at 2.12.1. Two pushes of this change showed why they move together with the Rust crates rather than alone:
  - With `api` 2.13.0 and `plugin-dialog` 2.9.0, the Linux packaging job failed in `tauri build`: Tauri CLI 2.13.1 refuses npm packages whose minor version differs from the `tauri` and `tauri-plugin-dialog` crates.
  - With only `cli` at 2.13.1, the build passed but also wrote `.sig` and `.AppImage.tar.gz` updater artifacts, and `scripts/release.mjs collect` stopped because it expects exactly one `.AppImage`.
- Checked on Windows: release script tests (2), ESLint, Prettier, Vitest (19 tests), the production build, `npm run test:e2e` (16 scenarios) and `npm run test:e2e:web` (16 scenarios) passed. `npm audit` and `npm audit --omit=dev` report no vulnerabilities and `npm ci --dry-run` succeeds. Playwright 1.66.1 needs its own Chromium build: the first run failed to launch the browser until `npx playwright install chromium` was run, as CI already does. Rust sources are unchanged.

## Tauri toolchain 2.13

- `cargo update` moved `tauri` 2.12.2 → 2.13.1, `tauri-build` → 2.8.1, `tauri-plugin-dialog` 2.8.1 → 2.9.0 and `tauri-plugin-single-instance` → 2.5.5 in `Cargo.lock`; `Cargo.toml` is unchanged. `package-lock.json` now pins `@tauri-apps/api` 2.13.0, `@tauri-apps/plugin-dialog` 2.9.0 and `@tauri-apps/cli` 2.13.1, so each npm package again shares the minor version of its crate, as Tauri CLI 2.13 checks during `tauri build`.
- Tauri CLI 2.13 stores its AppImage tooling (`linuxdeploy`) in `src-tauri/target/release/bundle/appimage/tools`, so `scripts/release.mjs collect` now reads only the top level of `bundle/appimage` or `bundle/dmg` instead of walking the whole `bundle` directory, and its error lists the files it found. The first run of this change reported three AppImages: the installer plus two tools. The Preview installers workflow also deletes `bundle` before packaging, because the restored Rust cache can contain installers from earlier builds. `bundle.createUpdaterArtifacts` stays at its default `false`; the bundler reported one bundle and wrote no `.sig` or `.tar.gz` files, the paths of that kind in the job log are a list of candidates that `tauri-action` checks.
- Checked on Windows with an isolated `CARGO_TARGET_DIR`: `cargo fmt --check`, `cargo clippy --all-targets --locked -- -D warnings`, `cargo test --locked` (34 tests), ESLint, Prettier, Vitest (19 tests), the production build, `npm run test:e2e` (16 scenarios) and `npm run test:e2e:web` (16 scenarios) passed. A local debug NSIS build produced one installer. No Rust or TypeScript source changed. Linux and macOS packaging is confirmed by the installer jobs of this pull request, not locally.

## Windows installer

- `bundle.targets` adds `nsis`. The Preview installers workflow gains a `windows` job on `windows-2025` that builds the NSIS installer, collects it as `JSONL-Studio_<version>_windows-x86_64-setup.exe`, runs the smoke test below and uploads `installer-windows`. The `publish` job now requires the Windows job and attaches the setup together with the other installers.
- The first local NSIS build installed `benchmark.exe` next to the application: Tauri installs every `[[bin]]` target of the crate. The `benchmark` binary now requires the optional `benchmark` Cargo feature, so it is built only on request (see "Reproduce benchmarks"). `cargo test` and `cargo clippy --all-targets` do not build it.
- `scripts/release.mjs collect` accepts `windows-x86_64` and reads `bundle/nsis`; `verify` accepts the setup name and treats `.exe` files as installers. The release script test collects Linux and Windows fixtures and checks the combined `SHA256SUMS` and an unlisted `.exe`.
- Checked locally on Windows: a debug NSIS build (`npm run tauri build -- --debug --bundles nsis`) produced one 2.85 MiB installer. The smoke sequence of the workflow passed locally with that installer: silent install, only `jsonl-studio.exe` and `uninstall.exe` present, the application showed a `JSONL Studio` window and stayed running for 8 seconds, silent uninstall removed the directory. The installer is not code-signed; SmartScreen behaviour and the Start menu, file association and per-user shortcuts of an interactive install were not checked.
- The release build on `windows-2025`, including the smoke test in CI, is confirmed by the installer job of this pull request. That job installed only `jsonl-studio.exe` and `uninstall.exe` and the application showed its window.

## App.tsx split

- `src/App.tsx` (1,606 lines) keeps the composition, navigation, keyboard shortcuts, search-hit navigation, the insert editor and the toast. State and behaviour that belongs together moved without changes to values or call order: `hooks/usePreferences.ts` (language, theme, sidebar and font scale with their `localStorage` effects), `hooks/useDocument.ts` (opening, installing, editing, saving, validation, recovery and the desktop file events), `hooks/useSearch.ts` (query, modes, paged search, debounce and cancellation token), `hooks/useEditor.ts` (inline editor identity, drafts and `beforeunload`) and `hooks/useTree.ts` (per-line tree state, depth and tree version).
- The render tree moved to `components/TitleBar.tsx`, `FileSidebar.tsx`, `DocumentBar.tsx`, `DocumentDraftPane.tsx`, `RecordList.tsx` (virtual list and source view), `SearchResults.tsx` and `Welcome.tsx`; `components/LazyRecordEditor.tsx` holds the lazy import. Class names, labels, keys, disabled conditions and handlers are unchanged. `App.tsx` is now 553 lines.
- No test changed. ESLint, Prettier, `tsc -b`, Vitest (19 tests), the production build, `npm run test:e2e` (16 scenarios) and `npm run test:e2e:web` (16 scenarios) passed on Windows. The desktop-only paths (native dialogs, recovery, drag and drop, close request) were moved verbatim and checked by reading; they are covered since "Desktop-only paths" below.

## Desktop-only paths

- `tests/desktop.spec.ts` runs the real application in Chromium with `tests/fake-tauri.ts` installed before the page scripts. The fake sets `isTauri`, so the application takes its desktop branches, and answers every `invoke` from a per-test response table. It records each command and its arguments, registers event listeners the way `plugin:event|listen` does and lets a test emit `files-opened`, the drag events and `tauri://close-requested`. A command without a configured response rejects, as an unknown Rust command would.
- The dialog plugin sends all three dialogs (open, save, confirm) through `plugin:dialog|open`, `plugin:dialog|save` and `plugin:dialog|message`; confirm resolves to true only when the answer is the string `Ok`.
- Covered: the native picker's filter options and the chosen path; a cancelled picker; the replace confirmation for an unsaved document, declined and accepted; save, the "Destination exists" overwrite confirmation, declined and accepted, and Save as with its default path and filters; the delete confirmation and the `edit_record` arguments with the revision; the recovery notice with restore and with discard, including that a pending recovery suppresses launch files; pending files at launch and on `files-opened` (the last path is opened); drag enter and over events being ignored and a drop opening the first path; a close request destroying a clean window directly and asking first for an unsaved one; the external-change notice and Reload.
- Checked on Windows: the 10 scenarios passed in the development server and the web build (`npm run test:e2e:web`). Removing the unsaved check from the replace guard made "an unsaved document asks before it is replaced" fail, so the assertion detects a regression.
- The fake verifies the frontend's side of the IPC contract only: command names, arguments and control flow. The Rust commands, the real native dialogs, the real event payloads and the window closing on Windows, macOS and Linux still need a desktop run.

## Reproduce benchmarks

```fish
python benchmarks/generate.py benchmarks/data/100m.jsonl --mib 100
python benchmarks/generate.py benchmarks/data/1g.jsonl --mib 1024
cargo build --release --manifest-path src-tauri/Cargo.toml --no-default-features --features benchmark --bin benchmark
src-tauri/target/release/benchmark benchmarks/data/100m.jsonl 20
src-tauri/target/release/benchmark benchmarks/data/1g.jsonl 20
```

Inputs contain deterministic objects with 1,024-character payloads, metadata and score arrays. Actual size exceeds the selected MiB threshold by at most one record.

| Input                 | Core index + first 100 records, p95 | Min       | Max          | Result                             |
| --------------------- | ----------------------------------- | --------- | ------------ | ---------------------------------- |
| 100 MiB, 93,633 lines | 22.41 ms                            | 12.06 ms  | 3,083.97 ms  | Completed 20 runs                  |
| 1 GiB                 | 22,168.66 ms                        | 118.67 ms | 34,708.03 ms | Completed 20 runs without crashing |

These measurements include mixed cache behavior and competing system workloads. The executable's original “warm cache” label is too strong: no cache control was applied. The first run and all outliers are retained in the sample arrays; p95 is the nearest-rank statistic.

**The <2-second interaction, <300 MB full-app memory and 50–60 FPS targets are not certified by this run.** Core benchmarks exclude WebView startup/rendering. The 1 GiB tail latency needs isolated end-to-end measurement and incremental indexing investigation. No cold-cache cache-dropping command was run.

## Platform coverage

Browser tests verify React interaction, not native OS activation. macOS signing/notarization, Finder double-click while closed/running, and native traffic lights require a macOS runner/device. GNOME and KDE file association qualification and AppImage installation are M3 platform checks. The workflows build those platform targets, but local checks do not imply CI has already run.
