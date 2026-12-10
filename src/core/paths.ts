import * as os from 'os';
import * as path from 'path';

/**
 * All filesystem locations used by Claude Switchboard.
 *
 * Everything is computed lazily so tests (and the uninstall script) can point
 * the whole extension at a scratch directory with CLAUDE_SWITCHBOARD_HOME.
 */

export const DEFAULT_PROFILE_ID = 'default';

/** Profile ids are used as folder names; keep them boring and safe. */
export const PROFILE_ID_RE = /^[a-z0-9](?:[a-z0-9-]{0,30}[a-z0-9])?$/;

export function homeDir(): string {
  return process.env.CLAUDE_SWITCHBOARD_HOME || os.homedir();
}

/** Claude Code's own default config dir (`~/.claude`). Never modified by us except for creating missing shared folders. */
export function mainConfigDir(): string {
  return path.join(homeDir(), '.claude');
}

/** Claude Code's default global state file (`~/.claude.json`). Read-only for us. */
export function mainGlobalJson(): string {
  return path.join(homeDir(), '.claude.json');
}

/** Root of everything this extension owns. Removing it removes all profiles. */
export function switchboardRoot(): string {
  return path.join(homeDir(), '.claude-switchboard');
}

export function profilesRoot(): string {
  return path.join(switchboardRoot(), 'profiles');
}

export function registryFile(): string {
  return path.join(switchboardRoot(), 'profiles.json');
}

export function handoffFile(): string {
  return path.join(switchboardRoot(), 'handoff.json');
}

export function profileDir(id: string): string {
  if (!PROFILE_ID_RE.test(id)) {
    throw new Error(`Invalid profile id: ${JSON.stringify(id)}`);
  }
  return path.join(profilesRoot(), id);
}

/** `.claude.json` location for a config dir, mirroring Claude Code's own rule. */
export function globalJsonFor(configDir: string | undefined): string {
  return configDir ? path.join(configDir, '.claude.json') : mainGlobalJson();
}

/** True when `child` is strictly inside `parent` (after resolving `..`). */
export function isInside(child: string, parent: string): boolean {
  const rel = path.relative(path.resolve(parent), path.resolve(child));
  return rel !== '' && !rel.startsWith('..') && !path.isAbsolute(rel);
}

export function expandHome(p: string): string {
  if (p === '~') return homeDir();
  if (p.startsWith('~/') || p.startsWith('~\\')) return path.join(homeDir(), p.slice(2));
  return p;
}

/** Normalises a folder path for comparisons (case-insensitive on macOS/Windows). */
export function folderKey(p: string): string {
  let r = path.resolve(expandHome(p));
  if (r.length > 1 && (r.endsWith('/') || r.endsWith('\\'))) r = r.slice(0, -1);
  return process.platform === 'linux' ? r : r.toLowerCase();
}
