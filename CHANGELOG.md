# Changelog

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
