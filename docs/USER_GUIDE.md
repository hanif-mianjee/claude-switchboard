# Claude Switchboard user guide

This guide covers everything you can do with Claude Switchboard, in the order you will probably need it.

- [Concepts](#concepts)
- [Install](#install)
- [Where to find things](#where-to-find-things)
- [Add an account](#add-an-account)
- [Sign in](#sign-in)
- [Switch the account of a window](#switch-the-account-of-a-window)
- [Use two accounts at the same time](#use-two-accounts-at-the-same-time)
- [Edit an account](#edit-an-account)
- [Folder rules and the new-window default](#folder-rules-and-the-new-window-default)
- [Terminals and the claude CLI](#terminals-and-the-claude-cli)
- [Delete an account](#delete-an-account)
- [Doctor](#doctor)
- [Remove everything and uninstall](#remove-everything-and-uninstall)
- [Settings](#settings)
- [Commands and shortcuts](#commands-and-shortcuts)

## Concepts

- **Account.** One Claude sign-in. Each account has a name, a colour and an icon.
- **Default.** The account you already had before installing Switchboard: your normal `~/.claude` folder and login. Switchboard never changes or deletes it. You can rename it and change its colour and icon.
- **Window account.** Each VS Code window uses exactly one account. Different windows can use different accounts at the same time.
- **Shared history.** Every account reads and writes the same conversation history, settings, `CLAUDE.md`, skills, agents, commands and plugins. Only the login and account-specific data are separate.

## Install

1. Build the extension (see [DEVELOPMENT.md](DEVELOPMENT.md)) or use a `.vsix` you were given.
2. Install it:

   ```sh
   code --install-extension claude-switchboard-0.3.1.vsix
   ```

3. Reload any VS Code window that was already open, so Switchboard starts before Claude Code in it.

## Where to find things

| Place | What it shows | What clicking does |
| --- | --- | --- |
| **Status bar** (bottom left) | The window's account and a short form of its email, for example `💼 Work · alex@acme`, in its colour. It is highlighted with **· Sign in** when the account has no login yet. | Not signed in: opens the sign-in options. Signed in: opens the account switcher. Hover for full email, organisation, plan and quick links. |
| **Activity bar → Claude Switchboard → Accounts** | A flat list: this window's account first, then the other accounts and **Add account**. Each row shows icon, name and short email, with **✓** (this window), **★** (default for new windows) or **!** (not signed in) at the end. A count on the activity-bar icon shows accounts waiting for a sign-in. | **Click** an account for all its actions. Hover buttons: **Sign in** (if needed), **Use in This Window**, **Open in New Window**, ☆ **Make Default for New Windows**, **Edit**. Right-click works too. |
| **Command palette** | Every command starts with `Claude Switchboard:` | |
| **Keyboard** | `Cmd+Alt+Shift+C` (macOS) or `Ctrl+Alt+Shift+C` | Opens the account switcher. |

## Add an account

1. Click **＋** in the Switchboard sidebar, or run **Claude Switchboard: Add Account…**.
2. Follow the four steps: **name**, then **colour**, then **icon**, then how to sign in:
   - **Use it in this window and sign in.** Extensions restart in this window and Claude Code shows its own sign-in screen.
   - **Open a new window with it.** This window keeps its account; you sign in in the new window.
   - **Sign in from a terminal.** Opens a terminal that runs `claude` with the new account.
   - **Later.**

New accounts start with your MCP servers, trusted folders and onboarding state copied from the Default account, so they work like your existing setup from the first message. Your identity and private data are not copied.

## Sign in

An account has no login until you sign in once. You can tell when:

- the status bar is highlighted and reads `<name> · Sign in`;
- the sidebar row says **not signed in**.

To sign in, do any one of these:

- **Click the highlighted status bar item**, then choose **Sign in with the Claude Code panel**. Claude Code opens in this window and shows its sign-in screen for this account.
- Click the **sign-in** button on the account's row in the sidebar.
- Run **Claude Switchboard: Sign In…**.
- Choose **Sign in from a terminal** in any of the above. A terminal runs `claude` for that account; type `/login` if it does not ask by itself.

The sign-in itself is Claude Code's own: Switchboard never sees your password or tokens. Once you have signed in, the status bar shows the account normally within a second or two. Each account stays signed in from then on, including after restarts.

## Switch the account of a window

1. Click the status bar item, press `Cmd/Ctrl+Alt+Shift+C`, or use the **Use in This Window** button in the sidebar.
2. Pick the account and confirm.

The window's extensions restart (about a second) so Claude Code picks up the new account:

- Open editors and terminals stay.
- A Claude reply that was streaming at that moment is interrupted, and Claude Code offers to continue it.
- Every past conversation is still in Claude Code's session list, because history is shared by all accounts.
- Other windows are not affected.

The choice is remembered for this window and folder, including after VS Code restarts.

## Use two accounts at the same time

Use **Open in New Window as…** (sidebar button, right-click menu, or command), pick an account, then pick a folder or **Empty window**. The new window opens already using that account, while this window keeps its own.

> If the folder you choose is already open in another window, VS Code focuses that window instead of opening a new one. Switch the account there with the status bar.

## Edit an account

Open **Edit Account** in any of these ways:

- click ✏️ on its row in the Accounts sidebar;
- right-click it and choose **Edit Account…**;
- choose **Edit this account…** in the switcher;
- use the **Edit** link in the status bar tooltip.

The menu stays open after each change, so you can adjust several things in one go:

| Item | What it does |
| --- | --- |
| **Name** | Rename the account. Names must be unique, up to 40 characters. |
| **Colour** | Tints the status bar, the sidebar icon and the terminal tab. |
| **Icon** | Person, Work, Home, Team, Startup, Lab, School, and more. |
| **Sign-in** | Shows who it is signed in as, or offers the sign-in options. |
| **New windows** | Make this the account for new windows that have no choice of their own. Select again to go back to Default. |
| **Folder rules** | See, add or remove folders that always open with this account. |
| **Copy terminal command** | Copies a command that runs `claude` as this account in any terminal. |
| **Reveal account folder** | Shows the account's folder in Finder or Explorer. |
| **Delete account…** | See [Delete an account](#delete-an-account). Not offered for Default. |

Renaming, recolouring or changing the icon never affects the login, the conversations, or which windows use the account.

## The Accounts sidebar

It's kept simple and small: one row per account, showing its **icon** in its colour, its **name** and a short form of its **email**. A tiny letter at the end of the row tells you its state, the same way the Git view marks changed files:

| Mark | Meaning |
| --- | --- |
| **✓**, name in the account's colour | The account this window uses |
| **★** | The default for new windows |
| **!**, name in the warning colour | Not signed in yet |

When an account still needs a sign-in, the Switchboard icon in the activity bar shows a count, and a one-line hint appears above the list if it's this window's account. Hover a row for the full details, including its folder.

The list is flat and nothing expands: **this window's account comes first**, then your other accounts and **Add account**. Hover a row for its full email, organisation and plan, folder rules and folder.

Hovering a row shows buttons for **Sign in** (only when needed), **Use in This Window**, **Open in New Window**, **Make Default for New Windows** (☆) and **Edit**. **Click** a row, or right-click it, for every action: also sign in, folder rules (add or remove), rename, colour, icon, terminal, reveal folder and delete.

The view's title bar has **Add**, **Switch**, **Doctor** and **Refresh**. Its `⋯` menu has folder rules, the new-window default, Open in New Window, Getting started, What's new, Settings and Remove All.

## Folder rules and the new-window default

Switchboard picks the account for a window in this order:

1. An account you chose with **Open in New Window as…** for that window.
2. An account you chose earlier in that window.
3. `CLAUDE_CONFIG_DIR`, if VS Code itself was started with it set (shown as **External** when it isn't one of your accounts).
4. A **folder rule**: the most specific rule containing the window's folder wins.
5. The **new-window default**: the account with the ★. Set it with the ☆ on its row, **Make Default for New Windows**, or Edit Account → New windows.
6. **Default**.

**Folder rules** are the hands-free option. For example, add `~/code/client-x` to the *Client X* account and every project under that folder opens with it. Add a rule from **Edit Account → Folder rules**, or with **Always Use for a Folder…**. Rules appear under their account in the sidebar, with a ✕ to remove them.

## Terminals and the claude CLI

Integrated terminals opened in a window automatically use that window's account, so running `claude` there matches the Claude Code panel. (Terminals that were already open before a switch keep the old account; open a new one.)

For terminals outside VS Code, use **Copy Terminal Command**. It gives you, for example:

```sh
env CLAUDE_CONFIG_DIR='/Users/you/.claude-switchboard/profiles/work' claude
```

## Delete an account

Right-click the account and choose **Delete Account…**, or use **Edit Account → Delete account…**. Deleting:

- signs that account out of Claude Code on this computer (its Keychain login is removed on macOS);
- removes its folder `~/.claude-switchboard/profiles/<id>`;
- **keeps every conversation**, because they live in the shared `~/.claude`;
- removes its folder rules.

A window that was using the deleted account switches to Default.

## Doctor

**Run Doctor** (the pulse icon in the sidebar) checks:

- that this window really uses the account it shows;
- that nothing overrides Switchboard, namely `CLAUDE_CONFIG_DIR` in the `claudeCode.environmentVariables` setting or in `~/.claude/settings.json`, or a `claudeCode.claudeProcessWrapper`;
- that each account is signed in;
- that each account's shared items still point at `~/.claude`;
- that there are no leftover folders.

It writes a report to the **Claude Switchboard** output panel and offers **Repair** for anything it can fix. It also runs silently a few seconds after each window starts and only speaks up when something needs fixing. See [TROUBLESHOOTING.md](TROUBLESHOOTING.md) for what each message means.

## Remove everything and uninstall

- **Remove All Switchboard Data…** (in the sidebar's `…` menu) shows exactly what will be removed, then signs out every extra account and deletes `~/.claude-switchboard`. Your Default account, `~/.claude`, `~/.claude.json` and all conversations stay. Afterwards it offers to uninstall the extension too.
- **Uninstalling** the extension does the same clean-up automatically when VS Code finishes the uninstall. Claude Code is then exactly as it was before Switchboard.

## Settings

All settings are user-level (a workspace can't change them).

| Setting | Default | Meaning |
| --- | --- | --- |
| `claudeSwitchboard.confirmBeforeSwitch` | `true` | Ask before restarting extensions to switch a window's account. |
| `claudeSwitchboard.statusBar.email` | `short` | How the email appears next to the account name: `short` (`alex@acme`), `full` (`alex@acme.dev`), or `hidden` (name only, handy when you share your screen). |
| `claudeSwitchboard.statusBar.colorize` | `true` | Tint the status bar name with the account colour. |

## Commands and shortcuts

| Command | Shortcut |
| --- | --- |
| Switch Account… | `Cmd/Ctrl+Alt+Shift+C` |
| Add Account… | |
| Edit Account… | |
| Sign In… | |
| Use in This Window | |
| Open in New Window as… | |
| Always Use for a Folder… / Remove Folder Rule | |
| Use for New Windows | |
| Rename… / Change Colour… / Change Icon… | |
| Sign In from Terminal / Copy Terminal Command | |
| Reveal Account Folder | |
| Delete Account… | |
| Run Doctor | |
| Remove All Switchboard Data… | |
