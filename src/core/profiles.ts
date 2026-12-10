import * as fs from 'fs';
import * as path from 'path';
import { deleteLogins } from './keychain';
import { lstatOrNull, linkProfile, rescueDir, rescueFile, RESCUE_DIRS, safeRemove, SHARED_FILES } from './linker';
import { DEFAULT_PROFILE_ID, isInside, mainConfigDir, profileDir, profilesRoot, switchboardRoot } from './paths';
import { makeProfileId, ProfileMeta, readRegistry, safeIcon, updateRegistry } from './registry';
import { seedGlobalJson } from './seed';

export type Log = (line: string) => void;

/** Creates a profile folder, seeds it and links it to ~/.claude. */
export function createProfile(name: string, color: string, icon = 'account'): ProfileMeta {
  let meta!: ProfileMeta;
  updateRegistry((reg) => {
    const id = makeProfileId(name, reg.profiles.map((p) => p.id));
    meta = { id, name: name.trim().slice(0, 40), color, icon: safeIcon(icon), createdAt: new Date().toISOString() };
    const dir = profileDir(id);
    fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
    seedGlobalJson(dir);
    const report = linkProfile(dir, { createMissingInMain: true });
    for (const p of report.createdInMain) if (!reg.createdInMain.includes(p)) reg.createdInMain.push(p);
    reg.profiles.push(meta);
  });
  return meta;
}

/** Adds links for shared items that appeared in ~/.claude since the profile was created. */
export function syncAllLinks(): void {
  for (const p of readRegistry().profiles) {
    try {
      linkProfile(profileDir(p.id), { createMissingInMain: false });
    } catch {
      // Doctor reports problems; activation must never fail because of this.
    }
  }
}

/**
 * Removes one profile folder completely:
 *  1. moves any real (unlinked) conversation data into ~/.claude, never overwriting;
 *  2. keeps differing copies of shared files as `<name>.rescued-<id>` in ~/.claude;
 *  3. deletes the profile's own Keychain login (macOS);
 *  4. deletes the folder without following links (link targets are never touched).
 */
export async function removeProfileDir(dir: string, tag: string, log: Log): Promise<void> {
  if (!isInside(dir, profilesRoot())) throw new Error(`Not a profile folder: ${dir}`);
  if (!lstatOrNull(dir)) return;
  const main = mainConfigDir();

  for (const name of RESCUE_DIRS) {
    const p = path.join(dir, name);
    const st = lstatOrNull(p);
    if (st && st.isDirectory() && !st.isSymbolicLink()) {
      const r = rescueDir(p, path.join(main, name), tag);
      if (r.moved) log(`  moved ${r.moved} item(s) from ${name} into ${path.join(main, name)}`);
      r.conflicts.forEach((c) => log(`  kept a differing copy: ${c}`));
    }
  }
  for (const name of SHARED_FILES) {
    const p = path.join(dir, name);
    const st = lstatOrNull(p);
    if (st && st.isFile()) {
      const saved = rescueFile(p, name, tag);
      if (saved) log(`  saved this account's ${name} as ${saved}`);
    }
  }

  const removed = await deleteLogins(dir);
  if (removed) log(`  removed ${removed} Keychain login item(s)`);
  safeRemove(dir);
  log(`  deleted ${dir}`);
}

export async function deleteProfile(id: string, log: Log): Promise<void> {
  if (id === DEFAULT_PROFILE_ID) throw new Error('The Default account is your normal ~/.claude and cannot be deleted.');
  log(`Deleting profile "${id}"`);
  await removeProfileDir(profileDir(id), id, log);
  updateRegistry((reg) => {
    reg.profiles = reg.profiles.filter((p) => p.id !== id);
    reg.folderRules = reg.folderRules.filter((r) => r.profileId !== id);
    reg.unshared = reg.unshared.filter((u) => !u.startsWith(`${id}/`));
    if (reg.newWindowProfile === id) reg.newWindowProfile = DEFAULT_PROFILE_ID;
  });
}

/** What a full revert would remove (for the confirmation preview). */
export function describeRevert(): string[] {
  const lines: string[] = [];
  const root = profilesRoot();
  const dirs = lstatOrNull(root) ? fs.readdirSync(root) : [];
  for (const d of dirs) lines.push(`Account folder and its login: ${path.join(root, d)}`);
  for (const p of readRegistry().createdInMain) lines.push(`Empty folder we created (only if still empty): ${p}`);
  lines.push(`Everything under ${switchboardRoot()}`);
  return lines;
}

/**
 * Full revert, used by "Remove All Switchboard Data" and by the uninstall hook.
 * Leaves ~/.claude, ~/.claude.json and your default login exactly as they were,
 * plus any conversations created while using other accounts.
 */
export async function revertAll(log: Log): Promise<void> {
  const reg = readRegistry();
  const root = profilesRoot();
  const dirs = lstatOrNull(root) ? fs.readdirSync(root) : [];
  for (const d of dirs) {
    const dir = path.join(root, d);
    log(`Removing account folder ${dir}`);
    try {
      await removeProfileDir(dir, d, log);
    } catch (e: any) {
      log(`  ! ${e?.message ?? e}`);
    }
  }
  for (const p of reg.createdInMain) {
    if (!isInside(p, mainConfigDir())) continue;
    try {
      fs.rmdirSync(p); // fails (and so keeps the folder) if anything is inside
      log(`Removed empty folder ${p}`);
    } catch {
      // not empty: it is yours now, keep it
    }
  }
  if (lstatOrNull(switchboardRoot())) {
    safeRemove(switchboardRoot());
    log(`Removed ${switchboardRoot()}`);
  }
}
