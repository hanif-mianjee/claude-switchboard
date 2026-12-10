# Developing Claude Switchboard

## Requirements

- Node.js 20 or later
- VS Code 1.90 or later, with the Claude Code extension for manual testing

## Build, test, package

```sh
npm install
npm run compile     # TypeScript → out/
npm test            # compile + node --test (no VS Code needed)
npm run package     # → claude-switchboard-<version>.vsix
code --install-extension claude-switchboard-<version>.vsix
```

To try changes without installing, press **F5** in VS Code. This opens an Extension Development Host with the extension loaded from source.

## Project layout

```
src/
  extension.ts       activation: apply the account first, then UI
  state.ts           per-window resolution and environment
  commands.ts        every command, the sign-in flow and the Edit hub
  ui/                status bar, sidebar tree, Doctor
  core/              plain Node, no VS Code API: used by the uninstall hook and tests
  uninstall.ts       vscode:uninstall entry point
test/core.test.ts    unit tests (node:test) against a scratch home folder
resources/           activity bar icon
docs/                user guide, design, troubleshooting, original plan
```

## Rules for changes

These rules keep the extension trustworthy. Please keep them.

1. **Never write Claude Code's configuration:** no `claudeCode.*` settings, `~/.claude/settings.json` or `~/.claude.json`.
2. **Never read a token.** Keychain calls are limited to "does it exist" and "delete it".
3. **No shell.** Use `execFile` with an argument array. Never put user-provided text into a command line.
4. **Never delete outside `~/.claude-switchboard`.** Use `safeRemove` and the rescue helpers, which never follow links.
5. **Keep `activate()`'s first step synchronous.** It must set `CLAUDE_CONFIG_DIR` before Claude Code activates.
6. **Keep `src/core` free of `vscode` imports,** so the uninstall hook and the tests can use it.
7. **Keep it free of runtime dependencies.**

## Tests

`CLAUDE_SWITCHBOARD_HOME` redirects every path to a scratch folder, so the tests never touch your real `~/.claude`. They cover:

- registry parsing and sanitising (ids, icons);
- the seed allowlist (no identity is copied);
- profile creation and links, and that existing files in `~/.claude` are unchanged;
- Doctor repairs: diverged files and folders are merged without overwriting;
- safe removal: refusing outside paths, keeping link targets, rescuing stray conversations;
- full revert: `~/.claude` byte-for-byte as before, and created folders kept if you used them;
- resolution order, folder-rule matching and hand-off;
- Keychain naming and shell quoting of the CLI command.

Testing the uninstall hook by hand against a scratch home:

```sh
SCRATCH=$(mktemp -d); mkdir -p "$SCRATCH/.claude/projects"
CLAUDE_SWITCHBOARD_HOME="$SCRATCH" node -e "require('./out/src/core/profiles').createProfile('Test','charts.blue')"
CLAUDE_SWITCHBOARD_HOME="$SCRATCH" node out/src/uninstall.js
ls -la "$SCRATCH" "$SCRATCH/.claude"    # .claude-switchboard is gone; .claude unchanged
```

## Manual end-to-end checklist

1. Install the `.vsix` and reload windows.
2. **Add Account** → *Use it in this window and sign in*. The status bar shows `· Sign in` with a highlight; clicking it opens the sign-in options; sign in through the Claude Code panel.
3. `security find-generic-password -s "Claude Code-credentials-<hash>"` finds the new item, and the plain `Claude Code-credentials` item is unchanged.
4. **Open in New Window as… → Default**. Chat in both windows at the same time with different accounts.
5. Old conversations appear in both. Switch a window back and forth and resume a conversation started under the other account.
6. Run `claude` in an integrated terminal; it uses the window's account.
7. **Edit Account**: rename, recolour and change the icon. The status bar and sidebar update in every window.
8. **Run Doctor** reports no issues.
9. **Remove All Switchboard Data**. `~/.claude-switchboard` is gone, Default still works, and conversations are intact.

## Releasing

1. Bump `version` in `package.json` and add a `CHANGELOG.md` entry.
2. Run `npm test && npm run package`.
3. Tag the release `vX.Y.Z` and attach the `.vsix` to a GitHub release.
