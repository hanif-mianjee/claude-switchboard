<p align="center">
  <img src="docs/img/icon-256.png" width="112" alt="Claude Switchboard logo">
</p>

<h1 align="center">Claude Switchboard</h1>

<p align="center"><b>Multiple Claude Code accounts in VS Code. Every window, its own Claude.</b><br>
Switch between work and personal Claude Code accounts without logging out, or run them side by side: one account per window, one shared conversation history.</p>

<p align="center">
  <a href="https://marketplace.visualstudio.com/items?itemName=hanifmianjee.claude-switchboard">VS Code Marketplace</a> ·
  <a href="https://open-vsx.org/extension/hanifmianjee/claude-switchboard">Open VSX</a> ·
  <a href="https://hanif-mianjee.github.io/claude-switchboard/">Website</a> ·
  <a href="docs/USER_GUIDE.md">User guide</a> ·
  <a href="https://hanif-mianjee.github.io/claude-switchboard/multiple-claude-code-accounts.html">Multiple accounts guide</a>
</p>

![Two VS Code windows using two Claude accounts at the same time](docs/img/screenshot-1-two-windows.png)

- **One account per window.** Work in one window and Personal in another, both chatting at once. No more signing out and back in.
- **No lost conversations.** Every account reads and writes the same history, so any chat can be resumed from any account.
- **Hands off Claude.** It never edits Claude Code's settings and never reads a token. Uninstalling leaves your machine exactly as it was.

Free and open source (MIT). No network access, no telemetry, no runtime dependencies, about 2,000 lines you can read. Works in VS Code, Cursor, VSCodium and Windsurf.

> **Unofficial.** Not affiliated with or endorsed by Anthropic. Claude and Claude Code are trademarks of Anthropic.

## The problem

Claude Code keeps **one login per computer**. If you have a personal Pro or Max plan and a Team or Enterprise seat at work, or a seat per client, switching means `/logout`, `/login` and a browser round-trip, again and again. You also can't keep a work window and a personal window open at the same time.

The usual workaround, a `CLAUDE_CONFIG_DIR` alias per account, only works in the terminal. The **Claude Code panel in VS Code ignores it**, because the panel starts from the VS Code window, not your shell. And separate config folders mean separate chat histories.

Claude Switchboard fixes both. It gives **each VS Code window its own Claude Code account** and keeps **one shared conversation history** across all of them.

## Quick start

1. Install from the Marketplace or Open VSX, or run `code --install-extension claude-switchboard-0.3.1.vsix` with a file from [Releases](https://github.com/hanif-mianjee/claude-switchboard/releases).
2. A welcome page opens. Click **Add account…** and pick a name, colour and icon.
3. Choose **Use it in this window and sign in**. Claude Code shows its own sign-in screen.
4. Open another window on your other account with **Open in New Window as…**. Both run side by side.

Your existing setup appears as **Default**. It is never changed.

## Everything at your fingertips

| | |
| --- | --- |
| ![Status bar with account tooltip](docs/img/screenshot-2-status-bar.png) | **Status bar:** the window's account and a short form of its email (`Work · alex@acme`), in its colour. Hover for email, organisation and plan; click to switch. If the account isn't signed in yet, it's highlighted and a click starts sign-in. |
| ![Accounts sidebar](docs/img/screenshot-3-sidebar.png) | **Accounts sidebar:** a small flat list, with this window's account first. Git-style marks show **✓** this window, **★** the default for new windows and **!** not signed in. Hover for Use here, Open in new window, ☆ Default and Edit; click for every action. |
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

## FAQ

**How do I use two Claude Code accounts at the same time in VS Code?**
Install Switchboard, add your second account and sign in once. Then use **Open in New Window as…**. Each window runs Claude Code with its own account.

**How do I switch Claude Code accounts without logging out?**
Click the account in the status bar, or press `⌘⌥⇧C` / `Ctrl+Alt+Shift+C`, and pick another. Every account stays signed in; only that window's extensions restart for a second.

**Why doesn't `CLAUDE_CONFIG_DIR` work with the Claude Code VS Code extension?**
The panel inherits the VS Code window's environment, not your terminal's, and the `claudeCode.environmentVariables` setting applies to every window. Switchboard sets `CLAUDE_CONFIG_DIR` per window, before Claude Code starts. See [the guide](https://hanif-mianjee.github.io/claude-switchboard/multiple-claude-code-accounts.html).

**Will I lose my conversations when I switch?**
No. All accounts share `~/.claude/projects`, so every chat shows up in every account and can be resumed from any of them.

**Does it read or store my Claude tokens?**
Never. Claude Code keeps each account's login itself (on macOS, a separate Keychain entry per account). Switchboard only checks whether a login exists.

**Does it work in Cursor, VSCodium or Windsurf?**
Yes, from Open VSX, as long as the Claude Code extension is installed in the same editor.

## Documentation

- [User guide](docs/USER_GUIDE.md): every feature, step by step
- [How it works](docs/HOW_IT_WORKS.md): design, files and the facts it relies on
- [Troubleshooting](docs/TROUBLESHOOTING.md): Doctor messages and common questions
- [Development](docs/DEVELOPMENT.md): build, test, contribute
- [Multiple Claude Code accounts: the guide](https://hanif-mianjee.github.io/claude-switchboard/multiple-claude-code-accounts.html): CLI aliases vs separate users vs Switchboard
- [Marketing](docs/MARKETING.md): where to share it and ready-made posts
- [Publishing](PUBLISHING.md): versioning with bump2version, and Marketplace / Open VSX / GitHub releases
- [Changelog](CHANGELOG.md)

## Limits

- Switching restarts the extensions in that window, so a reply that is streaming at that moment is interrupted (Claude Code offers to continue it).
- In remote windows (SSH, WSL, containers), accounts live on the remote machine, where Claude Code runs.
- On Windows without Developer Mode, shared *files* such as `settings.json` can't be linked. Folders, including conversations, still are, and Doctor tells you which files aren't shared.

## License

[MIT](LICENSE) © Hanif Mianjee.
