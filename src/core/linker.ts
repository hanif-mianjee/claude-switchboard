import * as fs from 'fs';
import * as path from 'path';
import { isInside, mainConfigDir, switchboardRoot } from './paths';

/**
 * Shared items: each profile dir holds a link to the item in ~/.claude, so all
 * accounts see the same conversations, settings, skills, plugins, and so on.
 * Anything not listed here (login, .claude.json, org policies, caches) stays per account.
 */
export const SHARED_DIRS = [
  'projects', // conversation transcripts: the reason this exists
  'file-history', // checkpoints / rewind
  'plans',
  'todos',
  'sessions',
  'session-env',
  'shell-snapshots',
  'paste-cache',
  'ide', // lock files the CLI uses to find VS Code
  'skills',
  'agents',
  'commands',
  'output-styles',
  'hooks',
  'plugins',
];

export const SHARED_FILES = ['settings.json', 'CLAUDE.md', 'keybindings.json', 'history.jsonl'];

/** Shared dirs whose content is worth keeping if a profile ever ends up with a real (unlinked) copy. */
export const RESCUE_DIRS = new Set([
  'projects',
  'file-history',
  'plans',
  'todos',
  'skills',
  'agents',
  'commands',
  'output-styles',
  'hooks',
]);

const isWin = process.platform === 'win32';

export function lstatOrNull(p: string): fs.Stats | null {
  try {
    return fs.lstatSync(p);
  } catch {
    return null;
  }
}

function makeLink(target: string, linkPath: string, isDir: boolean): void {
  // Junctions need no admin rights on Windows; elsewhere use a normal symlink.
  fs.symlinkSync(target, linkPath, isDir ? (isWin ? 'junction' : 'dir') : 'file');
}

/** Removes a link without ever touching what it points to. */
function unlinkLink(p: string): void {
  try {
    fs.unlinkSync(p);
  } catch (e) {
    if (isWin) fs.rmdirSync(p); // directory junctions on Windows
    else throw e;
  }
}

export interface LinkReport {
  /** Folders that had to be created inside ~/.claude. */
  createdInMain: string[];
  /** File links the OS refused (e.g. Windows without Developer Mode). */
  failed: string[];
}

/**
 * Creates any missing links in a profile dir. Never replaces or deletes
 * anything that already exists, so it is safe to call on every activation.
 */
export function linkProfile(profileDir: string, opts: { createMissingInMain: boolean }): LinkReport {
  const report: LinkReport = { createdInMain: [], failed: [] };
  const main = mainConfigDir();
  fs.mkdirSync(profileDir, { recursive: true, mode: 0o700 });

  for (const name of SHARED_DIRS) {
    const target = path.join(main, name);
    const link = path.join(profileDir, name);
    if (!lstatOrNull(target)) {
      if (!opts.createMissingInMain) continue;
      fs.mkdirSync(target, { recursive: true });
      report.createdInMain.push(target);
    }
    if (lstatOrNull(link)) continue;
    try {
      makeLink(target, link, true);
    } catch {
      report.failed.push(name);
    }
  }

  for (const name of SHARED_FILES) {
    const target = path.join(main, name);
    const link = path.join(profileDir, name);
    if (!lstatOrNull(target) || lstatOrNull(link)) continue;
    try {
      makeLink(target, link, false);
    } catch {
      report.failed.push(name);
    }
  }
  return report;
}

export type LinkIssueKind =
  /** Link absent although ~/.claude has the item. */
  | 'missing'
  /** A real file/folder sits where the link should be (e.g. replaced by an atomic write). */
  | 'diverged'
  /** A link that points somewhere other than ~/.claude, or nowhere. */
  | 'wrongTarget';

export interface LinkIssue {
  name: string;
  isDir: boolean;
  kind: LinkIssueKind;
}

function realpathOrNull(p: string): string | null {
  try {
    return fs.realpathSync(p);
  } catch {
    return null;
  }
}

export function verifyProfile(profileDir: string): LinkIssue[] {
  const issues: LinkIssue[] = [];
  const main = mainConfigDir();
  const check = (name: string, isDir: boolean) => {
    const link = path.join(profileDir, name);
    const target = path.join(main, name);
    const st = lstatOrNull(link);
    const targetExists = !!lstatOrNull(target);
    if (!st) {
      if (targetExists) issues.push({ name, isDir, kind: 'missing' });
      return;
    }
    if (st.isSymbolicLink()) {
      const a = realpathOrNull(link);
      const b = realpathOrNull(target);
      if (!a || !b || a !== b) issues.push({ name, isDir, kind: 'wrongTarget' });
      return;
    }
    issues.push({ name, isDir, kind: 'diverged' });
  };
  SHARED_DIRS.forEach((n) => check(n, true));
  SHARED_FILES.forEach((n) => check(n, false));
  return issues;
}

/**
 * Recursively deletes `p` without following links: links are unlinked, never
 * entered. Refuses to touch anything outside ~/.claude-switchboard.
 */
export function safeRemove(p: string): void {
  if (!isInside(p, switchboardRoot()) && path.resolve(p) !== path.resolve(switchboardRoot())) {
    throw new Error(`Refusing to delete outside ${switchboardRoot()}: ${p}`);
  }
  removeNoFollow(p);
}

function removeNoFollow(p: string): void {
  const st = lstatOrNull(p);
  if (!st) return;
  if (st.isSymbolicLink()) return unlinkLink(p);
  if (st.isDirectory()) {
    for (const entry of fs.readdirSync(p)) removeNoFollow(path.join(p, entry));
    fs.rmdirSync(p);
    return;
  }
  fs.unlinkSync(p);
}

const MAX_COMPARE_BYTES = 64 * 1024 * 1024;

export function sameContent(a: string, b: string): boolean {
  try {
    const sa = fs.statSync(a);
    const sb = fs.statSync(b);
    if (sa.size !== sb.size || sa.size > MAX_COMPARE_BYTES) return false;
    return fs.readFileSync(a).equals(fs.readFileSync(b));
  } catch {
    return false;
  }
}

function uniquePath(base: string): string {
  if (!lstatOrNull(base)) return base;
  for (let n = 2; ; n++) {
    const p = `${base}-${n}`;
    if (!lstatOrNull(p)) return p;
  }
}

function move(src: string, dst: string): void {
  try {
    fs.renameSync(src, dst);
  } catch (e: any) {
    if (e?.code !== 'EXDEV') throw e;
    fs.cpSync(src, dst, { recursive: true, verbatimSymlinks: true });
    removeNoFollow(src);
  }
}

export interface RescueReport {
  moved: number;
  conflicts: string[];
}

/**
 * Merges the real folder `src` into `dst` without ever overwriting: new
 * entries are moved across, identical files are dropped, and differing files
 * are kept beside the original as `<name>.rescued-<tag>`. Leaves `src` empty.
 */
export function rescueDir(src: string, dst: string, tag: string, report: RescueReport = { moved: 0, conflicts: [] }): RescueReport {
  fs.mkdirSync(dst, { recursive: true });
  for (const entry of fs.readdirSync(src)) {
    const s = path.join(src, entry);
    const d = path.join(dst, entry);
    const st = lstatOrNull(s);
    if (!st) continue;
    if (st.isSymbolicLink()) {
      unlinkLink(s);
      continue;
    }
    const dst_ = lstatOrNull(d);
    if (!dst_) {
      move(s, d);
      report.moved++;
    } else if (st.isDirectory() && dst_.isDirectory() && !dst_.isSymbolicLink()) {
      rescueDir(s, d, tag, report);
      fs.rmdirSync(s);
    } else if (st.isFile() && dst_.isFile() && sameContent(s, d)) {
      fs.unlinkSync(s);
    } else {
      const to = uniquePath(`${d}.rescued-${tag}`);
      move(s, to);
      report.conflicts.push(to);
    }
  }
  return report;
}

/**
 * Saves a diverged shared file next to the original in ~/.claude as
 * `<name>.rescued-<tag>` (only if it differs), then deletes the profile copy.
 * Never writes the live file in ~/.claude.
 */
export function rescueFile(src: string, name: string, tag: string): string | null {
  const target = path.join(mainConfigDir(), name);
  let saved: string | null = null;
  if (!sameContent(src, target)) {
    saved = uniquePath(`${target}.rescued-${tag}`);
    fs.copyFileSync(src, saved);
  }
  fs.unlinkSync(src);
  return saved;
}

/** Makes a diverged/missing/wrong item a proper link again, rescuing any data first. */
export function repairItem(profileDir: string, issue: LinkIssue, tag: string): string[] {
  const notes: string[] = [];
  const link = path.join(profileDir, issue.name);
  const target = path.join(mainConfigDir(), issue.name);
  const st = lstatOrNull(link);
  if (st?.isSymbolicLink()) unlinkLink(link);
  else if (st?.isDirectory()) {
    const r = rescueDir(link, target, tag);
    if (r.moved) notes.push(`moved ${r.moved} item(s) from ${issue.name} into ~/.claude`);
    r.conflicts.forEach((c) => notes.push(`kept a differing copy as ${c}`));
    fs.rmdirSync(link);
  } else if (st && !lstatOrNull(target)) {
    // ~/.claude has no such file yet: this account's copy becomes the shared one.
    move(link, target);
    notes.push(`moved ${issue.name} into ~/.claude so every account shares it`);
  } else if (st) {
    const saved = rescueFile(link, issue.name, tag);
    if (saved) notes.push(`saved this account's copy of ${issue.name} as ${saved}`);
  }
  if (issue.isDir && !lstatOrNull(target)) fs.mkdirSync(target, { recursive: true });
  if (lstatOrNull(target)) makeLink(target, link, issue.isDir);
  return notes;
}
