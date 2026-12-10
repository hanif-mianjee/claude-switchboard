# Claude Switchboard — a self-built, auditable multi-account extension for Claude Code in VS Code

## Context
You use several Claude accounts in VS Code, and today switching means signing out and back in. You also can't run two accounts in two windows at the same time. The two marketplace extensions are untrusted, and their known failures are the things this design must avoid:
- **sairambkrishnan**: repoints the global `~/.claude` symlink (one account for the whole machine) and edits `.zshrc`/`.bashrc`.
- **faisalsannan** (open GitHub issues):
  - #3: on macOS it swapped files but not the Keychain login.
  - #6: each account got its own chat history, so past chats were "lost".
  - #7: it left `claudeCode.claudeProcessWrapper` set after uninstall, which broke Claude.
  - #4: shell injection from a setting that a workspace can set.

Goal: an extension with no runtime dependencies that:
- gives each VS Code window its own Claude account, so several can run at once;
- switches accounts without losing a conversation;
- never edits Claude's settings or the Claude extension's settings;
- leaves the machine exactly as it was after uninstall.

### Facts checked in the installed Claude extension (2.1.341)
- The Claude extension starts the CLI with `{...process.env}` and then merges `claudeCode.environmentVariables` on top (`Jot()` / `_r()`). That setting is **machine-scoped**, so it cannot differ per window.
- Each VS Code window has its own extension host process. Setting `process.env.CLAUDE_CONFIG_DIR` in our extension before Claude activates therefore gives a per-window account, without touching any setting.
- The Keychain item is named `Claude Code-credentials` plus `-<sha256(configDir)[0:8]>` when `CLAUDE_CONFIG_DIR` is set (`wc()`). So **Claude keeps a separate login per profile**, and we never read, copy or swap a token. That fixes the root cause of #3.
- With `CLAUDE_CONFIG_DIR` set, the global config file is `$CLAUDE_CONFIG_DIR/.claude.json` and history is `$CLAUDE_CONFIG_DIR/projects`.
- Claude activates on `onStartupFinished`. Our extension uses the `*` activation event, so it activates first.

## Architecture
**Profile = a config directory.**
- **Default** = your existing `~/.claude` and `~/.claude.json`. It is never modified and cannot be deleted.
- Each extra profile is `~/.claude-switchboard/profiles/<id>/` and contains:
  - **Its own** `.claude.json` (holds `oauthAccount`), `.credentials.json` on Linux/Windows, `policy-limits*`, `remote-settings*` (org-managed policy must stay per account), and the caches, telemetry and stats.
  - **Symlinks into `~/.claude`** for everything shared. This is your choice, "Everything but account":
    - folders: `projects`, `file-history`, `plans`, `todos`, `session-env`, `sessions`, `shell-snapshots`, `skills`, `agents`, `commands`, `plugins`, `output-styles`, `hooks`, `ide`, `paste-cache`
    - files: `settings.json`, `CLAUDE.md`, `keybindings.json`, `history.jsonl`

    All profiles therefore see one shared chat history, which fixes #6. On Windows, folders use junctions (no admin needed). Files are linked only if the symlink succeeds; otherwise Doctor reports it.
  - **Seeded once at creation**: a copy of a safe **allowlist** of keys from `~/.claude.json`:
    - `mcpServers`, `projects` (trust and per-project MCP), `hasCompletedOnboarding`, `lastOnboardingVersion`, `hasIdeOnboardingBeenShown`, `autoUpdates`, `installMethod`, `githubRepoPaths`, `theme`
    - Never copied: `oauthAccount`, `userID`, `machineID`, `anonymousId`, or any cache.
- Missing shared folders are created as empty folders in `~/.claude`. Each one is recorded in the registry so uninstall can remove it **only if it is still empty**.
- Registry: `~/.claude-switchboard/profiles.json` holds `{id, name, color, createdAt}` per profile and the list of folders we created. Writes are atomic (temp file + rename). A file watcher keeps the sidebar in sync across windows.

**Which profile a window uses**, decided synchronously at the top of `activate()`, first match wins:
1. The choice made in this window, kept in `workspaceState`. Nothing is written to `.vscode/`.
2. A one-time hand-off left by "Open folder as…" in another window (in `globalState`, expires after 2 minutes).
3. `claudeSwitchboard.folderRules`, for example `{"~/code/work": "work"}`. This setting is application-scoped, so a workspace cannot set it.
4. `claudeSwitchboard.defaultProfile`.
5. Default.

If VS Code itself was started with `CLAUDE_CONFIG_DIR` already set, that value is respected and shown as "External".

**How a profile is applied**
- Set or delete `process.env.CLAUDE_CONFIG_DIR`.
- Set the same variable in `context.environmentVariableCollection`, which is per workspace, so the `claude` CLI in that window's integrated terminal uses the same account. VS Code removes this automatically on uninstall.
- To switch: optionally confirm, save the new choice, then run `workbench.action.restartExtensionHost`. Open editors stay, and Claude's `continueAfterReload` resumes an interrupted step. Chat history is shared, so every past chat can still be resumed.

**Security rules** (from #4 and #7)
- We never write to `claudeCode.*` or to Claude's `settings.json`.
- No shell: only `execFile` with an argument array, and only for `/usr/bin/security`.
- No network, no telemetry. We never read a token.
- Profile ids must match `^[a-z0-9-]{1,32}$`. Display names never reach a command line.
- All settings are application-scoped.
- `extensionKind: ["workspace"]`, so it runs in the same extension host as Claude.

## UX (the creative layer)
- **Activity-bar container "Claude Switchboard"**, with a custom SVG icon showing two overlapping sparks around a switch.
- **Profiles tree view:**
  - Each row shows a colour dot (`charts.*` theme colours), the name, and the account email/org/plan read from the profile's `oauthAccount` (non-secret fields only), or "Not signed in".
  - The active profile is marked "● this window".
  - Inline action: Switch. Context menu: Open Folder in New Window as…, Sign in via Terminal, Rename, Colour, Set as Default for New Windows, Copy CLI command (`CLAUDE_CONFIG_DIR=… claude`), Reveal Folder, Delete.
  - Title bar: Add (+), Doctor, Refresh.
  - When only Default exists, a welcome view shows an "Add your second Claude account" button.
- **Status bar**: `$(account) Work` in the profile's colour. The tooltip shows email, org, plan, config directory and a Switch link. Clicking opens the quick pick.
- **Quick pick** (`Claude Switchboard: Switch Account`, `Ctrl/Cmd+Alt+Shift+C`): shows profiles with email, marks the active one, and ends with "+ Add account…".
- **Add Account wizard**: name → colour → created. Then you choose "Switch this window and sign in" (Claude's own sign-in screen) or "Sign in via terminal". The terminal option starts a terminal with that profile's environment and runs the fixed text `claude`.
- **Doctor** (output channel), with one-click repair:
  - Checks that each shared link is intact. A link replaced by a plain file after an atomic write is re-linked, and the profile's copy is backed up first.
  - Flags conflicts: `CLAUDE_CONFIG_DIR` in `claudeCode.environmentVariables`, or in Claude's `settings.json` `env`, or a `claudeProcessWrapper` being set.
  - Checks that each profile's Keychain item exists, using `security find-generic-password -s` without `-w`, so no secret is read.
  - Rescues any real (non-linked) chat files found inside a profile into `~/.claude` without overwriting anything.
- **Delete profile**: unlinks the shared links first and never follows a link. It rescues stray chats, removes that profile's Keychain item, then removes the folder.

## Uninstall = full revert
This is your choice. The `vscode:uninstall` hook runs `node ./out/uninstall.js`, a standalone script with no VS Code API. For each profile, using the same safe-remove code as Delete:
1. Rescue stray chats into `~/.claude`.
2. Unlink the links.
3. On macOS, delete `Claude Code-credentials-<hash>` with `execFile security delete-generic-password`.
4. Remove the files that belong to the profile.

Then it removes the empty folders we created in `~/.claude` and removes `~/.claude-switchboard`. Our own `workspaceState`, `globalState` and terminal environment collection are cleaned up by VS Code. There is nothing in Claude's own configuration to restore, because we never changed it. A `Remove All Profile Data` command runs the same routine on demand, after showing a preview. `CLAUDE_SWITCHBOARD_HOME` can override the home folder, which is used only in tests.

## Files (new repo, TypeScript, built with `tsc`, no bundler, no runtime dependencies)
- `package.json`: contributes the views container and view, welcome view, commands, menus (`view/title`, `view/item/context`, `commandPalette`), keybinding, configuration (`defaultProfile`, `folderRules`, `confirmBeforeSwitch`, `showEmailInStatusBar`), `activationEvents: ["*"]`, and `scripts["vscode:uninstall"]`.
- `src/extension.ts`: applies the environment first and synchronously, then builds the UI.
- `src/core/paths.ts`, `registry.ts`, `linker.ts` (link, verify, safe remove, rescue), `seed.ts`, `resolver.ts`, `env.ts`, `keychain.ts`, `identity.ts`, `revert.ts`. `revert.ts` is shared by Delete, Remove All and uninstall.
- `src/ui/statusBar.ts`, `treeView.ts`, `quickPick.ts`, `wizard.ts`, `doctor.ts`, `commands.ts`
- `src/uninstall.ts`, `resources/switchboard.svg`
- `test/*.test.ts`, run with `node --test` against a temporary home folder: resolver order, allowlist seeding (no oauth keys), link creation, safe remove never deleting link targets, rescue without overwrite, Keychain name hash.
- `README.md` (how it works, the trust model, a comparison with the other two extensions), `SECURITY.md`, `CHANGELOG.md`, `LICENSE` (MIT), `.vscodeignore`, `tsconfig.json`, `.gitignore`

## Verification
1. `npm run compile && npm test`. All unit tests pass, including the one asserting that a link's target survives a safe remove.
2. `npx @vscode/vsce package`, then `code --install-extension claude-switchboard-*.vsix`.
3. Manual end-to-end test:
   1. Add "Work" and switch this window. Claude's panel asks you to sign in; sign in.
   2. `security find-generic-password -s "Claude Code-credentials-<hash>"` finds the new item, and the original `Claude Code-credentials` item is untouched.
   3. Open a second window on Default. Chat in both at the same time and confirm that two different accounts are shown.
   4. Old chats appear in both windows. Switch back and forth, and resume a chat started under the other account.
   5. The CLI in an integrated terminal uses the window's account.
   6. Doctor reports no problems.
4. Uninstall test against a scratch home folder: `CLAUDE_SWITCHBOARD_HOME=<scratch> node out/uninstall.js`. Afterwards the scratch `~/.claude` matches its state before install, chat files are intact, and `~/.claude-switchboard` is gone.
5. Confirm with `git diff` on VS Code's `settings.json` and with `~/.claude/settings.json` that no `claudeCode.*` key was ever written.
