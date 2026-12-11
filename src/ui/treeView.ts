import * as vscode from 'vscode';
import { shortEmail } from '../core/identity';
import { homeDir } from '../core/paths';
import { Profile, SwitchboardState } from '../state';

export type Node = { type: 'profile'; profile: Profile } | { type: 'add' };

/**
 * The Accounts sidebar, kept flat, simple and small:
 *
 *   💼 Work        alex@acme      ✓★    ← this window's account first
 *   🏠 Personal    alex@personal
 *   🚀 Client X    not signed in     !
 *   +  Add account…
 *
 * No row expands. Clicking an account opens its action menu; hover buttons cover
 * the common actions. Native rows never scroll sideways.
 */
export class ProfilesTree implements vscode.TreeDataProvider<Node> {
  private readonly emitter = new vscode.EventEmitter<Node | undefined>();
  readonly onDidChangeTreeData = this.emitter.event;

  constructor(private readonly state: SwitchboardState) {}

  refresh(): void {
    this.emitter.fire(undefined);
  }

  getChildren(node?: Node): Node[] {
    if (node) return [];
    const all = this.state.profiles();
    const activeId = this.state.active?.id;
    const here = all.filter((p) => p.id === activeId);
    const others = all.filter((p) => p.id !== activeId);
    const nodes: Node[] = [...here, ...others].map((profile) => ({ type: 'profile', profile }));
    nodes.push({ type: 'add' });
    return nodes;
  }

  getTreeItem(node: Node): vscode.TreeItem {
    if (node.type === 'add') {
      const item = new vscode.TreeItem(this.state.profiles().length > 1 ? 'Add account…' : 'Add your second Claude account…');
      item.iconPath = new vscode.ThemeIcon('add');
      item.command = { command: 'claudeSwitchboard.add', title: 'Add Account' };
      item.contextValue = 'add';
      return item;
    }
    return this.profileItem(node.profile);
  }

  private profileItem(p: Profile): vscode.TreeItem {
    const id = this.state.identity(p);
    const active = this.state.active?.id === p.id;
    const isDefault = this.state.reg.newWindowProfile === p.id;
    const rules = this.state.reg.folderRules.filter((r) => r.profileId === p.id);

    const item = new vscode.TreeItem(p.name, vscode.TreeItemCollapsibleState.None);
    item.id = `profile:${p.id}`;
    item.iconPath = new vscode.ThemeIcon(p.icon, new vscode.ThemeColor(p.color));
    // Lets AccountDecorations tint the name and add the ✓ / ★ / ! mark at the row's end.
    item.resourceUri = accountUri(p.id);
    item.description = id.signedIn ? shortEmail(id.email) ?? 'signed in' : 'not signed in';
    item.command = { command: 'claudeSwitchboard.moreActions', title: 'Account Actions', arguments: [p.id] };

    const md = new vscode.MarkdownString(undefined, true);
    md.supportThemeIcons = true;
    md.appendMarkdown(`$(${p.icon}) **${p.name}**${active ? ' · ✓ used in this window' : ''}\n\n`);
    if (id.signedIn) md.appendMarkdown([id.email, [id.org, id.plan].filter(Boolean).join(' · ')].filter(Boolean).join('  \n') + '\n\n');
    else md.appendMarkdown('$(warning) Not signed in yet.\n\n');
    if (isDefault) md.appendMarkdown('$(star-full) Default for new windows\n\n');
    if (rules.length) md.appendMarkdown(`$(pinned) Always used in: ${rules.map((r) => `\`${r.folder}\``).join(', ')}\n\n`);
    md.appendMarkdown(`$(folder) \`${tildify(p.displayDir)}\`\n\n_Click for all actions._`);
    item.tooltip = md;

    item.contextValue = [
      'profile',
      p.isDefault ? 'default' : 'custom',
      id.signedIn ? 'in' : 'out',
      active ? 'active' : 'inactive',
      isDefault ? 'star' : 'nostar',
    ].join(':');
    return item;
  }
}

function tildify(p: string): string {
  const home = homeDir();
  return p.startsWith(home) ? '~' + p.slice(home.length) : p;
}

// ---------------------------------------------------------------------------
// Row decorations, the same mechanism as the Git "M" letters in the Explorer.

const SCHEME = 'claude-switchboard';

export function accountUri(id: string): vscode.Uri {
  return vscode.Uri.from({ scheme: SCHEME, path: `/account/${id}` });
}

/**
 * Tints account names and adds a one/two-letter mark at the end of each row:
 *   ✓ this window (name in the account's colour) · ★ default for new windows ·
 *   ! not signed in (name in the warning colour).
 * Only applies to our own `claude-switchboard:` URIs, so files are never affected.
 */
export class AccountDecorations implements vscode.FileDecorationProvider {
  private readonly emitter = new vscode.EventEmitter<undefined>();
  readonly onDidChangeFileDecorations = this.emitter.event;

  constructor(private readonly state: SwitchboardState) {}

  refresh(): void {
    this.emitter.fire(undefined);
  }

  provideFileDecoration(uri: vscode.Uri): vscode.FileDecoration | undefined {
    if (uri.scheme !== SCHEME) return undefined;
    const p = this.state.find(uri.path.replace('/account/', ''));
    if (!p) return undefined;
    const signedIn = this.state.identity(p).signedIn;
    const active = this.state.active?.id === p.id;
    const isDefault = this.state.reg.newWindowProfile === p.id;
    const badge = (signedIn ? '' : '!') + (active ? '✓' : '') + (isDefault ? '★' : '');
    if (!badge) return undefined;
    const tips = [active && 'Used in this window', isDefault && 'Default for new windows', !signedIn && 'Not signed in'].filter(Boolean);
    return {
      badge: badge.slice(0, 2),
      tooltip: tips.join(' · '),
      color: !signedIn ? new vscode.ThemeColor('list.warningForeground') : active ? new vscode.ThemeColor(p.color) : undefined,
    };
  }
}

/** Activity-bar count of accounts that still need a sign-in, like Source Control's change count. */
export function attentionBadge(state: SwitchboardState): vscode.ViewBadge | undefined {
  const waiting = state.profiles().filter((p) => !state.identity(p).signedIn);
  if (!waiting.length) return undefined;
  const names = waiting.map((p) => p.name).join(', ');
  return { value: waiting.length, tooltip: `${names} ${waiting.length === 1 ? "isn't" : "aren't"} signed in yet` };
}

/** One quiet line above the list, only when this window's account needs attention. */
export function viewMessage(state: SwitchboardState): string | undefined {
  const active = state.active;
  if (!active) return 'This window uses a CLAUDE_CONFIG_DIR set outside VS Code. Pick an account to override it.';
  if (!state.identity(active).signedIn) return `"${active.name}" is used here but isn't signed in yet. Hover it and click Sign in.`;
  if (state.claudeStartedFirst) return 'Claude Code started before Switchboard here. Reload the window to be sure it uses this account.';
  return undefined;
}
