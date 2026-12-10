import * as fs from 'fs';
import * as path from 'path';
import { folderKey, handoffFile, switchboardRoot } from './paths';

/**
 * "Open in New Window as <profile>": the current window leaves a short-lived
 * note keyed by folder; the new window picks it up while activating.
 * An empty string key means "a new empty window".
 */

const TTL_MS = 2 * 60 * 1000;

interface Entry {
  key: string;
  profileId: string;
  at: number;
}

function read(): Entry[] {
  try {
    const raw = JSON.parse(fs.readFileSync(handoffFile(), 'utf8'));
    return Array.isArray(raw) ? raw.filter((e) => e && typeof e.key === 'string' && typeof e.profileId === 'string') : [];
  } catch {
    return [];
  }
}

function write(entries: Entry[]): void {
  const file = handoffFile();
  if (!entries.length) {
    fs.rmSync(file, { force: true });
    return;
  }
  fs.mkdirSync(switchboardRoot(), { recursive: true, mode: 0o700 });
  const tmp = path.join(path.dirname(file), `.handoff.${process.pid}.${Date.now()}.tmp`);
  fs.writeFileSync(tmp, JSON.stringify(entries), { mode: 0o600 });
  fs.renameSync(tmp, file);
}

export function leaveHandoff(folder: string | undefined, profileId: string): void {
  const key = folder ? folderKey(folder) : '';
  const now = Date.now();
  const entries = read().filter((e) => e.key !== key && now - e.at < TTL_MS);
  entries.push({ key, profileId, at: now });
  write(entries);
}

/** Returns and consumes a fresh hand-off for this window, if one exists. */
export function takeHandoff(folders: string[]): string | undefined {
  const all = read();
  if (!all.length) return undefined;
  const now = Date.now();
  const keys = folders.length ? folders.map(folderKey) : [''];
  const hit = all.find((e) => keys.includes(e.key) && now - e.at < TTL_MS);
  try {
    write(all.filter((e) => e !== hit && now - e.at < TTL_MS));
  } catch {
    // best effort
  }
  return hit?.profileId;
}
