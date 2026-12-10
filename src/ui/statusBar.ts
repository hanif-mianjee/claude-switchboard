import * as vscode from 'vscode';
import { SwitchboardState } from '../state';

const LINK_COMMANDS = [
  'claudeSwitchboard.switch',
  'claudeSwitchboard.signInHere',
  'claudeSwitchboard.edit',
  'claudeSwitchboard.add',
  'claudeSwitchboard.doctor',
];

export class StatusBar implements vscode.Disposable {
  private readonly item = vscode.window.createStatusBarItem('claudeSwitchboard.account', vscode.StatusBarAlignment.Left, 0);

  constructor(private readonly state: SwitchboardState) {
    this.item.name = 'Claude Account';
    this.render();
    this.item.show();
  }

  render(): void {
    const cfg = vscode.workspace.getConfiguration('claudeSwitchboard');
    const md = new vscode.MarkdownString(undefined, true);
    md.isTrusted = { enabledCommands: LINK_COMMANDS };
    md.supportThemeIcons = true;
    this.item.backgroundColor = undefined;

    const active = this.state.active;
    if (!active) {
      const dir = this.state.resolution.kind === 'external' ? this.state.resolution.dir : '';
      this.item.text = '$(account) Claude: External';
      this.item.color = new vscode.ThemeColor('charts.yellow');
      this.item.command = { command: 'claudeSwitchboard.switch', title: 'Switch Claude account' };
      md.appendMarkdown(`**Claude account set outside VS Code**\n\n\`CLAUDE_CONFIG_DIR=${dir}\`\n\n`);
      md.appendMarkdown('[$(arrow-swap) Choose an account for this window](command:claudeSwitchboard.switch)');
      this.item.tooltip = md;
      return;
    }

    const id = this.state.identity(active);
    const showEmail = cfg.get<boolean>('statusBar.showEmail', false);
    const icon = `$(${active.icon})`;

    if (!id.signedIn) {
      // Make the missing login obvious, and make a click start signing in.
      this.item.text = `${icon} ${active.name} · Sign in`;
      this.item.color = undefined;
      this.item.backgroundColor = new vscode.ThemeColor('statusBarItem.warningBackground');
      this.item.command = { command: 'claudeSwitchboard.statusBarClick', title: 'Sign in to Claude' };
      this.item.accessibilityInformation = { label: `Claude account ${active.name}, not signed in. Click to sign in.` };
    } else {
      this.item.text = `${icon} ${active.name}${showEmail && id.email ? ` · ${id.email}` : ''}`;
      this.item.color = cfg.get<boolean>('statusBar.colorize', true) ? new vscode.ThemeColor(active.color) : undefined;
      this.item.command = { command: 'claudeSwitchboard.statusBarClick', title: 'Switch Claude account' };
      this.item.accessibilityInformation = { label: `Claude account: ${active.name}${id.email ? `, ${id.email}` : ''}. Click to switch.` };
    }

    md.appendMarkdown(`### ${icon} ${escape(active.name)}\n\n`);
    if (id.signedIn) {
      if (id.email) md.appendMarkdown(`**${escape(id.email)}**\n\n`);
      const bits = [id.org, id.plan].filter(Boolean).map((s) => escape(s!));
      if (bits.length) md.appendMarkdown(`${bits.join(' · ')}\n\n`);
    } else {
      md.appendMarkdown('$(warning) **Not signed in yet.** Click to sign in.\n\n');
    }
    md.appendMarkdown(`Config: \`${active.configDir ?? active.displayDir}\`\n\n`);
    if (this.state.claudeStartedFirst) {
      md.appendMarkdown('$(warning) Claude Code started before Switchboard in this window. Reload the window to be sure it uses this account.\n\n');
    }
    const arg = encodeURIComponent(JSON.stringify([active.id]));
    const links = [
      id.signedIn ? '' : `[$(sign-in) Sign in](command:claudeSwitchboard.signInHere?${arg})`,
      '[$(arrow-swap) Switch](command:claudeSwitchboard.switch)',
      `[$(edit) Edit](command:claudeSwitchboard.edit?${arg})`,
      '[$(add) Add](command:claudeSwitchboard.add)',
      '[$(pulse) Doctor](command:claudeSwitchboard.doctor)',
    ].filter(Boolean);
    md.appendMarkdown(links.join(' &nbsp; '));
    this.item.tooltip = md;
  }

  dispose(): void {
    this.item.dispose();
  }
}

function escape(s: string): string {
  return s.replace(/[\\`*_{}[\]()#+\-.!|<>]/g, '\\$&');
}
