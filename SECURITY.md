# Security model

Switchboard handles access to paid AI accounts, so it is designed to need as little trust as possible.

## What it never does

- **Never reads, copies, moves or swaps a token.** Logins are created and refreshed by Claude Code itself, one per config folder. The only Keychain calls are:
  - `security find-generic-password -s <name>` without `-w`/`-g`, which returns item attributes only, to check whether a login exists;
  - `security delete-generic-password -s <name>`, run only when you delete an account or uninstall, and only for names derived from that account's folder.
- **Never writes Claude Code's configuration:** no `claudeCode.*` settings, no `~/.claude/settings.json`, no `~/.claude.json`.
- **Never uses a shell.** The one external program, `/usr/bin/security`, is run with `execFile` and an argument array. The terminal command it types for "Sign in from terminal" contains only the profile folder path, which is quoted for the shell. A profile ID always matches `^[a-z0-9-]{1,32}$`, and display names never reach a command line.
- **No network, no telemetry, no runtime dependencies.**
- **Deletes nothing outside `~/.claude-switchboard`.** `safeRemove` refuses any other path and never follows links. In `~/.claude` the only removal is `rmdir` of folders it created itself, which fails safely if the folder isn't empty.

## Inputs a workspace could control

None. All settings are `application`-scoped, so a malicious `.vscode/settings.json` can't set them. Folder rules and profiles live in `~/.claude-switchboard/profiles.json`, which only you or the extension write.

## Files it creates

- `~/.claude-switchboard/profiles.json`: names, colours, folder rules (mode 600).
- `~/.claude-switchboard/handoff.json`: lives for at most 2 minutes, used by "Open in New Window as…".
- `~/.claude-switchboard/profiles/<id>/`: one per account (mode 700). It holds that account's `.claude.json` (mode 600), whatever Claude Code writes there, and links into `~/.claude`.
- Empty shared folders in `~/.claude` (for example `agents/`) when they don't exist yet. Each is recorded and removed on uninstall if still empty.

## Reporting

This is a personal project. Open an issue or contact the maintainer directly.
