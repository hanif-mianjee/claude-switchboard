# Claude Switchboard

Use several Claude Code accounts in VS Code **at the same time**: one account per window, all sharing one conversation history. It changes nothing in Claude Code's own setup.

- **One account per window.** Work in one window, Personal in another, both chatting at once.
- **No lost conversations.** Every account reads and writes the same `~/.claude/projects`, so any chat can be resumed from any account.
- **Hands off Claude.** It never edits `claudeCode.*` settings, `~/.claude/settings.json`, `~/.claude.json` or your existing login.
- **Clean uninstall.** Uninstalling removes the extra accounts and their logins and leaves `~/.claude` exactly as it was.
- **Small and auditable.** About 1,000 lines of TypeScript, no runtime dependencies, no network access, no telemetry, and it never reads a token.

## Using it

| Where | What |
| --- | --- |
| **Status bar** (bottom left) | `👤 Work`, tinted in the account's colour. Hover for the email, organisation and plan; click to switch. |
| **Activity bar → Claude Switchboard** | All accounts, with the one this window uses marked ✓. Inline buttons: *Use in This Window* and *Open in New Window as…*. Right-click for more. |
| **Command palette** | `Claude Switchboard: Switch Account…` (also `Cmd/Ctrl+Alt+Shift+C`), `Add Account…`, `Open in New Window as…`, `Always Use for a Folder…`, `Run Doctor`, and more. |

### Add a second account

1. Run **Claude Switchboard: Add Account…** (or click **＋** in the sidebar), then give it a name and a colour.
2. Choose **Use it in this window and sign in**. Claude Code restarts in this window and shows its usual sign-in screen. Sign in with the other account.
3. You're done. Your original account is listed as **Default**, which is your normal `~/.claude`.

### Run two accounts side by side

Use **Open in New Window as…** on any account and pick a folder or an empty window. Each window keeps its account until you change it, including after a restart.

### Make folders pick their account automatically

Use **Always Use for a Folder…**. For example, `~/code/client-x` → *Client X*. Every window opened inside that folder starts on that account. A choice you make in a window always wins.

### Use the CLI too

Integrated terminals in a window use the same account as that window, so running `claude` there just works. **Copy Terminal Command** gives you a command to paste into any other terminal.

## How it works

Claude Code reads its configuration folder from the `CLAUDE_CONFIG_DIR` environment variable. On macOS it also stores the login for each such folder in its own Keychain item (`Claude Code-credentials-<hash of the folder>`). Switchboard relies on both:

1. Every VS Code window runs its own extension host. Switchboard starts first in each window (`*` activation) and sets `CLAUDE_CONFIG_DIR` for that window only. When Claude Code starts a moment later, it inherits that value. No setting is written.
2. Each extra account is a folder: `~/.claude-switchboard/profiles/<id>/`.
   - **Kept per account:** the login, `.claude.json` (account identity), organisation policies, caches.
   - **Linked to `~/.claude`, so shared by all accounts:** `projects` (conversations), `file-history`, `plans`, `todos`, `sessions`, `skills`, `agents`, `commands`, `plugins`, `hooks`, `output-styles`, `settings.json`, `CLAUDE.md`, `keybindings.json`, `history.jsonl`, and a few small runtime folders.
   - **Copied once when the account is created:** your MCP servers, trusted folders and onboarding state. This copy uses an allowlist; identity, IDs and caches are never copied.
3. Switching a window saves the choice in VS Code's per-window storage, not in `.vscode/`, and then restarts the window's extensions. Open editors stay put, and Claude Code resumes an interrupted step.

**Default** is your untouched `~/.claude` with `CLAUDE_CONFIG_DIR` unset. It can't be deleted.

### Doctor

**Run Doctor** checks the following and offers one-click repairs:

- Each account's shared links are intact. If Claude Code ever replaces a linked file with its own copy, Doctor asks whether to share it again or keep it separate. Nothing is overwritten: differing copies are kept as `<name>.rescued-<account>`.
- Nothing overrides Switchboard:
  - `CLAUDE_CONFIG_DIR` in `claudeCode.environmentVariables`
  - `CLAUDE_CONFIG_DIR` in the `env` section of `~/.claude/settings.json`
  - a `claudeProcessWrapper`

- Each account has a login (it checks that the Keychain item exists; it never reads the secret).
- No leftover folders remain.

Doctor also runs silently a few seconds after startup and only speaks up when something needs fixing.

## Uninstalling

Uninstall from the Extensions view. When VS Code finishes the uninstall, it runs `out/src/uninstall.js`, which:

1. Moves any conversation data that somehow ended up inside an account folder into `~/.claude`, without overwriting anything.
2. Deletes each extra account's Keychain login (macOS). On Linux and Windows the login is a file inside the account folder.
3. Deletes `~/.claude-switchboard`. Links are removed without following them, so their targets in `~/.claude` are never touched.
4. Removes the empty shared folders it created in `~/.claude`, and only if they are still empty.

VS Code itself removes the extension's window storage and terminal variable. You can do the same clean-up yourself at any time with **Remove All Switchboard Data…**.

## Compared with other account switchers

| Known problem elsewhere | Switchboard |
| --- | --- |
| Swapping credential files doesn't switch the macOS Keychain login | Never swaps anything; Claude Code keeps a separate Keychain login for each folder by design |
| Each account sees only its own chat history | `projects` is shared by every account |
| Leaves `claudeCode.claudeProcessWrapper` behind and breaks Claude after uninstall | Never writes any Claude setting |
| Shell injection through a workspace-settable path | No shell commands with user input; every setting is application-scoped; profile IDs are `[a-z0-9-]` |
| Repoints `~/.claude` globally and edits `.zshrc` | Doesn't touch `~/.claude` itself or your shell files |
| One account for all windows | One account per window |

## Building from source

```sh
npm install
npm test            # compiles, then runs 20 unit tests against a scratch home folder
npm run package     # creates claude-switchboard-<version>.vsix
code --install-extension claude-switchboard-0.1.0.vsix
```

Press F5 in this repo to try it in an Extension Development Host. See [SECURITY.md](SECURITY.md) for the threat model and [docs/](docs/) for the user guide, design and troubleshooting.

## Limits

- Switching restarts the extensions in that window. A Claude reply that is streaming at that moment is interrupted, and Claude Code offers to continue it.
- Remote windows (SSH, WSL, containers): Switchboard runs where Claude Code runs, so accounts live on that machine.
- On Windows without Developer Mode, file links can fail. Folders still link (as junctions), and Doctor tells you which files aren't shared.
