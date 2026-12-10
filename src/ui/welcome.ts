import * as crypto from 'crypto';
import * as vscode from 'vscode';
import { readRegistry } from '../core/registry';
import { SwitchboardState } from '../state';
import { majorMinor, notesBetween } from '../whatsNew';

const LAST_VERSION_KEY = 'claudeSwitchboard.lastVersion';
const HIDE_UPDATES_KEY = 'claudeSwitchboard.hideWhatsNew';

const REPO = 'https://github.com/hanif-mianjee/claude-switchboard';
const SITE = 'https://hanif-mianjee.github.io/claude-switchboard/';
/** The only external links the page may open. */
const LINKS: Record<string, string> = {
  site: SITE,
  repo: REPO,
  guide: `${REPO}/blob/main/docs/USER_GUIDE.md`,
  how: `${REPO}/blob/main/docs/HOW_IT_WORKS.md`,
  trouble: `${REPO}/blob/main/docs/TROUBLESHOOTING.md`,
  security: `${REPO}/blob/main/SECURITY.md`,
  changelog: `${REPO}/blob/main/CHANGELOG.md`,
  issues: `${REPO}/issues`,
};
/** The only commands the page may run. */
const COMMANDS = new Set([
  'claudeSwitchboard.add',
  'claudeSwitchboard.switch',
  'claudeSwitchboard.edit',
  'claudeSwitchboard.signInHere',
  'claudeSwitchboard.openFolderAs',
  'claudeSwitchboard.addFolderRule',
  'claudeSwitchboard.doctor',
  'workbench.view.extension.claudeSwitchboard',
]);

type Mode = { kind: 'welcome' } | { kind: 'update'; from?: string };

export class WelcomePage implements vscode.Disposable {
  private panel: vscode.WebviewPanel | undefined;
  private mode: Mode = { kind: 'welcome' };
  private readonly subs: vscode.Disposable[] = [];

  constructor(
    private readonly ctx: vscode.ExtensionContext,
    private readonly state: SwitchboardState,
  ) {
    this.subs.push(state.onDidChange(() => this.render()));
  }

  /** On first install show the welcome page; after a minor/major update show what's new. */
  showOnStartup(): void {
    const current: string = this.ctx.extension.packageJSON.version;
    const last = this.ctx.globalState.get<string>(LAST_VERSION_KEY);
    void this.ctx.globalState.update(LAST_VERSION_KEY, current);
    if (!last) {
      // 0.1.x had no version marker: existing accounts mean this is an update, not a first install.
      if (readRegistry().profiles.length) this.show({ kind: 'update', from: '0.1.0' });
      else this.show({ kind: 'welcome' });
      return;
    }
    if (majorMinor(last) !== majorMinor(current) && !this.ctx.globalState.get<boolean>(HIDE_UPDATES_KEY)) {
      this.show({ kind: 'update', from: last });
    }
  }

  show(mode: Mode): void {
    this.mode = mode;
    if (this.panel) {
      this.panel.reveal();
      this.render();
      return;
    }
    const media = vscode.Uri.joinPath(this.ctx.extensionUri, 'media');
    this.panel = vscode.window.createWebviewPanel('claudeSwitchboard.welcome', 'Claude Switchboard', vscode.ViewColumn.Active, {
      enableScripts: true,
      localResourceRoots: [media],
      retainContextWhenHidden: false,
    });
    this.panel.iconPath = vscode.Uri.joinPath(media, 'logo.svg');
    this.panel.onDidDispose(() => (this.panel = undefined), null, this.subs);
    this.panel.webview.onDidReceiveMessage((m) => this.onMessage(m), null, this.subs);
    this.render();
  }

  private async onMessage(msg: any): Promise<void> {
    if (!msg || typeof msg !== 'object') return;
    if (msg.type === 'command' && typeof msg.command === 'string' && COMMANDS.has(msg.command)) {
      await vscode.commands.executeCommand(msg.command);
    } else if (msg.type === 'link' && typeof msg.link === 'string' && LINKS[msg.link]) {
      await vscode.env.openExternal(vscode.Uri.parse(LINKS[msg.link]));
    } else if (msg.type === 'hideUpdates') {
      await this.ctx.globalState.update(HIDE_UPDATES_KEY, !!msg.value);
    }
  }

  private render(): void {
    if (!this.panel) return;
    const webview = this.panel.webview;
    const nonce = crypto.randomBytes(16).toString('base64');
    const logo = webview.asWebviewUri(vscode.Uri.joinPath(this.ctx.extensionUri, 'media', 'logo.svg'));
    const version: string = this.ctx.extension.packageJSON.version;
    const isMac = process.platform === 'darwin';
    const shortcut = isMac ? '⌘ ⌥ ⇧ C' : 'Ctrl + Alt + Shift + C';
    const hideUpdates = !!this.ctx.globalState.get<boolean>(HIDE_UPDATES_KEY);
    const active = this.state.active;

    const accounts = this.state
      .profiles()
      .map((p) => {
        const id = this.state.identity(p);
        const here = active?.id === p.id;
        const status = id.signedIn ? esc(id.email ?? 'signed in') : '<span class="warn">not signed in</span>';
        return `<li class="${colorClass(p.color)}"><span class="dot"></span><b>${esc(p.name)}</b>${here ? '<span class="here">this window</span>' : ''}<span class="mail">${status}</span></li>`;
      })
      .join('');

    const notes =
      this.mode.kind === 'update'
        ? notesBetween(this.mode.from, version)
            .map((n) => `<section class="rel"><h3><span class="tag">v${esc(n.version)}</span>${esc(n.title)}</h3><ul>${n.items.map((i) => `<li>${esc(i)}</li>`).join('')}</ul></section>`)
            .join('')
        : '';

    const needsSignIn = !!active && !this.state.identity(active).signedIn;
    const hero =
      this.mode.kind === 'update'
        ? `<p class="eyebrow"><span class="pulse"></span>Updated to v${esc(version)}</p><h1>What's new in <span class="grad">Claude Switchboard</span></h1>`
        : `<p class="eyebrow"><span class="pulse"></span>Installed · v${esc(version)}</p><h1>Every window, <span class="grad">its own Claude.</span></h1>
           <p class="lead">Run your Claude Code accounts side by side, one per VS Code window, with one shared conversation history. Nothing of Claude's is changed.</p>`;

    this.panel.webview.html = /* html */ `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src ${webview.cspSource}; style-src 'nonce-${nonce}'; script-src 'nonce-${nonce}';">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Claude Switchboard</title>
<style nonce="${nonce}">
  :root{--bg:#0A0E1A;--bg2:#0F1424;--card:#131A2E;--line:rgba(148,163,184,.16);--ink:#F8FAFC;--sub:#94A3B8;--faint:#64748B;
    --amber:#F5A524;--violet:#A78BFA;--teal:#2DD4BF;--mono:ui-monospace,'SF Mono',Menlo,Consolas,monospace;
    --sans:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif}
  *{box-sizing:border-box} body{margin:0;background:var(--bg);color:var(--ink);font-family:var(--sans);line-height:1.6;
    background-image:radial-gradient(ellipse 70% 40% at 50% -10%,rgba(245,165,36,.13),transparent),radial-gradient(ellipse 50% 40% at 100% 0%,rgba(167,139,250,.12),transparent)}
  .wrap{max-width:920px;margin:0 auto;padding:40px 28px 56px}
  header{display:flex;align-items:center;gap:14px} header img{width:52px;height:52px} header .n{font-weight:700;font-size:16px}
  header .v{font-family:var(--mono);color:var(--faint);font-size:12px}
  .eyebrow{display:inline-flex;align-items:center;gap:8px;margin:34px 0 10px;font-family:var(--mono);font-size:12px;color:var(--amber);
    background:rgba(245,165,36,.08);border:1px solid rgba(245,165,36,.25);padding:5px 12px;border-radius:20px}
  .pulse{width:7px;height:7px;border-radius:50%;background:var(--amber);box-shadow:0 0 0 4px rgba(245,165,36,.18)}
  h1{font-size:clamp(26px,4.4vw,42px);line-height:1.15;margin:0 0 12px;letter-spacing:-.02em}
  .grad{background:linear-gradient(95deg,var(--amber),var(--violet));-webkit-background-clip:text;background-clip:text;color:transparent}
  .lead{color:var(--sub);font-size:16.5px;max-width:640px;margin:0 0 8px}
  h2{font-size:13px;text-transform:uppercase;letter-spacing:.12em;color:var(--faint);margin:38px 0 14px;font-weight:600}
  .grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:14px}
  .card{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:18px 18px 16px}
  .card .k{font-family:var(--mono);font-size:12px;color:var(--amber)} .card h3{margin:6px 0 6px;font-size:15.5px}
  .card p{margin:0 0 14px;color:var(--sub);font-size:13.5px}
  button{font:inherit;font-size:13.5px;font-weight:600;cursor:pointer;border-radius:9px;padding:8px 14px;border:1px solid var(--line);
    background:transparent;color:var(--ink);transition:transform .15s ease,background .15s ease}
  button:hover{background:rgba(148,163,184,.1)} button:focus-visible,a:focus-visible{outline:2px solid var(--amber);outline-offset:2px}
  button.primary{background:var(--amber);color:#1A1203;border-color:transparent} button.primary:hover{background:#FFB93F;transform:translateY(-1px)}
  .row{display:flex;gap:10px;flex-wrap:wrap}
  .accounts{list-style:none;margin:0;padding:0;display:grid;gap:8px}
  .accounts li{display:flex;align-items:center;gap:10px;background:var(--bg2);border:1px solid var(--line);border-radius:10px;padding:10px 14px}
  .accounts .dot{width:10px;height:10px;border-radius:50%;background:var(--c);box-shadow:0 0 0 4px color-mix(in srgb,var(--c) 22%,transparent)}
  .accounts .here{font-family:var(--mono);font-size:11px;color:var(--teal);border:1px solid rgba(45,212,191,.3);padding:1px 8px;border-radius:20px}
  .accounts .mail{margin-left:auto;color:var(--sub);font-size:13px} .warn{color:var(--amber)}
  .banner{margin-top:18px;background:rgba(245,165,36,.08);border:1px solid rgba(245,165,36,.3);border-radius:12px;padding:12px 16px;display:flex;gap:14px;align-items:center;flex-wrap:wrap}
  .banner p{margin:0;flex:1;min-width:220px}
  kbd{font-family:var(--mono);font-size:12.5px;background:var(--bg2);border:1px solid var(--line);border-bottom-width:2px;border-radius:6px;padding:2px 7px}
  .tips{display:grid;gap:10px;margin:0;padding:0;list-style:none} .tips li{color:var(--sub);font-size:14px} .tips b{color:var(--ink)}
  .trust{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:10px;margin:0;padding:0;list-style:none}
  .trust li{font-size:13.5px;color:var(--sub);padding-left:22px;position:relative} .trust li::before{content:"✓";position:absolute;left:0;color:var(--teal);font-weight:700}
  .rel{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:6px 20px 10px;margin-top:14px}
  .rel h3{font-size:16px;display:flex;gap:10px;align-items:center} .rel li{color:var(--sub);font-size:14px;margin:4px 0}
  .tag{font-family:var(--mono);font-size:11.5px;color:var(--violet);border:1px solid rgba(167,139,250,.35);padding:1px 8px;border-radius:20px}
  footer{margin-top:44px;padding-top:18px;border-top:1px solid var(--line);display:flex;gap:16px;flex-wrap:wrap;align-items:center;color:var(--faint);font-size:12.5px}
  footer a{color:var(--sub);cursor:pointer;text-decoration:none} footer a:hover{color:var(--ink)} footer .sp{flex:1}
  .mt{margin-top:12px} .fine{color:var(--faint);font-size:11.5px;margin-top:14px}
  .c-blue{--c:#60A5FA} .c-green{--c:#4ADE80} .c-purple{--c:#A78BFA} .c-orange{--c:#FB923C} .c-red{--c:#F87171} .c-yellow{--c:#F5A524} .c-neutral{--c:#CBD5E1}
  label{display:inline-flex;gap:8px;align-items:center;cursor:pointer}
  @media (prefers-reduced-motion:reduce){*{transition:none!important}}
</style></head>
<body><div class="wrap">
  <header><img src="${logo}" alt=""><div><div class="n">Claude Switchboard</div><div class="v">v${esc(version)} · unofficial · open source</div></div></header>
  ${hero}
  ${needsSignIn ? `<div class="banner"><p><b>${esc(active!.name)}</b> is used in this window but isn't signed in yet.</p><button class="primary" data-cmd="claudeSwitchboard.signInHere">Sign in now</button></div>` : ''}
  ${notes ? `<h2>Release notes</h2>${notes}` : ''}

  <h2>Get started in three steps</h2>
  <div class="grid">
    <div class="card"><div class="k">01</div><h3>Add an account</h3><p>Give it a name, a colour and an icon. Your MCP servers and trusted folders come along.</p>
      <button class="primary" data-cmd="claudeSwitchboard.add">Add account…</button></div>
    <div class="card"><div class="k">02</div><h3>Sign in once</h3><p>Use it in a window and Claude Code shows its own sign-in screen. Switchboard never sees your tokens.</p>
      <button data-cmd="claudeSwitchboard.signInHere">Sign in…</button></div>
    <div class="card"><div class="k">03</div><h3>Run them side by side</h3><p>Switch any window in a second, or open a new window that's already on another account.</p>
      <div class="row"><button data-cmd="claudeSwitchboard.switch">Switch…</button><button data-cmd="claudeSwitchboard.openFolderAs">New window as…</button></div></div>
  </div>

  <h2>Your accounts</h2>
  <ul class="accounts">${accounts}</ul>
  <div class="row mt"><button data-cmd="workbench.view.extension.claudeSwitchboard">Open the Accounts sidebar</button><button data-cmd="claudeSwitchboard.doctor">Run Doctor</button></div>

  <h2>Good to know</h2>
  <ul class="tips">
    <li><kbd>${shortcut}</kbd> &nbsp;switches the account of the current window. The status bar (bottom left) always shows which one is in use; click it to switch.</li>
    <li><b>Conversations are shared.</b> Every account reads and writes the same history in <code>~/.claude</code>, so you can resume any chat with any account.</li>
    <li><b>Folder rules</b> pick the account automatically, e.g. everything under <code>~/code/client-x</code>. <a data-cmd="claudeSwitchboard.addFolderRule" href="#">Add one…</a></li>
    <li><b>Terminals follow the window.</b> Running <code>claude</code> in an integrated terminal uses the same account as the panel.</li>
  </ul>

  <h2>Built to be trusted</h2>
  <ul class="trust">
    <li>Never reads, copies or swaps your tokens</li>
    <li>Never writes Claude Code's settings</li>
    <li>No network, no telemetry, no dependencies</li>
    <li>Deletes nothing outside ~/.claude-switchboard</li>
    <li>Uninstall removes everything it created</li>
    <li>MIT-licensed, ~2k lines you can read</li>
  </ul>

  <footer>
    <a data-link="guide" href="#">User guide</a><a data-link="how" href="#">How it works</a><a data-link="trouble" href="#">Troubleshooting</a>
    <a data-link="security" href="#">Security</a><a data-link="changelog" href="#">Changelog</a><a data-link="repo" href="#">GitHub</a><a data-link="site" href="#">Website</a>
    <span class="sp"></span>
    <label><input type="checkbox" id="hide" ${hideUpdates ? 'checked' : ''}> Don't show what's new after updates</label>
  </footer>
  <p class="fine">Unofficial: not affiliated with or endorsed by Anthropic. Claude and Claude Code are trademarks of Anthropic.</p>
</div>
<script nonce="${nonce}">
  const vscode = acquireVsCodeApi();
  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-cmd],[data-link]');
    if (!el) return;
    e.preventDefault();
    if (el.dataset.cmd) vscode.postMessage({ type: 'command', command: el.dataset.cmd });
    else vscode.postMessage({ type: 'link', link: el.dataset.link });
  });
  document.getElementById('hide').addEventListener('change', (e) => vscode.postMessage({ type: 'hideUpdates', value: e.target.checked }));
</script>
</body></html>`;
  }

  dispose(): void {
    this.panel?.dispose();
    this.subs.forEach((s) => s.dispose());
  }
}

function esc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/** Theme colour id → a CSS class with a concrete colour (the webview has its own palette, and its CSP forbids inline styles). */
function colorClass(id: string): string {
  const name = id.startsWith('charts.') ? id.slice(7) : '';
  return ['blue', 'green', 'purple', 'orange', 'red', 'yellow'].includes(name) ? `c-${name}` : 'c-neutral';
}
