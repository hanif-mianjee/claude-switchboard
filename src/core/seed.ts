import * as fs from 'fs';
import * as path from 'path';
import { mainGlobalJson } from './paths';

/**
 * Keys copied from ~/.claude.json into a new profile's own .claude.json so the
 * new account starts with your MCP servers, trusted folders and onboarding
 * done. This is an ALLOWLIST: account identity (`oauthAccount`, `userID`,
 * `machineID`, `anonymousId`), API keys and every cache are never copied.
 */
export const SEED_KEYS = [
  'mcpServers',
  'projects',
  'hasCompletedOnboarding',
  'lastOnboardingVersion',
  'hasIdeOnboardingBeenShown',
  'autoUpdates',
  'installMethod',
  'githubRepoPaths',
  'theme',
  'editorMode',
  'preferredNotifChannel',
  'verbose',
];

export function buildSeed(source: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const key of SEED_KEYS) {
    if (Object.prototype.hasOwnProperty.call(source, key)) out[key] = source[key];
  }
  return out;
}

/** Writes `<profileDir>/.claude.json` once. Never overwrites an existing one. */
export function seedGlobalJson(profileDir: string): boolean {
  const target = path.join(profileDir, '.claude.json');
  if (fs.existsSync(target)) return false;
  let source: Record<string, unknown> = {};
  try {
    const parsed = JSON.parse(fs.readFileSync(mainGlobalJson(), 'utf8'));
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) source = parsed;
  } catch {
    // No ~/.claude.json yet: start empty; Claude Code fills it in.
  }
  fs.writeFileSync(target, JSON.stringify(buildSeed(source), null, 2), { mode: 0o600, flag: 'wx' });
  return true;
}
