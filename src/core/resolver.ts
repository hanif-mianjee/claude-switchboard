import * as path from 'path';
import { DEFAULT_PROFILE_ID, folderKey } from './paths';
import { FolderRule } from './registry';

export type ResolutionSource =
  | 'handoff' // "Open in New Window as…" from another window
  | 'window' // chosen in this window earlier
  | 'environment' // VS Code was started with CLAUDE_CONFIG_DIR set
  | 'folderRule'
  | 'newWindowDefault'
  | 'fallback';

export type Resolution =
  | { kind: 'profile'; id: string; source: ResolutionSource; rule?: FolderRule }
  /** CLAUDE_CONFIG_DIR came from outside and isn't one of ours: leave it alone. */
  | { kind: 'external'; dir: string; source: 'environment' };

export interface ResolveInput {
  handoff?: string;
  windowChoice?: string;
  /** CLAUDE_CONFIG_DIR the extension host was started with, if any. */
  externalDir?: string;
  /** Folders open in this window. */
  folders: string[];
  rules: FolderRule[];
  newWindowProfile?: string;
  isKnown: (id: string) => boolean;
  /** Maps a config dir back to a profile id (including the default ~/.claude). */
  idForDir: (dir: string) => string | undefined;
}

/** Picks the most specific rule (longest folder) that contains any open folder. */
export function matchFolderRule(folders: string[], rules: FolderRule[]): FolderRule | undefined {
  let best: FolderRule | undefined;
  let bestLen = -1;
  for (const rule of rules) {
    const rk = folderKey(rule.folder);
    for (const f of folders) {
      const fk = folderKey(f);
      if ((fk === rk || fk.startsWith(rk + path.sep)) && rk.length > bestLen) {
        best = rule;
        bestLen = rk.length;
      }
    }
  }
  return best;
}

/** Decides which account this window uses. Pure and synchronous. */
export function resolveProfile(input: ResolveInput): Resolution {
  const ok = (id: string | undefined): id is string => !!id && input.isKnown(id);

  if (ok(input.handoff)) return { kind: 'profile', id: input.handoff, source: 'handoff' };
  if (ok(input.windowChoice)) return { kind: 'profile', id: input.windowChoice, source: 'window' };

  if (input.externalDir) {
    const id = input.idForDir(input.externalDir);
    if (ok(id)) return { kind: 'profile', id, source: 'environment' };
    return { kind: 'external', dir: input.externalDir, source: 'environment' };
  }

  const rule = matchFolderRule(input.folders, input.rules.filter((r) => input.isKnown(r.profileId)));
  if (rule) return { kind: 'profile', id: rule.profileId, source: 'folderRule', rule };

  if (ok(input.newWindowProfile) && input.newWindowProfile !== DEFAULT_PROFILE_ID) {
    return { kind: 'profile', id: input.newWindowProfile, source: 'newWindowDefault' };
  }
  return { kind: 'profile', id: DEFAULT_PROFILE_ID, source: 'fallback' };
}
