# Troubleshooting

Start with **Claude Switchboard: Run Doctor**. It explains most problems and repairs the ones it can. Its report is in the **Claude Switchboard** output panel.

## Common questions

### The status bar says "· Sign in"

The account in this window has no login yet. Click the status bar item and choose **Sign in with the Claude Code panel**. Claude Code then shows its sign-in screen. Once you finish, the status bar updates on its own; if it doesn't, click the refresh button in the Switchboard sidebar.

If the Claude Code panel shows your *other* account instead of a sign-in screen, Claude Code started before Switchboard in this window. Reload the window (**Developer: Reload Window**).

### Claude Code still shows the old account after switching

- Check the status bar. It shows what this window should use.
- Run Doctor. If it reports that `claudeCode.environmentVariables` or `~/.claude/settings.json` sets `CLAUDE_CONFIG_DIR`, remove that entry. It forces one folder on every window and overrides Switchboard.
- If Doctor says *Claude Code started before Switchboard*, reload the window.

### I can't see a conversation from another account

All accounts share `~/.claude/projects`, so conversations show up in every account. If one is missing, run Doctor. A **"projects is a separate folder, not shared"** message means the link was replaced by a real folder. **Repair** merges it back into `~/.claude/projects` without overwriting anything.

### Doctor says "settings.json is no longer shared"

Claude Code saved that file in a way that replaced the link with a real file, so this account now has its own copy. Choose:

- **Share Again.** The account uses `~/.claude/settings.json` again. Its own copy is kept as `~/.claude/settings.json.rescued-<account>` if it differs.
- **Keep Separate.** This account keeps its own settings, and Doctor stops warning.

### "Open in New Window as…" opened the window with the wrong account

VS Code focuses an existing window if the folder is already open somewhere, and that window keeps its own account. Switch it with the status bar. The hand-off also expires after 2 minutes, in case the new window took very long to start.

### A terminal uses the wrong account

Terminals that were open before you switched keep the old account; open a new terminal. Terminals outside VS Code use your normal default unless you run the command from **Copy Terminal Command**.

### The status bar says "Claude: External"

VS Code was started with `CLAUDE_CONFIG_DIR` set to a folder that isn't one of your Switchboard accounts, for example from a shell profile. Switchboard leaves it alone. Pick an account from the status bar to override it for this window, or remove the variable from your shell profile.

### Remote windows (SSH, WSL, Dev Containers)

Switchboard runs on the same side as Claude Code, so in a remote window the accounts and logins live on the remote machine. Add and sign in to accounts there separately.

### Windows: some files aren't shared

Windows only allows file links with Developer Mode on. Folders, including your conversations, are still shared through junctions. Doctor lists the files that aren't linked; turn on Developer Mode and click **Repair** to link them.

## Doctor messages

| Message | Meaning | Fix |
| --- | --- | --- |
| `CLAUDE_CONFIG_DIR is … but should be …` | Something changed the environment after Switchboard set it | Reload the window |
| `Claude Code started before Switchboard` | Claude Code may still use the previous account | Reload the window |
| `claudeCode.environmentVariables sets CLAUDE_CONFIG_DIR` | A user setting forces one folder for every window | Remove it from your user `settings.json` |
| `~/.claude/settings.json sets env.CLAUDE_CONFIG_DIR` | Same, from Claude Code's settings | Remove it |
| `claudeCode.claudeProcessWrapper is set` | A wrapper program starts Claude Code and could change the folder | Check that the wrapper keeps `CLAUDE_CONFIG_DIR` |
| `Not signed in yet` | The account has never been signed in | Sign in (see above) |
| `… is not linked yet` | A shared item appeared in `~/.claude` after the account was made | Repair |
| `… is a separate folder, not shared` | A real folder replaced a link | Repair (merges, never overwrites) |
| `… points to the wrong place` | A link was changed by hand | Repair |
| `Profile folder is missing` | The account's folder was deleted outside Switchboard | Repair recreates it; sign in again |
| `Folder without an account` | A leftover from a deleted account | Repair removes it (rescuing any conversations) |

## Reset and start over

Run **Remove All Switchboard Data…**. It signs out every extra account and deletes `~/.claude-switchboard`. Your Default account and every conversation stay.

## Collecting information for a bug report

1. Run Doctor and copy the **Claude Switchboard** output.
2. Run **Developer: Show Logs… → Extension Host** and look for lines mentioning `claude-switchboard`.
3. List the account folder without showing secrets: `ls -la ~/.claude-switchboard/profiles/<id>`.

Never share `.claude.json`, `.credentials.json` or Keychain contents.
