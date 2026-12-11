import * as assert from 'node:assert/strict';
import * as crypto from 'node:crypto';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { afterEach, beforeEach, describe, it } from 'node:test';

import { cliCommand } from '../src/core/cli';
import { leaveHandoff, takeHandoff } from '../src/core/handoff';
import { readIdentity } from '../src/core/identity';
import { configDirHash, keychainServices } from '../src/core/keychain';
import { repairItem, safeRemove, SHARED_DIRS, verifyProfile } from '../src/core/linker';
import { mainConfigDir, mainGlobalJson, profileDir, profilesRoot, switchboardRoot } from '../src/core/paths';
import { createProfile, deleteProfile, removeProfileDir, revertAll } from '../src/core/profiles';
import { makeProfileId, readRegistry } from '../src/core/registry';
import { matchFolderRule, resolveProfile } from '../src/core/resolver';
import { buildSeed } from '../src/core/seed';

let home: string;
const noop = () => {};

/** A realistic ~/.claude with a conversation, settings and a login state file. */
function makeMainClaude(): void {
  const main = mainConfigDir();
  fs.mkdirSync(path.join(main, 'projects', '-Users-me-app'), { recursive: true });
  fs.writeFileSync(path.join(main, 'projects', '-Users-me-app', 'session-1.jsonl'), '{"hello":"world"}\n');
  fs.mkdirSync(path.join(main, 'skills', 'my-skill'), { recursive: true });
  fs.writeFileSync(path.join(main, 'skills', 'my-skill', 'SKILL.md'), '# skill');
  fs.writeFileSync(path.join(main, 'settings.json'), '{"model":"opus"}');
  fs.writeFileSync(path.join(main, 'CLAUDE.md'), '# me');
  fs.writeFileSync(
    mainGlobalJson(),
    JSON.stringify({
      oauthAccount: { emailAddress: 'me@personal.dev', organizationType: 'claude_max' },
      userID: 'secret-user',
      machineID: 'm',
      mcpServers: { github: { command: 'gh-mcp' } },
      projects: { '/Users/me/app': { hasTrustDialogAccepted: true } },
      hasCompletedOnboarding: true,
      cachedFeatureFlags: { x: 1 },
    }),
  );
}

/** Snapshot of a tree: relative path → file content (or "<dir>"/"<link>"). */
function snapshot(root: string): Record<string, string> {
  const out: Record<string, string> = {};
  const walk = (p: string) => {
    for (const e of fs.readdirSync(p)) {
      const full = path.join(p, e);
      const st = fs.lstatSync(full);
      const rel = path.relative(root, full);
      if (st.isSymbolicLink()) out[rel] = '<link>';
      else if (st.isDirectory()) {
        out[rel] = '<dir>';
        walk(full);
      } else out[rel] = fs.readFileSync(full, 'utf8');
    }
  };
  walk(root);
  return out;
}

beforeEach(() => {
  home = fs.mkdtempSync(path.join(os.tmpdir(), 'switchboard-test-'));
  process.env.CLAUDE_SWITCHBOARD_HOME = home;
  makeMainClaude();
});

afterEach(() => {
  fs.rmSync(home, { recursive: true, force: true });
  delete process.env.CLAUDE_SWITCHBOARD_HOME;
});

describe('registry', () => {
  it('makes safe, unique ids', () => {
    assert.equal(makeProfileId('Work – ACME Corp!', []), 'work-acme-corp');
    assert.equal(makeProfileId('Work', ['work']), 'work-2');
    assert.equal(makeProfileId('Default', []), 'default-2');
    assert.equal(makeProfileId('../../etc', []), 'etc');
    assert.equal(makeProfileId('💼', []), 'account');
  });

  it('survives a damaged registry file', () => {
    fs.mkdirSync(switchboardRoot(), { recursive: true });
    fs.writeFileSync(path.join(switchboardRoot(), 'profiles.json'), '{not json');
    assert.deepEqual(readRegistry().profiles, []);
  });

  it('keeps only known icons, falling back to the person icon', () => {
    fs.mkdirSync(switchboardRoot(), { recursive: true });
    fs.writeFileSync(
      path.join(switchboardRoot(), 'profiles.json'),
      JSON.stringify({ defaultIcon: 'rocket', profiles: [{ id: 'a', name: 'A', icon: 'briefcase' }, { id: 'b', name: 'B', icon: 'x" onclick' }] }),
    );
    const reg = readRegistry();
    assert.equal(reg.defaultIcon, 'rocket');
    assert.deepEqual(reg.profiles.map((p) => p.icon), ['briefcase', 'account']);
    assert.equal(createProfile('Lab', 'charts.green', 'beaker').icon, 'beaker');
    assert.equal(createProfile('Odd', 'charts.green', '$(evil)').icon, 'account');
  });

  it('ignores unsafe ids in the registry file', () => {
    fs.mkdirSync(switchboardRoot(), { recursive: true });
    fs.writeFileSync(
      path.join(switchboardRoot(), 'profiles.json'),
      JSON.stringify({ profiles: [{ id: '../evil', name: 'x' }, { id: 'ok', name: 'Ok' }] }),
    );
    assert.deepEqual(readRegistry().profiles.map((p) => p.id), ['ok']);
  });
});

describe('seeding', () => {
  it('copies only allowlisted keys, never the account identity', () => {
    const seed = buildSeed(JSON.parse(fs.readFileSync(mainGlobalJson(), 'utf8')));
    assert.deepEqual(Object.keys(seed).sort(), ['hasCompletedOnboarding', 'mcpServers', 'projects']);
    assert.ok(!('oauthAccount' in seed) && !('userID' in seed) && !('machineID' in seed));
  });
});

describe('creating a profile', () => {
  it('links shared items to ~/.claude and keeps the account separate', () => {
    const before = snapshot(mainConfigDir());
    const meta = createProfile('Work', 'charts.blue');
    const dir = profileDir(meta.id);

    // Conversations are visible through the link.
    assert.equal(fs.readFileSync(path.join(dir, 'projects', '-Users-me-app', 'session-1.jsonl'), 'utf8'), '{"hello":"world"}\n');
    // A new conversation written via the profile lands in ~/.claude.
    fs.writeFileSync(path.join(dir, 'projects', '-Users-me-app', 'session-2.jsonl'), 'new');
    assert.ok(fs.existsSync(path.join(mainConfigDir(), 'projects', '-Users-me-app', 'session-2.jsonl')));
    // Settings and CLAUDE.md are links.
    assert.ok(fs.lstatSync(path.join(dir, 'settings.json')).isSymbolicLink());
    assert.ok(fs.lstatSync(path.join(dir, 'CLAUDE.md')).isSymbolicLink());
    // Its own .claude.json, without identity.
    const own = JSON.parse(fs.readFileSync(path.join(dir, '.claude.json'), 'utf8'));
    assert.equal(own.oauthAccount, undefined);
    assert.deepEqual(own.mcpServers, { github: { command: 'gh-mcp' } });
    assert.equal(readIdentity(path.join(dir, '.claude.json')).signedIn, false);
    assert.equal((fs.statSync(path.join(dir, '.claude.json')).mode & 0o777).toString(8), '600');

    // ~/.claude only gained empty shared folders (recorded for uninstall); existing files untouched.
    const after = snapshot(mainConfigDir());
    for (const [k, v] of Object.entries(before)) assert.equal(after[k], v, `changed: ${k}`);
    const reg = readRegistry();
    for (const created of reg.createdInMain) assert.ok(SHARED_DIRS.includes(path.basename(created)));
    assert.ok(!reg.createdInMain.some((p) => p.endsWith('projects') || p.endsWith('skills')));
    assert.deepEqual(verifyProfile(dir), []);
  });

  it('reads the signed-in identity once Claude writes it', () => {
    const meta = createProfile('Work', 'charts.blue');
    const file = path.join(profileDir(meta.id), '.claude.json');
    fs.writeFileSync(file, JSON.stringify({ oauthAccount: { emailAddress: 'me@work.com', organizationName: 'ACME', organizationType: 'claude_team' } }));
    const id = readIdentity(file);
    assert.deepEqual(id, { signedIn: true, email: 'me@work.com', name: undefined, org: 'ACME', plan: 'Team' });
  });
});

describe('doctor repairs', () => {
  it('re-shares a settings file that was replaced by a real file, keeping the differing copy', () => {
    const meta = createProfile('Work', 'charts.blue');
    const dir = profileDir(meta.id);
    fs.unlinkSync(path.join(dir, 'settings.json'));
    fs.writeFileSync(path.join(dir, 'settings.json'), '{"model":"sonnet"}'); // like an atomic rewrite
    const issues = verifyProfile(dir);
    assert.deepEqual(issues, [{ name: 'settings.json', isDir: false, kind: 'diverged' }]);
    repairItem(dir, issues[0], meta.id);
    assert.ok(fs.lstatSync(path.join(dir, 'settings.json')).isSymbolicLink());
    assert.equal(fs.readFileSync(path.join(mainConfigDir(), 'settings.json'), 'utf8'), '{"model":"opus"}');
    assert.equal(fs.readFileSync(path.join(mainConfigDir(), `settings.json.rescued-${meta.id}`), 'utf8'), '{"model":"sonnet"}');
    assert.deepEqual(verifyProfile(dir), []);
  });

  it('merges a real projects folder back into ~/.claude without overwriting', () => {
    const meta = createProfile('Work', 'charts.blue');
    const dir = profileDir(meta.id);
    fs.unlinkSync(path.join(dir, 'projects'));
    fs.mkdirSync(path.join(dir, 'projects', '-Users-me-app'), { recursive: true });
    fs.writeFileSync(path.join(dir, 'projects', '-Users-me-app', 'session-1.jsonl'), 'DIFFERENT');
    fs.writeFileSync(path.join(dir, 'projects', '-Users-me-app', 'session-9.jsonl'), 'only-here');
    const [issue] = verifyProfile(dir);
    assert.equal(issue.kind, 'diverged');
    repairItem(dir, issue, meta.id);
    const proj = path.join(mainConfigDir(), 'projects', '-Users-me-app');
    assert.equal(fs.readFileSync(path.join(proj, 'session-1.jsonl'), 'utf8'), '{"hello":"world"}\n');
    assert.equal(fs.readFileSync(path.join(proj, 'session-9.jsonl'), 'utf8'), 'only-here');
    assert.equal(fs.readFileSync(path.join(proj, `session-1.jsonl.rescued-${meta.id}`), 'utf8'), 'DIFFERENT');
    assert.deepEqual(verifyProfile(dir), []);
  });
});

describe('removing data never follows links', () => {
  it('refuses to delete outside ~/.claude-switchboard', () => {
    assert.throws(() => safeRemove(mainConfigDir()), /Refusing/);
    assert.throws(() => safeRemove(path.join(switchboardRoot(), '..', '.claude')), /Refusing/);
  });

  it('deleting a profile keeps every conversation and setting', async () => {
    const before = snapshot(mainConfigDir());
    const meta = createProfile('Work', 'charts.blue');
    await deleteProfile(meta.id, noop);
    assert.ok(!fs.existsSync(profileDir(meta.id)));
    const after = snapshot(mainConfigDir());
    for (const [k, v] of Object.entries(before)) assert.equal(after[k], v, `lost or changed: ${k}`);
    assert.deepEqual(readRegistry().profiles, []);
  });

  it('rescues stray conversations from a profile that lost its link', async () => {
    const meta = createProfile('Work', 'charts.blue');
    const dir = profileDir(meta.id);
    fs.unlinkSync(path.join(dir, 'projects'));
    fs.mkdirSync(path.join(dir, 'projects', '-Users-me-other'), { recursive: true });
    fs.writeFileSync(path.join(dir, 'projects', '-Users-me-other', 's.jsonl'), 'keep me');
    await removeProfileDir(dir, meta.id, noop);
    assert.equal(fs.readFileSync(path.join(mainConfigDir(), 'projects', '-Users-me-other', 's.jsonl'), 'utf8'), 'keep me');
  });
});

describe('full revert (uninstall)', () => {
  it('returns ~/.claude to exactly its original state', async () => {
    const before = snapshot(mainConfigDir());
    const beforeJson = fs.readFileSync(mainGlobalJson(), 'utf8');
    createProfile('Work', 'charts.blue');
    createProfile('Client', 'charts.green');
    await revertAll(noop);
    assert.ok(!fs.existsSync(switchboardRoot()));
    assert.deepEqual(snapshot(mainConfigDir()), before);
    assert.equal(fs.readFileSync(mainGlobalJson(), 'utf8'), beforeJson);
  });

  it('keeps folders we created once you have put something in them', async () => {
    createProfile('Work', 'charts.blue');
    const agents = path.join(mainConfigDir(), 'agents');
    fs.writeFileSync(path.join(agents, 'reviewer.md'), 'mine');
    await revertAll(noop);
    assert.equal(fs.readFileSync(path.join(agents, 'reviewer.md'), 'utf8'), 'mine');
  });

  it('is safe to run when nothing was ever created', async () => {
    const before = snapshot(mainConfigDir());
    await revertAll(noop);
    assert.deepEqual(snapshot(mainConfigDir()), before);
  });
});

describe('choosing the account for a window', () => {
  const known = new Set(['default', 'work', 'client']);
  const base = {
    folders: ['/code/work/api'],
    rules: [
      { folder: '/code/work', profileId: 'work' },
      { folder: '/code/work/api', profileId: 'client' },
    ],
    isKnown: (id: string) => known.has(id),
    idForDir: (d: string) => (d.endsWith('/work') ? 'work' : undefined),
  };

  it('prefers hand-off, then the window choice, then env, then rules, then new-window default', () => {
    assert.deepEqual(resolveProfile({ ...base, handoff: 'work', windowChoice: 'client' }), { kind: 'profile', id: 'work', source: 'handoff' });
    assert.equal((resolveProfile({ ...base, windowChoice: 'default' }) as any).id, 'default');
    assert.equal((resolveProfile({ ...base, externalDir: '/x/profiles/work' }) as any).source, 'environment');
    assert.deepEqual(resolveProfile({ ...base, externalDir: '/somewhere/else' }), { kind: 'external', dir: '/somewhere/else', source: 'environment' });
    assert.equal((resolveProfile(base) as any).id, 'client'); // most specific rule wins
    assert.equal((resolveProfile({ ...base, folders: ['/other'], newWindowProfile: 'work' }) as any).source, 'newWindowDefault');
    assert.equal((resolveProfile({ ...base, folders: ['/other'] }) as any).id, 'default');
  });

  it('ignores choices that point at deleted accounts', () => {
    assert.equal((resolveProfile({ ...base, folders: [], windowChoice: 'gone', handoff: 'gone' }) as any).id, 'default');
  });

  it('matches rules on whole path segments only', () => {
    assert.equal(matchFolderRule(['/code/workshop'], base.rules), undefined);
    assert.equal(matchFolderRule(['/code/work/x'], base.rules)?.profileId, 'work');
  });

  it('hands a profile to a new window once, by folder', () => {
    leaveHandoff(path.join(home, 'proj'), 'work');
    assert.equal(takeHandoff([path.join(home, 'other')]), undefined);
    assert.equal(takeHandoff([path.join(home, 'proj')]), 'work');
    assert.equal(takeHandoff([path.join(home, 'proj')]), undefined);
    leaveHandoff(undefined, 'client');
    assert.equal(takeHandoff([]), 'client');
  });
});

describe('Keychain naming and CLI command', () => {
  it('matches Claude Code: sha256 of the NFC config dir, first 8 hex chars', () => {
    const dir = '/Users/me/.claude-switchboard/profiles/work';
    const h = crypto.createHash('sha256').update(dir).digest('hex').slice(0, 8);
    assert.equal(configDirHash(dir), h);
    assert.deepEqual(keychainServices(dir), [`Claude Code-credentials-${h}`, `Claude Code-${h}`]);
  });

  it('quotes the profile folder for each shell', () => {
    const p = { configDir: "/Users/o'neil/.claude-switchboard/profiles/work" };
    assert.equal(cliCommand(p, '/bin/zsh'), `env CLAUDE_CONFIG_DIR='/Users/o'\\''neil/.claude-switchboard/profiles/work' claude`);
    assert.equal(cliCommand(p, 'pwsh.exe'), `$env:CLAUDE_CONFIG_DIR='/Users/o''neil/.claude-switchboard/profiles/work'; claude`);
    assert.equal(cliCommand({}, '/bin/bash'), 'env -u CLAUDE_CONFIG_DIR claude');
  });
});

void profilesRoot;

describe("what's new", () => {
  it('shows notes newer than the previous version, newest first', async () => {
    const { notesBetween, majorMinor, WHATS_NEW } = await import('../src/whatsNew');
    assert.equal(majorMinor('1.12.3'), '1.12');
    assert.deepEqual(notesBetween('0.1.4', '0.2.0').map((n) => n.version), ['0.2']);
    assert.deepEqual(notesBetween(undefined, '0.2.5').map((n) => n.version), ['0.2', '0.1']);
    assert.deepEqual(notesBetween('0.2.0', '0.2.9'), []);
    const current = majorMinor(JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', 'package.json'), 'utf8')).version);
    assert.ok(WHATS_NEW[current], `src/whatsNew.ts needs an entry for ${current}`);
  });
});

describe('short email for the status bar', () => {
  it('keeps the name and the first domain label, and cuts long ones', async () => {
    const { shortEmail } = await import('../src/core/identity');
    assert.equal(shortEmail('alex@acme.dev'), 'alex@acme');
    assert.equal(shortEmail('alexandra.rivera@northwind-traders.com'), 'alexandra.rivera@northw…');
    assert.equal(shortEmail('alexandra.rivera@northwind-traders.com')!.length, 24);
    assert.equal(shortEmail(undefined), undefined);
    assert.equal(shortEmail('not-an-email'), 'not-an-email');
  });
});
