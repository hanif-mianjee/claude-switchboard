import * as vscode from 'vscode';
import { DEFAULT_PROFILE_ID } from '../core/paths';
import { FolderRule } from '../core/registry';
import { Profile, SwitchboardState } from '../state';

export type Node =
  | { type: 'profile'; profile: Profile }
  | { type: 'rule'; rule: FolderRule; profile: Profile }
  | { type: 'add' };

export class ProfilesTree implements vscode.TreeDataProvider<Node> {
  private readonly emitter = new vscode.EventEmitter<Node | undefined>();
  readonly onDidChangeTreeData = this.emitter.event;

  constructor(private readonly state: SwitchboardState) {}

  refresh(): void {
    this.emitter.fire(undefined);
  }

  getChildren(node?: Node): Node[] {
    if (!node) {
      const nodes: Node[] = this.state.profiles().map((profile) => ({ type: 'profile', profile }));
      nodes.push({ type: 'add' });
      return nodes;
    }
    if (node.type === 'profile') {
      return this.state.reg.folderRules
        .filter((r) => r.profileId === node.profile.id)
        .map((rule) => ({ type: 'rule', rule, profile: node.profile }));
    }
    return [];
  }

  getTreeItem(node: Node): vscode.TreeItem {
    if (node.type === 'add') {
      const item = new vscode.TreeItem(this.state.profiles().length > 1 ? 'Add account…' : 'Add your second Claude account…');
      item.iconPath = new vscode.ThemeIcon('add');
      item.command = { command: 'claudeSwitchboard.add', title: 'Add Account' };
      item.contextValue = 'add';
      return item;
    }
    if (node.type === 'rule') {
      const item = new vscode.TreeItem(node.rule.folder);
      item.iconPath = new vscode.ThemeIcon('folder');
      item.description = 'always uses this account';
      item.tooltip = `New windows opened in ${node.rule.folder} (or below) use ${node.profile.name}.`;
      item.contextValue = 'rule';
      return item;
    }

    const p = node.profile;
    const id = this.state.identity(p);
    const active = this.state.active?.id === p.id;
    const hasRules = this.state.reg.folderRules.some((r) => r.profileId === p.id);
    const item = new vscode.TreeItem(p.name, hasRules ? vscode.TreeItemCollapsibleState.Expanded : vscode.TreeItemCollapsibleState.None);
    item.id = `profile:${p.id}`;
    item.iconPath = new vscode.ThemeIcon(p.icon, new vscode.ThemeColor(p.color));

    const parts: string[] = [];
    if (active) parts.push('✓ this window');
    parts.push(id.signedIn ? id.email ?? 'signed in' : 'not signed in');
    if (this.state.reg.newWindowProfile === p.id && p.id !== DEFAULT_PROFILE_ID) parts.push('new windows');
    item.description = parts.join(' · ');

    const md = new vscode.MarkdownString(undefined, true);
    md.appendMarkdown(`**${p.name}**${p.isDefault ? ' (your normal ~/.claude)' : ''}\n\n`);
    if (id.signedIn) {
      md.appendMarkdown([id.email, id.name, id.org, id.plan].filter(Boolean).join('  \n') + '\n\n');
    } else {
      md.appendMarkdown('Not signed in. Use it in a window and Claude Code will ask you to sign in.\n\n');
    }
    md.appendMarkdown(`\`${p.displayDir}\``);
    item.tooltip = md;

    // Clicking opens the Edit hub (harmless); switching restarts extensions, so it takes the explicit inline button.
    item.command = { command: 'claudeSwitchboard.edit', title: 'Edit Account', arguments: [p.id] };
    item.contextValue = ['profile', p.isDefault ? 'default' : 'custom', id.signedIn ? 'in' : 'out', active ? 'active' : 'inactive'].join(':');
    return item;
  }
}
