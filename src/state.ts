import * as path from 'path';
import * as vscode from 'vscode';
import { takeHandoff } from './core/handoff';
import { Identity, readIdentity } from './core/identity';
import { DEFAULT_PROFILE_ID, globalJsonFor, mainConfigDir, profileDir } from './core/paths';
import { readRegistry, Registry } from './core/registry';
import { Resolution, resolveProfile } from './core/resolver';

export const CLAUDE_EXTENSION_ID = 'anthropic.claude-code';
const WINDOW_CHOICE_KEY = 'claudeSwitchboard.profileId';
const ENV = 'CLAUDE_CONFIG_DIR';

/** The environment this extension host was started with, captured before we change anything. */
const ORIGINAL_CONFIG_DIR = process.env[ENV]?.trim() || undefined;

export interface Profile {
  id: string;
  name: string;
  color: string;
  icon: string;
  isDefault: boolean;
  /** The CLAUDE_CONFIG_DIR value for this profile; undefined means "unset" (Claude's default ~/.claude). */
  configDir: string | undefined;
  /** Folder shown to the user. */
  displayDir: string;
}

export class SwitchboardState implements vscode.Disposable {
  private registry: Registry = readRegistry();
  private _resolution!: Resolution;
  private readonly changed = new vscode.EventEmitter<void>();
  readonly onDidChange = this.changed.event;
  /** True when Claude Code was already running before we could set its environment. */
  private readonly claudeWasActive: boolean;

  constructor(private readonly ctx: vscode.ExtensionContext) {
    this.claudeWasActive = !!vscode.extensions.getExtension(CLAUDE_EXTENSION_ID)?.isActive;
  }

  /**
   * True when Claude Code started before we could set its environment AND that
   * matters, i.e. this window uses something other than the plain default.
   */
  get claudeStartedFirst(): boolean {
    if (!this.claudeWasActive) return false;
    return this._resolution.kind === 'external' ? false : !!this.active?.configDir || !!ORIGINAL_CONFIG_DIR;
  }

  // ---------- profiles ----------

  get reg(): Registry {
    return this.registry;
  }

  profiles(): Profile[] {
    const main = mainConfigDir();
    const list: Profile[] = [
      {
        id: DEFAULT_PROFILE_ID,
        name: this.registry.defaultName,
        color: this.registry.defaultColor,
        icon: this.registry.defaultIcon,
        isDefault: true,
        configDir: undefined,
        displayDir: main,
      },
    ];
    for (const p of this.registry.profiles) {
      const dir = profileDir(p.id);
      list.push({ id: p.id, name: p.name, color: p.color, icon: p.icon, isDefault: false, configDir: dir, displayDir: dir });
    }
    return list;
  }

  find(id: string | undefined): Profile | undefined {
    return id ? this.profiles().find((p) => p.id === id) : undefined;
  }

  identity(p: Profile): Identity {
    return readIdentity(globalJsonFor(p.configDir));
  }

  private idForDir(dir: string): string | undefined {
    const norm = (d: string) => path.resolve(d).normalize('NFC');
    if (norm(dir) === norm(mainConfigDir())) return undefined; // explicit ~/.claude differs from "unset" for the Keychain; treat as external
    return this.profiles().find((p) => p.configDir && norm(p.configDir) === norm(dir))?.id;
  }

  reload(): void {
    this.registry = readRegistry();
    this.changed.fire();
  }

  // ---------- this window ----------

  get resolution(): Resolution {
    return this._resolution;
  }

  /** The active profile, or undefined when an external CLAUDE_CONFIG_DIR is in charge. */
  get active(): Profile | undefined {
    return this._resolution.kind === 'profile' ? this.find(this._resolution.id) : undefined;
  }

  get externalDir(): string | undefined {
    return ORIGINAL_CONFIG_DIR;
  }

  private folders(): string[] {
    return (vscode.workspace.workspaceFolders ?? []).filter((f) => f.uri.scheme === 'file').map((f) => f.uri.fsPath);
  }

  /** Decides this window's account and applies it. Synchronous on purpose: it runs before Claude Code starts. */
  resolveAndApply(): void {
    const handoff = takeHandoff(this.folders());
    if (handoff) void this.ctx.workspaceState.update(WINDOW_CHOICE_KEY, handoff);
    this._resolution = resolveProfile({
      handoff,
      windowChoice: this.ctx.workspaceState.get<string>(WINDOW_CHOICE_KEY),
      externalDir: ORIGINAL_CONFIG_DIR,
      folders: this.folders(),
      rules: this.registry.folderRules,
      newWindowProfile: this.registry.newWindowProfile,
      isKnown: (id) => !!this.find(id),
      idForDir: (d) => this.idForDir(d),
    });
    this.apply();
  }

  private apply(): void {
    const coll = this.ctx.environmentVariableCollection;
    coll.persistent = true;
    if (this._resolution.kind === 'external') {
      process.env[ENV] = this._resolution.dir;
      coll.clear();
      return;
    }
    const profile = this.find(this._resolution.id)!;
    if (profile.configDir) {
      process.env[ENV] = profile.configDir;
      coll.replace(ENV, profile.configDir);
      coll.description = `Claude Code account: ${profile.name}`;
    } else {
      delete process.env[ENV];
      if (ORIGINAL_CONFIG_DIR) {
        // Claude Code treats an empty CLAUDE_CONFIG_DIR exactly like an unset one.
        coll.replace(ENV, '');
        coll.description = `Claude Code account: ${profile.name}`;
      } else {
        coll.clear();
      }
    }
  }

  /** Remembers the account for this window. The caller restarts extensions to apply it. */
  async chooseForWindow(id: string): Promise<void> {
    await this.ctx.workspaceState.update(WINDOW_CHOICE_KEY, id);
  }

  dispose(): void {
    this.changed.dispose();
  }
}
