# How Claude Switchboard works

This is the technical design, for anyone who wants to audit the extension or change it. For using it, see [USER_GUIDE.md](USER_GUIDE.md).

## The two facts it is built on

Both were checked against the Claude Code VS Code extension 2.1.341, and in practice with a second account.

1. **Claude Code takes its config folder from `CLAUDE_CONFIG_DIR`, and the extension passes its own process environment to Claude Code.** The extension builds the environment for Claude Code as `{...process.env}` plus the `claudeCode.environmentVariables` setting. That setting is machine-wide, so it can't differ per window. `process.env`, however, belongs to the window's extension host, and every VS Code window has its own extension host process.
2. **Claude Code keeps a separate login for every config folder.** On macOS the Keychain item is `Claude Code-credentials-<first 8 hex chars of sha256(folder path)>`; the unhashed `Claude Code-credentials` belongs to the default `~/.claude`. On Linux and Windows the login is `.credentials.json` inside the folder. A real sign-in to a second account created exactly the predicted item, leaving the default one untouched.

So if `CLAUDE_CONFIG_DIR` is set in a window's extension host before Claude Code starts there, that window uses a different account, with its own login, without touching any setting.

## Startup sequence in a window

```
VS Code starts the window's extension host
 └─ "*" activation: Switchboard.activate()            (before onStartupFinished)
     1. read ~/.claude-switchboard/profiles.json       (synchronous)
     2. resolve this window's account                  (synchronous, see "Resolution")
     3. process.env.CLAUDE_CONFIG_DIR = folder | delete
     4. terminal environment collection: same value
     5. UI: status bar, sidebar, commands, watchers
 └─ onStartupFinished: Claude Code activates and inherits CLAUDE_CONFIG_DIR
 └─ +4 s: Switchboard adds any missing shared links, then runs a silent Doctor
```

If Claude Code is somehow already active when Switchboard activates (for example straight after installing Switchboard), the status bar tooltip and Doctor say so and offer to reload the window. This only matters when the window uses a non-default account.

## Switching

1. Save the chosen account id in `workspaceState`. This is VS Code's per-workspace storage; nothing is written into the project.
2. Run `workbench.action.restartExtensionHost`.

The new extension host starts with VS Code's original environment, and Switchboard applies the new account before Claude Code starts. Editors stay open. Claude Code's `continueAfterReload` handles interrupted replies.

## Resolution

`src/core/resolver.ts` is pure and synchronous. The first match wins:

| # | Source | Stored in |
| --- | --- | --- |
| 1 | Hand-off from **Open in New Window as…** | `~/.claude-switchboard/handoff.json`, keyed by folder, valid for 2 minutes and used once |
| 2 | Choice made in this window | `workspaceState` |
| 3 | `CLAUDE_CONFIG_DIR` VS Code was started with | the environment; if it is one of our folders it maps to that account, otherwise **External** and left alone |
| 4 | Folder rule (most specific match) | `profiles.json` |
| 5 | New-window default | `profiles.json` |
| 6 | Default | |

Choices that point at deleted accounts are ignored.

The hand-off uses a file rather than VS Code `globalState` because the new window reads it during activation. At that point a file is guaranteed to be current, while another window's state updates may not have arrived yet.

## Files and what is shared

```
~/.claude/                         Claude Code default (never modified, except empty shared folders it lacked)
~/.claude.json                     Claude Code default global state (read-only for us)
~/.claude-switchboard/             everything Switchboard owns
├── profiles.json                  accounts, colours, icons, folder rules, bookkeeping (0600)
├── handoff.json                   transient
└── profiles/<id>/                 CLAUDE_CONFIG_DIR of one account (0700)
    ├── .claude.json               that account's identity and state (0600, seeded once)
    ├── .credentials.json          (Linux/Windows) that account's login
    ├── policy-limits*, remote-settings*, cache/, backups/, …   per account
    ├── projects -> ~/.claude/projects          ┐
    ├── file-history, plans, todos, sessions, … │ links: shared by every account
    └── settings.json, CLAUDE.md, …             ┘
```

| Shared (linked) | Per account |
| --- | --- |
| Folders: `projects` (conversations), `file-history`, `plans`, `todos`, `sessions`, `session-env`, `shell-snapshots`, `paste-cache`, `ide`, `skills`, `agents`, `commands`, `output-styles`, `hooks`, `plugins` | Login (Keychain item or `.credentials.json`) |
| Files: `settings.json`, `CLAUDE.md`, `keybindings.json`, `history.jsonl` | `.claude.json` (identity, per-account caches) |
| | `policy-limits*`, `remote-settings*` (organisation-managed policy must follow the account) |
| | Caches, telemetry, statistics, backups |

- **Seeding.** A new account's `.claude.json` gets an allowlist of keys from `~/.claude.json`: `mcpServers`, `projects`, the onboarding flags, `autoUpdates`, `installMethod`, `githubRepoPaths`, `theme`, `editorMode`, `preferredNotifChannel`, `verbose`. `oauthAccount`, `userID`, `machineID`, `anonymousId`, API keys and caches are never copied (`src/core/seed.ts`).
- **Links.** Folders are symlinks on macOS and Linux and junctions on Windows (no admin rights needed). Shared folders that `~/.claude` lacks are created empty and recorded in `profiles.json → createdInMain`, so uninstall can remove them if they are still empty. File links are only made for files that exist in `~/.claude`.
- **Divergence.** If Claude Code ever replaces a linked file with a real one, for example through an atomic save, that account silently stops sharing it. Doctor detects this and offers **Share Again** or **Keep Separate**. Share Again keeps the account's copy as `<name>.rescued-<id>` if it differs. Keep Separate records the choice in `profiles.json → unshared`.

## Removal (delete, Remove All, uninstall)

`src/core/profiles.ts → removeProfileDir`, for each account folder:

1. **Rescue.** For the shared folders that hold your data (`projects`, `file-history`, `plans`, `todos`, `skills`, `agents`, `commands`, `output-styles`, `hooks`), any real (unlinked) copy is merged into `~/.claude`. New entries are moved, identical files dropped, and differing files kept as `.rescued-<id>`. Nothing is ever overwritten.
2. **Shared files.** Diverged shared files are saved as `~/.claude/<name>.rescued-<id>`, but only if their content differs.
3. **Login.** On macOS, `security delete-generic-password -s` removes both service names derived from the folder.
4. **Delete.** `safeRemove` deletes the folder, unlinking links without following them. It refuses any path outside `~/.claude-switchboard`.

`revertAll` runs that for every folder under `profiles/` (including ones the registry forgot), runs `rmdir` on recorded empty folders in `~/.claude` (which fails harmlessly if they are not empty), and deletes `~/.claude-switchboard`. The `vscode:uninstall` hook runs `out/src/uninstall.js`, which calls `revertAll` with plain Node.

## Security choices

See [SECURITY.md](../SECURITY.md). In short:

- no tokens are ever read;
- no shell, and only `execFile('/usr/bin/security', [...])` with fixed arguments;
- profile ids match `^[a-z0-9-]{1,32}$`, and icons are checked against a fixed list;
- every setting is application-scoped;
- no network access and no runtime dependencies.

## Source map

| File | Role |
| --- | --- |
| `src/extension.ts` | Activation order, watchers, background upkeep |
| `src/state.ts` | Window resolution, applying the environment, profile view model |
| `src/commands.ts` | All commands: switcher, sign-in flow, Edit hub, add/delete, folder rules |
| `src/ui/statusBar.ts`, `src/ui/treeView.ts`, `src/ui/doctor.ts` | UI |
| `src/core/*` | No VS Code dependency. Paths, registry, links, seed, resolver, hand-off, Keychain, identity, CLI command, removal |
| `src/uninstall.ts` | Uninstall hook |
| `test/core.test.ts` | Unit tests against a scratch home folder |
