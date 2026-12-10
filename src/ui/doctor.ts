import * as fs from 'fs';
import * as path from 'path';
import * as vscode from 'vscode';
import { hasLogin, keychainServices } from '../core/keychain';
import { linkProfile, repairItem, verifyProfile } from '../core/linker';
import { mainConfigDir, profilesRoot } from '../core/paths';
import { removeProfileDir } from '../core/profiles';
import { updateRegistry } from '../core/registry';
import { seedGlobalJson } from '../core/seed';
import { CLAUDE_EXTENSION_ID, SwitchboardState } from '../state';

interface Fix {
  label: string;
  run: () => Promise<string[] | void>;
}

/** Checks everything that could make an account switch misbehave, and offers repairs. */
export async function runDoctor(state: SwitchboardState, out: vscode.OutputChannel, opts: { quietIfHealthy: boolean }): Promise<void> {
  state.reload();
  const lines: string[] = [];
  const fixes: Fix[] = [];
  const ok = (s: string) => lines.push(`  ✓ ${s}`);
  const warn = (s: string) => lines.push(`  ⚠ ${s}`);
  const bad = (s: string) => lines.push(`  ✗ ${s}`);
  let problems = 0;

  lines.push(`Claude Switchboard Doctor (${new Date().toLocaleString()})`, '');
  lines.push('This window');
  const active = state.active;
  const envNow = process.env.CLAUDE_CONFIG_DIR;
  if (active) {
    ok(`Using "${active.name}" (${state.resolution.kind === 'profile' ? state.resolution.source : ''})`);
    const expected = active.configDir;
    if ((envNow || undefined) !== expected) {
      bad(`CLAUDE_CONFIG_DIR is ${envNow ?? '(unset)'} but should be ${expected ?? '(unset)'}`);
      problems++;
    } else ok(`CLAUDE_CONFIG_DIR = ${expected ?? '(unset → ~/.claude)'}`);
  } else {
    warn(`An external CLAUDE_CONFIG_DIR is in charge: ${envNow}`);
  }
  if (state.claudeStartedFirst) {
    warn('Claude Code started before Switchboard in this window. Reload the window so it surely uses this account.');
    problems++;
  }
  if (!vscode.extensions.getExtension(CLAUDE_EXTENSION_ID)) warn('The Claude Code extension (anthropic.claude-code) is not installed.');

  lines.push('', 'Things that could override the account (Switchboard never changes these)');
  const claudeCfg = vscode.workspace.getConfiguration('claudeCode');
  const envVars = claudeCfg.get<{ name?: string; value?: string }[]>('environmentVariables') ?? [];
  const override = Array.isArray(envVars) ? envVars.find((v) => v?.name === 'CLAUDE_CONFIG_DIR') : undefined;
  if (override) {
    bad(`Setting "claudeCode.environmentVariables" sets CLAUDE_CONFIG_DIR=${override.value}. It overrides Switchboard in EVERY window; remove it from your user settings.`);
    problems++;
  } else ok('claudeCode.environmentVariables does not set CLAUDE_CONFIG_DIR');
  if (claudeCfg.get<string>('claudeProcessWrapper')) {
    warn('claudeCode.claudeProcessWrapper is set; make sure that wrapper does not change CLAUDE_CONFIG_DIR.');
  } else ok('No claudeCode.claudeProcessWrapper');
  try {
    const s = JSON.parse(fs.readFileSync(path.join(mainConfigDir(), 'settings.json'), 'utf8'));
    if (s?.env && Object.prototype.hasOwnProperty.call(s.env, 'CLAUDE_CONFIG_DIR')) {
      bad('~/.claude/settings.json sets env.CLAUDE_CONFIG_DIR, which overrides Switchboard. Remove it.');
      problems++;
    } else ok('~/.claude/settings.json does not set CLAUDE_CONFIG_DIR');
  } catch {
    ok('No ~/.claude/settings.json override');
  }

  for (const p of state.profiles()) {
    lines.push('', `Account "${p.name}" (${p.displayDir})`);
    const id = state.identity(p);
    const loggedIn = p.configDir ? await hasLogin(p.configDir) : id.signedIn;
    if (loggedIn || id.signedIn) ok(`Signed in${id.email ? ` as ${id.email}` : ''}`);
    else warn('Not signed in yet. Use this account in a window and sign in from the Claude Code panel.');
    if (p.configDir && process.platform === 'darwin') ok(`Keychain item: "${keychainServices(p.configDir)[0]}" ${loggedIn ? 'present' : 'absent'}`);
    if (!p.configDir) continue;

    const dir = p.configDir;
    if (!fs.existsSync(dir)) {
      bad('Profile folder is missing');
      problems++;
      fixes.push({
        label: `Recreate the folder for "${p.name}"`,
        run: async () => {
          fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
          seedGlobalJson(dir);
          linkProfile(dir, { createMissingInMain: true });
        },
      });
      continue;
    }
    const issues = verifyProfile(dir).filter((i) => !state.reg.unshared.includes(`${p.id}/${i.name}`));
    if (!issues.length) ok('All shared items are linked to ~/.claude (conversations, settings, skills, plugins…)');
    for (const issue of issues) {
      problems++;
      if (issue.kind === 'diverged' && !issue.isDir) {
        bad(`${issue.name} is no longer shared: this account has its own copy`);
        fixes.push({
          label: `${p.name}: ${issue.name}`,
          run: async () => {
            const choice = await vscode.window.showWarningMessage(
              `"${p.name}" has its own ${issue.name}, so it no longer follows ~/.claude/${issue.name}.`,
              {
                modal: true,
                detail: `Share again: ~/.claude/${issue.name} is used, and this account's copy is saved beside it as ${issue.name}.rescued-${p.id} if it differs.\nKeep separate: leave it as is and stop warning.`,
              },
              'Share Again',
              'Keep Separate',
            );
            if (choice === 'Share Again') return repairItem(dir, issue, p.id);
            if (choice === 'Keep Separate') {
              updateRegistry((r) => void (!r.unshared.includes(`${p.id}/${issue.name}`) && r.unshared.push(`${p.id}/${issue.name}`)));
            }
          },
        });
      } else {
        const what = issue.kind === 'missing' ? 'is not linked yet' : issue.kind === 'diverged' ? 'is a separate folder, not shared' : 'points to the wrong place';
        bad(`${issue.name} ${what}`);
        fixes.push({ label: `${p.name}: relink ${issue.name}`, run: async () => repairItem(dir, issue, p.id) });
      }
    }
  }

  // Folders in the profiles root that no longer belong to a profile.
  const known = new Set(state.reg.profiles.map((p) => p.id));
  const strays = fs.existsSync(profilesRoot()) ? fs.readdirSync(profilesRoot()).filter((d) => !known.has(d)) : [];
  if (strays.length) {
    lines.push('', 'Leftovers');
    for (const d of strays) {
      const dir = path.join(profilesRoot(), d);
      warn(`Folder without an account: ${dir}`);
      problems++;
      fixes.push({ label: `Remove leftover ${dir}`, run: async () => removeProfileDir(dir, d, (l) => out.appendLine(l)) });
    }
  }

  lines.push('', problems ? `${problems} thing(s) need attention.` : 'Everything looks healthy.');
  out.clear();
  lines.forEach((l) => out.appendLine(l));

  if (!problems) {
    if (!opts.quietIfHealthy) void vscode.window.showInformationMessage('Claude Switchboard: everything looks healthy.', 'Show Report').then((c) => c && out.show(true));
    return;
  }
  if (opts.quietIfHealthy && !fixes.length) return;
  if (!opts.quietIfHealthy) out.show(true);
  if (!fixes.length) return;
  const choice = await vscode.window.showWarningMessage(`Claude Switchboard found ${fixes.length} fixable issue(s).`, 'Repair', 'Show Report');
  if (choice === 'Show Report') return out.show(true);
  if (choice !== 'Repair') return;
  out.appendLine('');
  out.appendLine('Repairs');
  for (const fix of fixes) {
    try {
      const notes = (await fix.run()) ?? [];
      out.appendLine(`  ✓ ${fix.label}`);
      notes.forEach((n) => out.appendLine(`      ${n}`));
    } catch (e: any) {
      out.appendLine(`  ✗ ${fix.label}: ${e?.message ?? e}`);
    }
  }
  state.reload();
  void vscode.window.showInformationMessage('Claude Switchboard: repairs done. See the report for details.', 'Show Report').then((c) => c && out.show(true));
}
