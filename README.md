<p align="center">
  <img src="docs/img/icon-256.png" width="112" alt="Claude Switchboard logo">
</p>

<h1 align="center">Claude Switchboard</h1>

<p align="center"><b>Every window, its own Claude.</b><br>
Run several Claude Code accounts in VS Code at the same time: one account per window, one shared conversation history.</p>

<p align="center">
  <a href="https://marketplace.visualstudio.com/items?itemName=hanifmianjee.claude-switchboard">VS Code Marketplace</a> ·
  <a href="https://open-vsx.org/extension/hanifmianjee/claude-switchboard">Open VSX</a> ·
  <a href="https://hanif-mianjee.github.io/claude-switchboard/">Website</a> ·
  <a href="docs/USER_GUIDE.md">User guide</a>
</p>

![Two VS Code windows using two Claude accounts at the same time](docs/img/screenshot-1-two-windows.png)

- **One account per window.** Work in one window and Personal in another, both chatting at once. No more signing out and back in.
- **No lost conversations.** Every account reads and writes the same history, so any chat can be resumed from any account.
- **Hands off Claude.** It never edits Claude Code's settings and never reads a token. Uninstalling leaves your machine exactly as it was.

Free and open source (MIT). No network access, no telemetry, no runtime dependencies, about 2,000 lines you can read. Works in VS Code, Cursor, VSCodium and Windsurf.

> **Unofficial.** Not affiliated with or endorsed by Anthropic. Claude and Claude Code are trademarks of Anthropic.

## Quick start

1. Install from the Marketplace or Open VSX, or run `code --install-extension claude-switchboard-0.3.0.vsix` with a file from [Releases](https://github.com/hanif-mianjee/claude-switchboard/releases).
2. A welcome page opens. Click **Add account…** and pick a name, colour and icon.
3. Choose **Use it in this window and sign in**. Claude Code shows its own sign-in screen.
4. Open another window on your other account with **Open in New Window as…**. Both run side by side.

Your existing setup appears as **Default**. It is never changed.

## Everything at your fingertips

| | |
| --- | --- |
| ![Status bar with account tooltip](docs/img/screenshot-2-status-bar.png) | **Status bar:** the window's account and a short form of its email (`Work · alex@acme`), in its colour. Hover for email, organisation and plan; click to switch. If the account isn't signed in yet, it's highlighted and a click starts sign-in. |
| ![Accounts sidebar](docs/img/screenshot-3-sidebar.png) | **Accounts sidebar:** a card per account with its icon, email, organisation and plan, folder rules, and the one this window uses. ★ marks the default for new windows. Right-click a card for every action. |
| ![Account switcher](docs/img/screenshot-4-switcher.png) | **Switcher:** `⌘⌥⇧C` / `Ctrl+Alt+Shift+C` from anywhere. |
| ![Edit Account](docs/img/screenshot-5-edit-account.png) | **Edit Account:** name, colour, icon, sign-in, new-window default, folder rules and delete, all in one place. |

**Also included:**

- **Folder rules.** For example, everything under `~/code/client-x` always opens with *Client X*.
- **A default account for new windows.**
- **Terminals follow the window**, so `claude` in an integrated terminal uses the same account. **Copy Terminal Command** covers any other terminal.
- **Doctor** checks links, logins and settings that could override the account, and repairs what it can.
- **Welcome page** on install, and a **what's new** page after updates.

## How it works

![Shared history, separate logins](docs/img/screenshot-6-how-it-works.png)

1. Claude Code reads its configuration folder from `CLAUDE_CONFIG_DIR`. Each VS Code window runs its own extension host, so Switchboard sets that variable **for that window only**, before Claude Code starts. No setting is written.
2. Claude Code itself keeps a **separate login for each folder**: on macOS, a Keychain item named after the folder. Switchboard never touches credentials.
3. Each extra account's folder (`~/.claude-switchboard/profiles/<id>`) **links** conversations, settings, `CLAUDE.md`, skills, agents, commands and plugins back to `~/.claude`. Only the login and account-specific data stay separate.

Switching a window restarts its extensions for about a second. Open editors stay, and Claude Code offers to continue an interrupted reply. Details: [How it works](docs/HOW_IT_WORKS.md).

## Built to be trusted

| Known problem with account switchers | Claude Switchboard |
| --- | --- |
| Swapping credential files doesn't switch the macOS Keychain login | Never swaps anything; Claude Code keeps one login per folder by design |
| Each account sees only its own chat history | Conversations are shared by every account |
| Leaves Claude settings behind and breaks Claude after uninstall | Never writes any Claude setting |
| Shell commands built from settings a workspace can change | No shell; every setting is application-scoped |
| Repoints `~/.claude` globally or edits your shell profile | Doesn't touch `~/.claude` itself or your shell files |
| One account for all windows | One account per window |

**Uninstalling** removes the extra accounts' folders and logins. It first rescues any conversations into `~/.claude`, never following links, and removes only the empty folders it created. Your default account and every conversation stay. See [SECURITY.md](SECURITY.md).

## Documentation

- [User guide](docs/USER_GUIDE.md): every feature, step by step
- [How it works](docs/HOW_IT_WORKS.md): design, files and the facts it relies on
- [Troubleshooting](docs/TROUBLESHOOTING.md): Doctor messages and common questions
- [Development](docs/DEVELOPMENT.md): build, test, contribute
- [Publishing](PUBLISHING.md): versioning with bump2version, and Marketplace / Open VSX / GitHub releases
- [Changelog](CHANGELOG.md)

## Limits

- Switching restarts the extensions in that window, so a reply that is streaming at that moment is interrupted (Claude Code offers to continue it).
- In remote windows (SSH, WSL, containers), accounts live on the remote machine, where Claude Code runs.
- On Windows without Developer Mode, shared *files* such as `settings.json` can't be linked. Folders, including conversations, still are, and Doctor tells you which files aren't shared.

## License

[MIT](LICENSE) © Hanif Mianjee. The bundled [Codicons](https://github.com/microsoft/vscode-codicons) icon font is © Microsoft, licensed CC BY 4.0.
