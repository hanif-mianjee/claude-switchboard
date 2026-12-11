import * as crypto from 'crypto';
import * as vscode from 'vscode';
import { homeDir } from '../core/paths';
import { SwitchboardState } from '../state';

export const ACCOUNTS_VIEW_ID = 'claudeSwitchboard.accounts';

/** Commands the cards may run, always with a profile id (or nothing) as the argument. */
const ALLOWED = new Set([
  'claudeSwitchboard.useProfile',
  'claudeSwitchboard.openFolderAs',
  'claudeSwitchboard.signInHere',
  'claudeSwitchboard.edit',
  'claudeSwitchboard.setNewWindowDefault',
  'claudeSwitchboard.moreActions',
  'claudeSwitchboard.add',
  'claudeSwitchboard.doctor',
  'claudeSwitchboard.showWelcome',
  'claudeSwitchboard.removeFolderRule',
]);

/**
 * The Accounts sidebar as roomy cards: icon, name, email, organisation and plan,
 * badges (this window, default for new windows, folder rules), and buttons.
 * Right-click a card for every other action (webview/context menu).
 */
export class AccountsView implements vscode.WebviewViewProvider, vscode.Disposable {
  private view: vscode.WebviewView | undefined;
  private readonly subs: vscode.Disposable[] = [];

  constructor(
    private readonly ctx: vscode.ExtensionContext,
    private readonly state: SwitchboardState,
  ) {
    this.subs.push(state.onDidChange(() => this.update()));
  }

  resolveWebviewView(view: vscode.WebviewView): void {
    this.view = view;
    const media = vscode.Uri.joinPath(this.ctx.extensionUri, 'media');
    view.webview.options = { enableScripts: true, localResourceRoots: [media] };
    view.webview.html = this.shell(view.webview);
    view.webview.onDidReceiveMessage(
      async (m) => {
        if (m?.type === 'ready') return this.update();
        if (m?.type !== 'command' || typeof m.command !== 'string' || !ALLOWED.has(m.command)) return;
        const arg = typeof m.id === 'string' ? (m.command === 'claudeSwitchboard.removeFolderRule' ? { type: 'rule', rule: { folder: m.id } } : m.id) : undefined;
        await vscode.commands.executeCommand(m.command, arg);
      },
      null,
      this.subs,
    );
    view.onDidChangeVisibility(() => view.visible && this.update(), null, this.subs);
  }

  /** Re-renders the cards without reloading the page (keeps scroll position). */
  update(): void {
    if (!this.view) return;
    const active = this.state.active;
    this.view.description = active ? active.name : 'external';
    void this.view.webview.postMessage({ type: 'render', html: this.cards() });
  }

  private cards(): string {
    const reg = this.state.reg;
    const active = this.state.active;
    const out: string[] = [];
    for (const p of this.state.profiles()) {
      const id = this.state.identity(p);
      const here = active?.id === p.id;
      const isNewDefault = reg.newWindowProfile === p.id;
      const rules = reg.folderRules.filter((r) => r.profileId === p.id);
      const ctxJson = esc(
        JSON.stringify({
          webviewSection: 'account',
          profileId: p.id,
          accountKind: p.isDefault ? 'default' : 'custom',
          accountActive: here,
          accountSignedIn: id.signedIn,
          preventDefaultContextMenuItems: true,
        }),
      );

      const badges = [
        isNewDefault ? `<span class="badge star"><i class="codicon codicon-star-full"></i>default for new windows</span>` : '',
      ].join('');

      const who = id.signedIn
        ? `<div class="email" title="${esc(id.email ?? '')}">${esc(id.email ?? 'Signed in')}</div>
           ${id.org || id.plan ? `<div class="meta">${esc([id.org, id.plan].filter(Boolean).join(' · '))}</div>` : ''}`
        : `<div class="email warn"><i class="codicon codicon-warning"></i>Not signed in yet</div>`;

      const ruleList = rules.length
        ? `<ul class="rules">${rules
            .map(
              (r) =>
                `<li title="Windows opened in ${esc(r.folder)} use this account"><i class="codicon codicon-pinned"></i><span>${esc(r.folder)}</span>` +
                `<button class="icon" data-cmd="claudeSwitchboard.removeFolderRule" data-id="${esc(r.folder)}" title="Remove this folder rule" aria-label="Remove folder rule ${esc(r.folder)}"><i class="codicon codicon-close"></i></button></li>`,
            )
            .join('')}</ul>`
        : '';

      const primary = !id.signedIn
        ? `<button class="primary" data-cmd="claudeSwitchboard.signInHere" data-id="${p.id}"><i class="codicon codicon-sign-in"></i>Sign in</button>`
        : !here
          ? `<button class="primary" data-cmd="claudeSwitchboard.useProfile" data-id="${p.id}"><i class="codicon codicon-arrow-swap"></i>Use here</button>`
          : '';
      const secondUse = !id.signedIn && !here
        ? `<button class="icon" data-cmd="claudeSwitchboard.useProfile" data-id="${p.id}" title="Use in this window" aria-label="Use ${esc(p.name)} in this window"><i class="codicon codicon-arrow-swap"></i></button>`
        : '';

      out.push(`
<article class="card ${colorClass(p.color)}${here ? ' active' : ''}" data-vscode-context="${ctxJson}" tabindex="0" aria-label="${esc(p.name)} account">
  <header>
    <span class="avatar"><i class="codicon codicon-${esc(p.icon)}"></i></span>
    <div class="title">
      <div class="name">${esc(p.name)}</div>
      ${who}
    </div>
    <button class="icon star-toggle${isNewDefault ? ' on' : ''}" data-cmd="claudeSwitchboard.setNewWindowDefault" data-id="${p.id}"
      title="${isNewDefault ? 'Default for new windows (click to go back to the original account)' : 'Make default for new windows'}"
      aria-label="${isNewDefault ? 'Default for new windows' : 'Make default for new windows'}"><i class="codicon codicon-${isNewDefault ? 'star-full' : 'star-empty'}"></i></button>
  </header>
  ${badges ? `<div class="badges">${badges}</div>` : ''}
  ${ruleList}
  <div class="path" title="${esc(p.displayDir)}"><i class="codicon codicon-folder-opened"></i>${esc(tildify(p.displayDir))}</div>
  <footer>
    ${primary || (here ? `<span class="inuse"><i class="codicon codicon-pass-filled"></i>In use here</span>` : '')}
    <span class="sp"></span>
    ${secondUse}
    <button class="icon" data-cmd="claudeSwitchboard.openFolderAs" data-id="${p.id}" title="Open a new window with this account" aria-label="Open a new window as ${esc(p.name)}"><i class="codicon codicon-empty-window"></i></button>
    <button class="icon" data-cmd="claudeSwitchboard.edit" data-id="${p.id}" title="Edit account" aria-label="Edit ${esc(p.name)}"><i class="codicon codicon-edit"></i></button>
    <button class="icon" data-cmd="claudeSwitchboard.moreActions" data-id="${p.id}" title="More actions (or right-click the card)" aria-label="More actions for ${esc(p.name)}"><i class="codicon codicon-ellipsis"></i></button>
  </footer>
</article>`);
    }
    out.push(`<button class="add" data-cmd="claudeSwitchboard.add"><i class="codicon codicon-add"></i>${this.state.profiles().length > 1 ? 'Add account' : 'Add your second Claude account'}</button>`);
    return out.join('');
  }

  private shell(webview: vscode.Webview): string {
    const nonce = crypto.randomBytes(16).toString('base64');
    const codicons = webview.asWebviewUri(vscode.Uri.joinPath(this.ctx.extensionUri, 'media', 'codicons', 'codicon.css'));
    return /* html */ `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; font-src ${webview.cspSource}; style-src ${webview.cspSource} 'nonce-${nonce}'; script-src 'nonce-${nonce}';">
<meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="stylesheet" href="${codicons}">
<style nonce="${nonce}">
  body{margin:0;padding:10px 12px 16px;color:var(--vscode-foreground);font-family:var(--vscode-font-family);font-size:var(--vscode-font-size);background:transparent}
  #list{display:grid;gap:10px}
  .card{--acc:var(--vscode-foreground);position:relative;border:1px solid var(--vscode-widget-border,var(--vscode-panel-border,rgba(128,128,128,.25)));
    border-radius:10px;padding:12px 12px 10px;background:var(--vscode-sideBarSectionHeader-background,rgba(128,128,128,.06));outline:none;transition:border-color .15s}
  .card:hover{border-color:color-mix(in srgb,var(--acc) 45%,transparent)}
  .card:focus-visible{border-color:var(--vscode-focusBorder)}
  .card.active{border-color:color-mix(in srgb,var(--acc) 70%,transparent);box-shadow:inset 3px 0 0 var(--acc)}
  header{display:flex;gap:10px;align-items:flex-start}
  .avatar{flex:none;width:34px;height:34px;border-radius:9px;display:grid;place-items:center;color:var(--acc);
    background:color-mix(in srgb,var(--acc) 16%,transparent);border:1px solid color-mix(in srgb,var(--acc) 35%,transparent)}
  .avatar .codicon{font-size:18px}
  .title{flex:1;min-width:0}
  .name{font-weight:600;font-size:1.08em;line-height:1.3;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .email,.meta{color:var(--vscode-descriptionForeground);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;line-height:1.45}
  .email{color:var(--vscode-foreground);opacity:.9} .meta{font-size:.92em}
  .warn{color:var(--vscode-editorWarning-foreground,#cca700);opacity:1;display:flex;gap:5px;align-items:center}
  .badges{display:flex;flex-wrap:wrap;gap:6px;margin:9px 0 0 44px}
  .badge{display:inline-flex;align-items:center;gap:4px;font-size:.85em;padding:1px 8px 1px 6px;border-radius:20px;
    border:1px solid color-mix(in srgb,var(--acc) 40%,transparent);color:var(--acc)}
  .badge .codicon{font-size:12px} .badge.plain{color:var(--vscode-descriptionForeground);border-color:var(--vscode-widget-border,rgba(128,128,128,.3));padding-left:8px}
  .badge.star{color:var(--vscode-charts-yellow);border-color:color-mix(in srgb,var(--vscode-charts-yellow) 40%,transparent)}
  .rules{list-style:none;margin:8px 0 0 44px;padding:0;display:grid;gap:2px}
  .rules li{display:flex;align-items:center;gap:6px;color:var(--vscode-descriptionForeground);font-size:.92em}
  .rules li span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .path{margin:8px 0 0 44px;color:var(--vscode-descriptionForeground);font-size:.88em;display:flex;gap:5px;align-items:center;opacity:.8;
    white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  footer{display:flex;gap:4px;align-items:center;margin-top:11px} .sp{flex:1}
  .inuse{display:inline-flex;align-items:center;gap:5px;color:var(--acc);font-size:.92em}
  button{font:inherit;display:inline-flex;align-items:center;gap:5px;cursor:pointer;border-radius:5px;padding:3px 9px;
    border:1px solid var(--vscode-button-border,transparent);background:var(--vscode-button-secondaryBackground);color:var(--vscode-button-secondaryForeground)}
  button:hover{background:var(--vscode-button-secondaryHoverBackground)}
  button.primary{background:var(--vscode-button-background);color:var(--vscode-button-foreground)}
  button.primary:hover{background:var(--vscode-button-hoverBackground)}
  button.icon{background:transparent;color:var(--vscode-icon-foreground,var(--vscode-foreground));padding:3px 4px;border-color:transparent}
  button.icon:hover{background:var(--vscode-toolbar-hoverBackground,rgba(128,128,128,.18))}
  button:focus-visible{outline:1px solid var(--vscode-focusBorder);outline-offset:1px}
  .star-toggle{opacity:.55} .card:hover .star-toggle,.star-toggle:focus-visible{opacity:1} .star-toggle.on{opacity:1;color:var(--vscode-charts-yellow)}
  .add{width:100%;justify-content:center;padding:9px;border:1px dashed var(--vscode-widget-border,rgba(128,128,128,.4));background:transparent;color:var(--vscode-textLink-foreground)}
  .add:hover{background:var(--vscode-list-hoverBackground)}
  .links{display:flex;gap:14px;justify-content:center;margin-top:12px;font-size:.9em}
  .links a{color:var(--vscode-textLink-foreground);cursor:pointer;text-decoration:none} .links a:hover{text-decoration:underline}
  .c-blue{--acc:var(--vscode-charts-blue)} .c-green{--acc:var(--vscode-charts-green)} .c-purple{--acc:var(--vscode-charts-purple)}
  .c-orange{--acc:var(--vscode-charts-orange)} .c-red{--acc:var(--vscode-charts-red)} .c-yellow{--acc:var(--vscode-charts-yellow)}
  .c-neutral{--acc:var(--vscode-foreground)}
</style></head>
<body>
  <div id="list" role="list"></div>
  <div class="links"><a data-cmd="claudeSwitchboard.doctor" href="#">Doctor</a><a data-cmd="claudeSwitchboard.showWelcome" href="#">Getting started</a></div>
<script nonce="${nonce}">
  const vscode = acquireVsCodeApi();
  const list = document.getElementById('list');
  window.addEventListener('message', (e) => { if (e.data && e.data.type === 'render') list.innerHTML = e.data.html; });
  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-cmd]');
    if (!el) return;
    e.preventDefault(); e.stopPropagation();
    vscode.postMessage({ type: 'command', command: el.dataset.cmd, id: el.dataset.id });
  });
  document.addEventListener('keydown', (e) => {
    const card = e.target.closest && e.target.closest('.card');
    if (card && e.target === card && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      const ctx = JSON.parse(card.dataset.vscodeContext);
      vscode.postMessage({ type: 'command', command: 'claudeSwitchboard.moreActions', id: ctx.profileId });
    }
  });
  vscode.postMessage({ type: 'ready' });
</script>
</body></html>`;
  }

  dispose(): void {
    this.subs.forEach((s) => s.dispose());
  }
}

function esc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function tildify(p: string): string {
  const home = homeDir();
  return p.startsWith(home) ? '~' + p.slice(home.length) : p;
}

function colorClass(id: string): string {
  const name = id.startsWith('charts.') ? id.slice(7) : '';
  return ['blue', 'green', 'purple', 'orange', 'red', 'yellow'].includes(name) ? `c-${name}` : 'c-neutral';
}

