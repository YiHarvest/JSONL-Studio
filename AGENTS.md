# Engineering conventions

- Current authorized scope: M0 + M1 + M2. User approved continuation after reviewing M1.
- M3 preview-release preparation is authorized: validate packages, prepare release automation and bilingual download documentation.
- Submit changes by functional module through feature branches and PRs targeting `dev`. Do not push new implementation directly to `dev`.
- Merge a PR yourself only after it has been open for at least 3 minutes and every check has passed, using `gh pr merge --merge`. Never merge while checks are still running or have failed or been cancelled.
- When a check fails, find the cause. Fix failures caused by code or configuration, push to the same branch and wait for the checks again. Report failures that code cannot fix instead of merging.
- Do not bypass branch protection.
- Enable GitHub automatic deletion of PR head branches after merge. Preserve the long-lived `dev` branch.
- Rust is the only source of truth for desktop document contents.
- Keep IPC and rendering bounded. All-mode must not load a complete file into JavaScript.
- Preserve numeric source tokens and physical line identity.
- Use native OS file activation paths and native macOS window buttons.
- Run Rust fmt/clippy/test and frontend lint/format/test/build. Validate UI through Playwright.
- Use Conventional Commits. Working remote is `https://github.com/YiHarvest/JSONL-Studio`, branch `dev`.
- All data stays local. Do not add telemetry, remote fonts or cloud storage.
- Track actual checks and platform limitations in `docs/validation.md`.
