# Changelog

## 0.3.1 — 2026-12-11

- **Sidebar is a flat native list again**, like 0.2.0. The 0.3.0 card view was too wide and could scroll sideways, so it's gone. Nothing expands: this window's account comes first, then the other accounts and **Add account**. Each row shows its icon, name and short email; hover it for full details.
- **Git-style marks** at the end of each row: **✓** this window (name in the account's colour), **★** default for new windows, **!** not signed in (name in the warning colour). The activity-bar icon shows a count of accounts waiting for a sign-in, and a one-line hint appears above the list when this window's account needs attention.
- Hover buttons on each account: Sign in (when needed), Use in This Window, Open in New Window, ☆ Make Default for New Windows, Edit. Clicking an account, or right-clicking it, opens every action, including removing a folder rule.
- The Codicons font dependency is removed, since nothing needs it now.

## 0.3.0 — 2026-12-11

- **New Accounts sidebar with cards.** Each account shows its icon, name, email, organisation and plan, folder rules and folder. The window's account is highlighted with **In use here**. Each card has **Use here** / **Sign in**, plus new-window, edit and ⋯ buttons; right-click a card for every action. The old one-line list is still available as **Compact List** (hidden by default).
- **Make any account the default for new windows** with the ☆ on its card, from the right-click menu, Edit Account, or the sidebar's `⋯` menu. Click ★ again to go back to the original account.
- **Status bar shows the email** in a short form next to the name (`Work · alex@acme`). The new setting `claudeSwitchboard.statusBar.email` is `short` (default), `full` or `hidden`, and replaces `statusBar.showEmail`.
- **More sidebar actions:** Switch, folder rules, new-window default, Open in New Window, Getting started, What's new and Settings in the view's title bar and `⋯` menu; an **Account Actions…** menu for every account.
- Add Account names the account in the colour and icon steps.
- Store images updated for the new sidebar and status bar.

## 0.2.0 — 2026-12-10

- **Fix:** clicking the status bar when the window's account isn't signed in now starts sign-in. The item is highlighted (`<name> · Sign in`) and opens the sign-in options: the Claude Code panel, a terminal, or another account.
- **New: Edit Account.** One menu for name, colour, icon, sign-in, new-window default, folder rules, terminal command, folder and delete. Open it by clicking an account in the sidebar, with its ✏️ button, or from the status bar tooltip.
- **New: account icons** (Work, Home, Team, Startup, Lab, and more), shown in the status bar, sidebar, switcher and terminal tabs.
- **New:** Sign In… command, and a sign-in button on sidebar rows that need it.
- The add-account wizard now asks for an icon.
- **New:** a welcome page on first install and a *what's new* page after minor/major updates (Welcome & Getting Started and What's New commands).
- Versioning with bump2version (`npm run bump -- patch|minor|major`), plus a publishing guide, marketing site and store images.
- The "Claude Code started before Switchboard" warning only appears when it matters (non-default accounts).
- Docs: user guide, how it works, troubleshooting and development guides in `docs/`.

## 0.1.0 — 2026-12-10

- First release: one Claude Code account per VS Code window, shared conversation history.
- Accounts sidebar, status bar indicator, command palette and keyboard shortcut.
- Add, rename, recolour and delete accounts; "Open in New Window as…"; per-folder rules; default account for new windows.
- Terminals follow the window's account; "Sign in from terminal" and "Copy terminal command".
- Doctor with one-click repair; "Remove All Switchboard Data"; full revert on uninstall.
