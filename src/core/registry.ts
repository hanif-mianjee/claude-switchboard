import * as fs from 'fs';
import * as path from 'path';
import { DEFAULT_PROFILE_ID, PROFILE_ID_RE, registryFile, switchboardRoot } from './paths';

export interface ProfileMeta {
  id: string;
  name: string;
  /** A VS Code theme colour id such as `charts.blue`. */
  color: string;
  /** A codicon name such as `briefcase`, shown in the status bar and sidebar. */
  icon: string;
  createdAt: string;
}

export interface FolderRule {
  /** Folder path; `~` is allowed. Windows opened inside it use `profileId`. */
  folder: string;
  profileId: string;
}

export interface Registry {
  version: 1;
  profiles: ProfileMeta[];
  defaultName: string;
  defaultColor: string;
  defaultIcon: string;
  /** Profile used by windows that have no choice of their own. */
  newWindowProfile: string;
  folderRules: FolderRule[];
  /** Shared items a profile intentionally keeps separate (`<id>/<item>`), so Doctor stops flagging them. */
  unshared: string[];
  /** Folders this extension created inside ~/.claude; removed on uninstall if still empty. */
  createdInMain: string[];
}

export const COLORS: { id: string; label: string }[] = [
  { id: 'charts.blue', label: 'Blue' },
  { id: 'charts.green', label: 'Green' },
  { id: 'charts.purple', label: 'Purple' },
  { id: 'charts.orange', label: 'Orange' },
  { id: 'charts.red', label: 'Red' },
  { id: 'charts.yellow', label: 'Yellow' },
  { id: 'charts.foreground', label: 'Neutral' },
];

/** Codicons offered for accounts. All exist in VS Code's built-in icon font. */
export const ICONS: { id: string; label: string }[] = [
  { id: 'account', label: 'Person' },
  { id: 'briefcase', label: 'Work' },
  { id: 'home', label: 'Home' },
  { id: 'organization', label: 'Team' },
  { id: 'rocket', label: 'Startup' },
  { id: 'beaker', label: 'Lab' },
  { id: 'mortar-board', label: 'School' },
  { id: 'heart', label: 'Personal' },
  { id: 'star-full', label: 'Star' },
  { id: 'flame', label: 'Flame' },
  { id: 'zap', label: 'Zap' },
  { id: 'globe', label: 'Globe' },
  { id: 'shield', label: 'Shield' },
  { id: 'coffee', label: 'Coffee' },
  { id: 'code', label: 'Code' },
];

const ICON_IDS = new Set(ICONS.map((i) => i.id));
export const safeIcon = (v: unknown, fallback = 'account'): string => (typeof v === 'string' && ICON_IDS.has(v) ? v : fallback);

export function emptyRegistry(): Registry {
  return {
    version: 1,
    profiles: [],
    defaultName: 'Default',
    defaultColor: 'charts.foreground',
    defaultIcon: 'account',
    newWindowProfile: DEFAULT_PROFILE_ID,
    folderRules: [],
    unshared: [],
    createdInMain: [],
  };
}

const isStr = (v: unknown): v is string => typeof v === 'string';

/** Reads the registry, tolerating a missing or damaged file (never throws). */
export function readRegistry(): Registry {
  const reg = emptyRegistry();
  let raw: any;
  try {
    raw = JSON.parse(fs.readFileSync(registryFile(), 'utf8'));
  } catch {
    return reg;
  }
  if (!raw || typeof raw !== 'object') return reg;
  if (Array.isArray(raw.profiles)) {
    const seen = new Set<string>();
    for (const p of raw.profiles) {
      if (!p || !isStr(p.id) || !PROFILE_ID_RE.test(p.id) || p.id === DEFAULT_PROFILE_ID || seen.has(p.id)) continue;
      seen.add(p.id);
      reg.profiles.push({
        id: p.id,
        name: isStr(p.name) && p.name.trim() ? p.name.trim().slice(0, 40) : p.id,
        color: isStr(p.color) ? p.color : 'charts.blue',
        icon: safeIcon(p.icon),
        createdAt: isStr(p.createdAt) ? p.createdAt : new Date(0).toISOString(),
      });
    }
  }
  if (isStr(raw.defaultName) && raw.defaultName.trim()) reg.defaultName = raw.defaultName.trim().slice(0, 40);
  if (isStr(raw.defaultColor)) reg.defaultColor = raw.defaultColor;
  reg.defaultIcon = safeIcon(raw.defaultIcon);
  if (isStr(raw.newWindowProfile)) reg.newWindowProfile = raw.newWindowProfile;
  if (Array.isArray(raw.folderRules)) {
    reg.folderRules = raw.folderRules.filter((r: any) => r && isStr(r.folder) && isStr(r.profileId));
  }
  if (Array.isArray(raw.unshared)) reg.unshared = raw.unshared.filter(isStr);
  if (Array.isArray(raw.createdInMain)) reg.createdInMain = raw.createdInMain.filter(isStr);
  return reg;
}

/** Atomic write (temp file + rename) so concurrent windows never see half a file. */
export function writeRegistry(reg: Registry): void {
  fs.mkdirSync(switchboardRoot(), { recursive: true, mode: 0o700 });
  const file = registryFile();
  const tmp = path.join(path.dirname(file), `.profiles.${process.pid}.${Date.now()}.tmp`);
  fs.writeFileSync(tmp, JSON.stringify(reg, null, 2) + '\n', { mode: 0o600 });
  fs.renameSync(tmp, file);
}

/** Read-modify-write helper. */
export function updateRegistry(fn: (reg: Registry) => void): Registry {
  const reg = readRegistry();
  fn(reg);
  writeRegistry(reg);
  return reg;
}

/** Turns a display name into a unique, safe id ("Work – ACME" → "work-acme"). */
export function makeProfileId(name: string, taken: Iterable<string>): string {
  const used = new Set(taken);
  used.add(DEFAULT_PROFILE_ID);
  let base = name
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 24)
    .replace(/-+$/g, '');
  if (!base) base = 'account';
  let id = base;
  for (let n = 2; used.has(id); n++) id = `${base}-${n}`;
  return id;
}
