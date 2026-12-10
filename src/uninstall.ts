/**
 * Runs via the `vscode:uninstall` hook after VS Code fully uninstalls the
 * extension (plain Node, no VS Code API). Performs the full revert: extra
 * accounts' folders and Keychain logins are removed; ~/.claude, ~/.claude.json,
 * the default login and all conversations are left in place.
 */
import { revertAll } from './core/profiles';

revertAll((line) => console.log(`[claude-switchboard] ${line}`))
  .then(() => console.log('[claude-switchboard] uninstall clean-up finished'))
  .catch((e) => {
    console.error('[claude-switchboard] uninstall clean-up failed:', e);
    process.exitCode = 1;
  });
