import { execFile } from 'child_process';
import * as crypto from 'crypto';
import * as fs from 'fs';
import * as path from 'path';

/**
 * Claude Code stores the login for a non-default CLAUDE_CONFIG_DIR in its own
 * macOS Keychain item, named after a hash of the directory path (checked
 * against Claude Code 2.1.x: `Claude Code-credentials-<sha256(dir)[0:8]>`).
 *
 * This module only ever asks whether that item EXISTS, or deletes it when a
 * profile is removed. It never reads a secret (no `-w`/`-g` flags), and it
 * never runs a shell: `execFile` with a fixed binary and an argument array.
 */

const SECURITY = '/usr/bin/security';

export function configDirHash(configDir: string): string {
  return crypto.createHash('sha256').update(configDir.normalize('NFC')).digest('hex').substring(0, 8);
}

/** Keychain service names Claude Code may create for this config dir. */
export function keychainServices(configDir: string): string[] {
  const h = configDirHash(configDir);
  return [`Claude Code-credentials-${h}`, `Claude Code-${h}`];
}

function run(args: string[]): Promise<number> {
  return new Promise((resolve) => {
    execFile(SECURITY, args, { timeout: 10_000, windowsHide: true }, (err) => {
      resolve(err ? (typeof (err as any).code === 'number' ? (err as any).code : 1) : 0);
    });
  });
}

/** Whether Claude Code has a stored login for this profile. */
export async function hasLogin(configDir: string): Promise<boolean> {
  if (process.platform === 'darwin') {
    // Without -w/-g, `find-generic-password` prints only item attributes (no secret, no prompt).
    return (await run(['find-generic-password', '-s', keychainServices(configDir)[0]])) === 0;
  }
  return fs.existsSync(path.join(configDir, '.credentials.json'));
}

/** Deletes this profile's Keychain items (macOS). Returns how many were removed. */
export async function deleteLogins(configDir: string): Promise<number> {
  if (process.platform !== 'darwin') return 0; // elsewhere the login lives in the profile folder itself
  let removed = 0;
  for (const service of keychainServices(configDir)) {
    // An item can exist once per account name; loop until none is left (bounded).
    for (let i = 0; i < 10; i++) {
      if ((await run(['delete-generic-password', '-s', service])) !== 0) break;
      removed++;
    }
  }
  return removed;
}
