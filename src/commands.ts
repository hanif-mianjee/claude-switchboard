import * as path from 'path';
import * as vscode from 'vscode';
import { cliCommand } from './core/cli';
import { leaveHandoff } from './core/handoff';
import { linkProfile } from './core/linker';
import { DEFAULT_PROFILE_ID, folderKey, homeDir } from './core/paths';
import { createProfile, deleteProfile, describeRevert, revertAll } from './core/profiles';
import { COLORS, ICONS, updateRegistry } from './core/registry';
import { CLAUDE_EXTENSION_ID, Profile, SwitchboardState } from './state';
import { runDoctor } from './ui/doctor';
import { Node } from './ui/treeView';

type Arg = Node | string | undefined;
type Action = vscode.QuickPickItem & { run?: () => unknown };

/** Claude Code commands that open its panel, which shows the sign-in screen when needed. Tried in order. */
const CLAUDE_OPEN_COMMANDS = ['claude-vscode.editor.openLast', 'claude-vscode.sidebar.open', 'claude-vscode.editor.open'];

export function registerCommands(ctx: vscode.ExtensionContext, state: SwitchboardState, out: vscode.OutputChannel): void {
  const reg = (id: string, fn: (arg?: any) => unknown) =>
    ctx.subscriptions.push(
      vscode.commands.registerCommand(id, async (arg?: any) => {
        try {
          await fn(arg);
        } catch (e: any) {
          out.appendLine(`Error in ${id}: ${e?.stack ?? e}`);
          void vscode.window.showErrorMessage(`Claude Switchboard: ${e?.message ?? e}`);
        }
      }),
    );

  // ===== helpers =====

  const fromArg = (arg: Arg | { profileId?: unknown }): Profile | undefined => {
    if (!arg) return undefined;
    if (typeof arg === 'string') return state.find(arg);
    // Right-click on an account card: VS Code passes the card's data-vscode-context.
    if ('profileId' in arg && typeof arg.profileId === 'string') return state.find(arg.profileId);
    if ('type' in arg && (arg.type === 'profile' || arg.type === 'rule') && arg.profile) return state.find(arg.profile.id);
    return undefined;
  };

  const pick = async (arg: Arg, title: string, filter: (p: Profile) => boolean = () => true): Promise<Profile | undefined> => {
    const given = fromArg(arg);
    if (given) return given;
    const items = state.profiles().filter(filter).map((p) => profileItem(state, p));
    if (!items.length) {
      void vscode.window.showInformationMessage('No matching accounts. Add one first.');
      return undefined;
    }
    return (await vscode.window.showQuickPick(items, { title, placeHolder: 'Choose an account' }))?.profile;
  };

  /** Runs the chosen action of a menu; returns false when the user dismissed it. */
  const menu = async (items: Action[], options: vscode.QuickPickOptions): Promise<boolean> => {
    const choice = await vscode.window.showQuickPick(items, options);
    if (!choice) return false;
    await choice.run?.();
    return true;
  };

  const restartForSwitch = async () => {
    await vscode.commands.executeCommand('workbench.action.restartExtensionHost');
  };

  const fresh = (p: Profile) => {
    state.reload();
    return state.find(p.id);
  };

  const useInThisWindow = async (p: Profile, opts: { confirm?: boolean } = {}) => {
    if (state.active?.id === p.id) {
      void vscode.window.showInformationMessage(`This window already uses "${p.name}".`);
      return;
    }
    if (opts.confirm !== false && vscode.workspace.getConfiguration('claudeSwitchboard').get<boolean>('confirmBeforeSwitch', true)) {
      const choice = await vscode.window.showInformationMessage(
        `Use "${p.name}" in this window?`,
        {
          modal: true,
          detail:
            'Extensions restart in this window so Claude Code picks up the account (open editors stay). ' +
            'Conversations are shared by all accounts, so you can resume any of them. Other windows are not affected.',
        },
        'Switch',
      );
      if (choice !== 'Switch') return;
    }
    if (p.configDir) linkProfile(p.configDir, { createMissingInMain: false });
    await state.chooseForWindow(p.id);
    await restartForSwitch();
  };

  const signInTerminal = (p: Profile) => {
    const term = vscode.window.createTerminal({
      name: `Claude · ${p.name}`,
      iconPath: new vscode.ThemeIcon(p.icon),
      color: new vscode.ThemeColor(terminalColor(p.color)),
    });
    term.show();
    term.sendText(cliCommand(p, vscode.env.shell));
  };

  /** Opens Claude Code's own panel; when the account has no login it shows Claude's sign-in screen. */
  const openClaudePanel = async (): Promise<boolean> => {
    if (!vscode.extensions.getExtension(CLAUDE_EXTENSION_ID)) return false;
    const available = new Set(await vscode.commands.getCommands(true));
    for (const cmd of CLAUDE_OPEN_COMMANDS) {
      if (!available.has(cmd)) continue;
      try {
        await vscode.commands.executeCommand(cmd);
        return true;
      } catch {
        // try the next one
      }
    }
    return false;
  };

  /** Everything that helps an account get signed in, adapted to where it is used. */
  const signInFlow = async (p: Profile) => {
    const here = state.active?.id === p.id;
    const id = state.identity(p);
    const items: Action[] = [];
    if (here) {
      items.push({
        label: '$(sign-in) Sign in with the Claude Code panel',
        detail: 'Opens Claude Code in this window; it shows its sign-in screen for this account.',
        run: async () => {
          if (!(await openClaudePanel())) {
            const c = await vscode.window.showWarningMessage('Could not open the Claude Code panel. Sign in from a terminal instead?', 'Open Terminal');
            if (c) signInTerminal(p);
          }
        },
      });
    } else {
      items.push(
        { label: '$(arrow-swap) Use it in this window, then sign in', detail: 'Extensions restart here; Claude Code then asks you to sign in.', run: () => useInThisWindow(p) },
        { label: '$(empty-window) Open a new window with it', detail: 'Sign in there; this window keeps its account.', run: () => openFolderAs(p) },
      );
    }
    items.push({ label: '$(terminal) Sign in from a terminal', detail: 'Runs the claude CLI with this account; type /login if it does not ask.', run: () => signInTerminal(p) });
    if (here) {
      items.push(
        { label: '', kind: vscode.QuickPickItemKind.Separator },
        { label: '$(arrow-swap) Use another account…', run: () => vscode.commands.executeCommand('claudeSwitchboard.switch') },
        { label: '$(edit) Edit this account…', run: () => editFlow(p) },
      );
    }
    await menu(items, {
      title: id.signedIn ? `"${p.name}" is signed in as ${id.email ?? 'an account'}` : `"${p.name}" isn't signed in yet`,
      placeHolder: 'How would you like to sign in?',
    });
  };

  const openFolderAs = async (p: Profile) => {
    const where = await vscode.window.showQuickPick(
      [
        { label: '$(folder-opened) Choose a folder…', value: 'folder' },
        { label: '$(empty-window) Empty window', value: 'empty' },
      ],
      { title: `Open a new window as "${p.name}"` },
    );
    if (!where) return;
    if (where.value === 'empty') {
      leaveHandoff(undefined, p.id);
      await vscode.commands.executeCommand('workbench.action.newWindow');
      return;
    }
    const uris = await vscode.window.showOpenDialog({ canSelectFolders: true, canSelectFiles: false, openLabel: `Open as ${p.name}` });
    if (!uris?.length) return;
    const folder = uris[0];
    const alreadyHere = (vscode.workspace.workspaceFolders ?? []).some((f) => folderKey(f.uri.fsPath) === folderKey(folder.fsPath));
    if (alreadyHere) {
      void vscode.window.showInformationMessage('That folder is open in this window. Use "Switch Account" here instead.');
      return;
    }
    leaveHandoff(folder.fsPath, p.id);
    await vscode.commands.executeCommand('vscode.openFolder', folder, { forceNewWindow: true });
  };

  // ----- editing pieces (shared by the Edit hub and the single commands) -----

  const askName = async (current: string | undefined, title: string, ignoreId?: string): Promise<string | undefined> => {
    const taken = new Set(state.profiles().filter((p) => p.id !== ignoreId).map((p) => p.name.toLowerCase()));
    const name = await vscode.window.showInputBox({
      title,
      value: current,
      prompt: 'A short name you will recognise in the status bar',
      placeHolder: 'Work, Personal, Client X…',
      validateInput: (v) => {
        const t = v.trim();
        if (!t) return 'Enter a name';
        if (t.length > 40) return 'Keep it under 40 characters';
        if (taken.has(t.toLowerCase())) return 'You already have an account with this name';
        return undefined;
      },
    });
    return name?.trim() || undefined;
  };

  const askColor = async (current: string | undefined, title: string): Promise<string | undefined> => {
    const used = new Set(state.profiles().map((p) => p.color));
    const items = COLORS.map((c) => ({
      label: c.label,
      description: c.id === current ? 'current' : used.has(c.id) ? 'in use' : undefined,
      iconPath: new vscode.ThemeIcon('circle-filled', new vscode.ThemeColor(c.id)),
      id: c.id,
    }));
    if (!current) items.sort((a, b) => Number(used.has(a.id)) - Number(used.has(b.id)));
    return (await vscode.window.showQuickPick(items, { title, placeHolder: 'Shown in the status bar, sidebar and terminal tab' }))?.id;
  };

  const askIcon = async (current: string | undefined, color: string, title: string): Promise<string | undefined> => {
    const items = ICONS.map((i) => ({
      label: i.label,
      description: i.id === current ? 'current' : undefined,
      iconPath: new vscode.ThemeIcon(i.id, new vscode.ThemeColor(color)),
      id: i.id,
    }));
    return (await vscode.window.showQuickPick(items, { title, placeHolder: 'Shown in the status bar and sidebar' }))?.id;
  };

  const saveProfile = (p: Profile, change: { name?: string; color?: string; icon?: string }) => {
    updateRegistry((r) => {
      if (p.isDefault) {
        if (change.name) r.defaultName = change.name;
        if (change.color) r.defaultColor = change.color;
        if (change.icon) r.defaultIcon = change.icon;
        return;
      }
      for (const x of r.profiles) {
        if (x.id !== p.id) continue;
        if (change.name) x.name = change.name;
        if (change.color) x.color = change.color;
        if (change.icon) x.icon = change.icon;
      }
    });
    state.reload();
  };

  const addFolderRuleFor = async (p: Profile) => {
    const open = (vscode.workspace.workspaceFolders ?? []).filter((f) => f.uri.scheme === 'file');
    const options = [
      ...open.map((f) => ({ label: `$(folder) ${f.name}`, description: tildify(f.uri.fsPath), path: f.uri.fsPath })),
      { label: '$(folder-opened) Choose a folder…', description: 'Every project inside it uses this account', path: '' },
    ];
    const choice = await vscode.window.showQuickPick(options, { title: `Folders that always use "${p.name}"` });
    if (!choice) return;
    let folder = choice.path;
    if (!folder) {
      const uris = await vscode.window.showOpenDialog({ canSelectFolders: true, canSelectFiles: false, openLabel: 'Use this folder' });
      if (!uris?.length) return;
      folder = uris[0].fsPath;
    }
    updateRegistry((r) => {
      r.folderRules = r.folderRules.filter((x) => folderKey(x.folder) !== folderKey(folder));
      r.folderRules.push({ folder: tildify(folder), profileId: p.id });
    });
    state.reload();
    void vscode.window.showInformationMessage(`Windows opened in ${tildify(folder)} will use "${p.name}" unless you pick another account in that window.`);
  };

  const removeRule = (folder: string) => {
    const target = folderKey(folder);
    updateRegistry((r) => (r.folderRules = r.folderRules.filter((x) => folderKey(x.folder) !== target)));
    state.reload();
  };

  const folderRulesFlow = async (p: Profile) => {
    const rules = state.reg.folderRules.filter((r) => r.profileId === p.id);
    const items: Action[] = rules.map((r) => ({
      label: `$(folder) ${r.folder}`,
      description: 'select to remove',
      run: () => removeRule(r.folder),
    }));
    items.push({ label: '$(add) Add a folder…', run: () => addFolderRuleFor(p) });
    await menu(items, { title: `Folders that always use "${p.name}"`, placeHolder: rules.length ? 'Pick a folder to remove it, or add one' : 'No folders yet' });
  };

  const deleteFlow = async (p: Profile): Promise<boolean> => {
    if (p.isDefault) {
      void vscode.window.showWarningMessage('The Default account is your normal ~/.claude and is never deleted.');
      return false;
    }
    const choice = await vscode.window.showWarningMessage(
      `Delete the account "${p.name}"?`,
      {
        modal: true,
        detail:
          `Signs "${p.name}" out of Claude Code on this computer and removes ${p.configDir}.\n\n` +
          'Your conversations are kept: they live in the shared ~/.claude. Windows still using this account switch to Default the next time they restart.',
      },
      'Delete',
    );
    if (choice !== 'Delete') return false;
    const wasHere = state.resolution.kind === 'profile' && state.resolution.id === p.id;
    out.show(true);
    await deleteProfile(p.id, (l) => out.appendLine(l));
    state.reload();
    if (wasHere) {
      await state.chooseForWindow(DEFAULT_PROFILE_ID);
      await restartForSwitch();
    }
    return true;
  };

  const toggleNewWindowDefault = (p: Profile) => {
    const already = state.reg.newWindowProfile === p.id && !p.isDefault;
    updateRegistry((r) => (r.newWindowProfile = already ? DEFAULT_PROFILE_ID : p.id));
    state.reload();
    const target = already ? state.find(DEFAULT_PROFILE_ID)! : p;
    void vscode.window.showInformationMessage(
      `New windows now start with "${target.name}" (unless a folder rule or that window's own choice says otherwise). Open windows keep their account.`,
    );
  };

  /** Every action for one account, for the card's ⋯ button, Enter key, and the palette. */
  const moreActionsFlow = async (p: Profile) => {
    const id = state.identity(p);
    const here = state.active?.id === p.id;
    const isNewDefault = state.reg.newWindowProfile === p.id;
    const items: Action[] = [
      ...(!here ? [{ label: '$(arrow-swap) Use in this window', run: () => useInThisWindow(p) }] : []),
      { label: '$(empty-window) Open in new window…', run: () => openFolderAs(p) },
      ...(!id.signedIn ? [{ label: '$(sign-in) Sign in…', run: () => signInFlow(p) }] : []),
      { label: '', kind: vscode.QuickPickItemKind.Separator },
      {
        label: isNewDefault ? '$(star-full) Default for new windows' : '$(star-empty) Make default for new windows',
        description: isNewDefault && !p.isDefault ? 'select to go back to the original account' : undefined,
        run: () => toggleNewWindowDefault(p),
      },
      { label: '$(folder) Always use for a folder…', run: () => addFolderRuleFor(p) },
      { label: '', kind: vscode.QuickPickItemKind.Separator },
      { label: '$(edit) Edit account…', run: () => editFlow(p) },
      { label: '$(tag) Rename…', run: async () => { const n = await askName(p.name, `Rename "${p.name}"`, p.id); if (n) saveProfile(p, { name: n }); } },
      { label: '$(paintcan) Change colour…', run: async () => { const c = await askColor(p.color, `Colour for "${p.name}"`); if (c) saveProfile(p, { color: c }); } },
      { label: `$(${p.icon}) Change icon…`, run: async () => { const i = await askIcon(p.icon, p.color, `Icon for "${p.name}"`); if (i) saveProfile(p, { icon: i }); } },
      { label: '', kind: vscode.QuickPickItemKind.Separator },
      { label: '$(terminal) Sign in from terminal', run: () => signInTerminal(p) },
      { label: '$(copy) Copy terminal command', run: () => vscode.commands.executeCommand('claudeSwitchboard.copyCliCommand', p.id) },
      { label: '$(folder-opened) Reveal account folder', run: () => vscode.commands.executeCommand('revealFileInOS', vscode.Uri.file(p.displayDir)) },
      ...(!p.isDefault ? [{ label: '', kind: vscode.QuickPickItemKind.Separator }, { label: '$(trash) Delete account…', run: () => deleteFlow(p) }] : []),
    ];
    await menu(items, { title: `${p.name}${id.email ? ` · ${id.email}` : ''}`, placeHolder: 'Choose an action' });
  };

  /** The "Edit Account" hub: every property in one place, re-shown after each change. */
  const editFlow = async (start: Profile) => {
    let p: Profile | undefined = start;
    for (;;) {
      p = fresh(p);
      if (!p) return;
      const cur = p;
      const id = state.identity(cur);
      const colorLabel = COLORS.find((c) => c.id === cur.color)?.label ?? cur.color;
      const iconLabel = ICONS.find((i) => i.id === cur.icon)?.label ?? cur.icon;
      const rules = state.reg.folderRules.filter((r) => r.profileId === cur.id).length;
      const isNewWindowDefault = state.reg.newWindowProfile === cur.id;
      let done = false;

      const items: Action[] = [
        { label: '$(tag) Name', description: cur.name, run: async () => { const n = await askName(cur.name, `Rename "${cur.name}"`, cur.id); if (n) saveProfile(cur, { name: n }); } },
        { label: '$(paintcan) Colour', description: colorLabel, run: async () => { const c = await askColor(cur.color, `Colour for "${cur.name}"`); if (c) saveProfile(cur, { color: c }); } },
        { label: `$(${cur.icon}) Icon`, description: iconLabel, run: async () => { const i = await askIcon(cur.icon, cur.color, `Icon for "${cur.name}"`); if (i) saveProfile(cur, { icon: i }); } },
        { label: '', kind: vscode.QuickPickItemKind.Separator },
        {
          label: '$(sign-in) Sign-in',
          description: id.signedIn ? `${id.email ?? 'signed in'}${id.plan ? ` · ${id.plan}` : ''}` : 'not signed in',
          run: () => {
            done = true;
            return signInFlow(cur);
          },
        },
        {
          label: '$(window) New windows',
          description: isNewWindowDefault ? 'use this account by default ✓' : 'select to make this the default',
          run: () => toggleNewWindowDefault(cur),
        },
        { label: '$(folder) Folder rules', description: rules ? `${rules} folder(s)` : 'none', run: () => folderRulesFlow(cur) },
        { label: '', kind: vscode.QuickPickItemKind.Separator },
        { label: '$(copy) Copy terminal command', run: () => vscode.commands.executeCommand('claudeSwitchboard.copyCliCommand', cur.id) },
        { label: '$(folder-opened) Reveal account folder', description: tildify(cur.displayDir), run: () => vscode.commands.executeCommand('revealFileInOS', vscode.Uri.file(cur.displayDir)) },
      ];
      if (!cur.isDefault) {
        items.push({
          label: '$(trash) Delete account…',
          run: async () => {
            if (await deleteFlow(cur)) done = true;
          },
        });
      }
      items.push({ label: '', kind: vscode.QuickPickItemKind.Separator }, { label: '$(check) Done', run: () => void (done = true) });

      const proceed = await menu(items, {
        title: `Edit account: ${cur.name}${state.active?.id === cur.id ? ' (this window)' : ''}`,
        placeHolder: 'Choose what to change',
      });
      if (!proceed || done) return;
    }
  };

  // ===== commands =====

  reg('claudeSwitchboard.switch', async () => {
    const items: Action[] = state.profiles().map((p) => ({ ...profileItem(state, p), run: () => useInThisWindow(p) }));
    items.push(
      { label: '', kind: vscode.QuickPickItemKind.Separator },
      { label: '$(add) Add account…', run: () => vscode.commands.executeCommand('claudeSwitchboard.add') },
      ...(state.active ? [{ label: '$(edit) Edit this account…', run: () => editFlow(state.active!) }] : []),
      { label: '$(empty-window) Open in new window as…', run: () => vscode.commands.executeCommand('claudeSwitchboard.openFolderAs') },
      { label: '$(pulse) Run Doctor', run: () => vscode.commands.executeCommand('claudeSwitchboard.doctor') },
    );
    await menu(items, {
      title: 'Claude account for this window',
      placeHolder: state.active ? `Now: ${state.active.name}` : 'Now: external CLAUDE_CONFIG_DIR',
      matchOnDescription: true,
    });
  });

  // What clicking the status bar does: sign in if this window's account has no login yet, otherwise switch.
  reg('claudeSwitchboard.statusBarClick', async () => {
    const p = state.active;
    if (p && !state.identity(p).signedIn) return signInFlow(p);
    return vscode.commands.executeCommand('claudeSwitchboard.switch');
  });

  reg('claudeSwitchboard.useProfile', async (arg: Arg) => {
    const p = await pick(arg, 'Use account in this window');
    if (p) await useInThisWindow(p);
  });

  reg('claudeSwitchboard.add', async () => {
    const name = await askName(undefined, 'Add Claude Account (1/4): name');
    if (!name) return;
    const color = await askColor(undefined, `Add Claude Account (2/4): colour for "${name}"`);
    if (!color) return;
    const icon = await askIcon(undefined, color, `Add Claude Account (3/4): icon for "${name}"`);
    if (!icon) return;

    const meta = createProfile(name, color, icon);
    state.reload();
    const p = state.find(meta.id)!;
    out.appendLine(`Created account "${p.name}" at ${p.configDir}`);

    await menu(
      [
        { label: '$(arrow-swap) Use it in this window and sign in', detail: 'Claude Code restarts here and shows its own sign-in screen.', run: () => useInThisWindow(p, { confirm: false }) },
        { label: '$(empty-window) Open a new window with it', detail: 'Keep this window on its current account.', run: () => openFolderAs(p) },
        { label: '$(terminal) Sign in from a terminal', detail: 'Runs the claude CLI with this account.', run: () => signInTerminal(p) },
        { label: 'Later', detail: 'Click the account in the status bar or sidebar whenever you are ready.' },
      ],
      { title: `Add Claude Account (4/4): "${p.name}" is ready. Sign in?` },
    );
  });

  reg('claudeSwitchboard.edit', async (arg: Arg) => {
    const p = await pick(arg, 'Edit account');
    if (p) await editFlow(p);
  });

  reg('claudeSwitchboard.signInHere', async (arg: Arg) => {
    const p = fromArg(arg) ?? state.active ?? (await pick(undefined, 'Sign in'));
    if (p) await signInFlow(p);
  });

  reg('claudeSwitchboard.openFolderAs', async (arg: Arg) => {
    const p = await pick(arg, 'Open a new window as…');
    if (p) await openFolderAs(p);
  });

  reg('claudeSwitchboard.signIn', async (arg: Arg) => {
    const p = await pick(arg, 'Sign in from a terminal');
    if (p) signInTerminal(p);
  });

  reg('claudeSwitchboard.rename', async (arg: Arg) => {
    const p = await pick(arg, 'Rename account');
    const n = p && (await askName(p.name, `Rename "${p.name}"`, p.id));
    if (p && n) saveProfile(p, { name: n });
  });

  reg('claudeSwitchboard.setColor', async (arg: Arg) => {
    const p = await pick(arg, 'Change colour');
    const c = p && (await askColor(p.color, `Colour for "${p.name}"`));
    if (p && c) saveProfile(p, { color: c });
  });

  reg('claudeSwitchboard.setIcon', async (arg: Arg) => {
    const p = await pick(arg, 'Change icon');
    const i = p && (await askIcon(p.icon, p.color, `Icon for "${p.name}"`));
    if (p && i) saveProfile(p, { icon: i });
  });

  reg('claudeSwitchboard.setNewWindowDefault', async (arg: Arg) => {
    const p = await pick(arg, 'Default account for new windows');
    if (p) toggleNewWindowDefault(p);
  });

  reg('claudeSwitchboard.moreActions', async (arg: Arg) => {
    const p = await pick(arg, 'Account actions');
    if (p) await moreActionsFlow(p);
  });

  reg('claudeSwitchboard.openSettings', () => vscode.commands.executeCommand('workbench.action.openSettings', '@ext:hanifmianjee.claude-switchboard'));

  reg('claudeSwitchboard.addFolderRule', async (arg: Arg) => {
    const p = await pick(arg, 'Always use an account for a folder');
    if (p) await addFolderRuleFor(p);
  });

  reg('claudeSwitchboard.removeFolderRule', async (arg: Arg) => {
    let rule: { folder: string } | undefined = arg && typeof arg !== 'string' && arg.type === 'rule' ? arg.rule : undefined;
    if (!rule) {
      const items = state.reg.folderRules.map((r) => ({ label: r.folder, description: state.find(r.profileId)?.name ?? r.profileId, rule: r }));
      if (!items.length) return void vscode.window.showInformationMessage('There are no folder rules.');
      rule = (await vscode.window.showQuickPick(items, { title: 'Remove folder rule' }))?.rule;
    }
    if (rule) removeRule(rule.folder);
  });

  reg('claudeSwitchboard.copyCliCommand', async (arg: Arg) => {
    const p = await pick(arg, 'Copy terminal command');
    if (!p) return;
    const cmd = cliCommand(p, vscode.env.shell);
    await vscode.env.clipboard.writeText(cmd);
    void vscode.window.showInformationMessage(`Copied: ${cmd}`);
  });

  reg('claudeSwitchboard.reveal', async (arg: Arg) => {
    const p = await pick(arg, 'Reveal account folder');
    if (p) await vscode.commands.executeCommand('revealFileInOS', vscode.Uri.file(p.displayDir));
  });

  reg('claudeSwitchboard.delete', async (arg: Arg) => {
    const p = await pick(arg, 'Delete account', (x) => !x.isDefault);
    if (p) await deleteFlow(p);
  });

  reg('claudeSwitchboard.doctor', () => runDoctor(state, out, { quietIfHealthy: false }));
  reg('claudeSwitchboard.refresh', () => state.reload());

  reg('claudeSwitchboard.removeAll', async () => {
    const preview = describeRevert();
    const choice = await vscode.window.showWarningMessage(
      'Remove all Claude Switchboard data?',
      {
        modal: true,
        detail:
          'This signs out every extra account and removes:\n\n• ' +
          preview.join('\n• ') +
          '\n\nYour normal ~/.claude, ~/.claude.json, your default login and every conversation are kept. ' +
          'Uninstalling the extension does the same automatically.',
      },
      'Remove Everything',
    );
    if (choice !== 'Remove Everything') return;
    out.show(true);
    await revertAll((l) => out.appendLine(l));
    out.appendLine('Done. Claude Code is back to exactly how it was before Switchboard.');
    state.reload();
    const after = await vscode.window.showInformationMessage(
      'All Switchboard data removed. Restart extensions in this window so Claude Code uses your default account?',
      'Restart Extensions',
      'Uninstall Switchboard Too',
    );
    if (after === 'Uninstall Switchboard Too') {
      await vscode.commands.executeCommand('workbench.extensions.uninstallExtension', ctx.extension.id);
    }
    if (after) await restartForSwitch();
  });
}

function profileItem(state: SwitchboardState, p: Profile): vscode.QuickPickItem & { profile: Profile } {
  const id = state.identity(p);
  const active = state.active?.id === p.id;
  return {
    label: p.name,
    iconPath: new vscode.ThemeIcon(p.icon, new vscode.ThemeColor(p.color)),
    description: [active ? '✓ this window' : '', id.signedIn ? id.email ?? 'signed in' : 'not signed in'].filter(Boolean).join(' · '),
    detail: [id.org, id.plan].filter(Boolean).join(' · ') || undefined,
    profile: p,
  };
}

function tildify(p: string): string {
  const home = homeDir();
  return p === home ? '~' : p.startsWith(home + path.sep) ? '~' + p.slice(home.length) : p;
}

function terminalColor(chart: string): string {
  const map: Record<string, string> = {
    'charts.blue': 'terminal.ansiBlue',
    'charts.green': 'terminal.ansiGreen',
    'charts.purple': 'terminal.ansiMagenta',
    'charts.orange': 'terminal.ansiYellow',
    'charts.red': 'terminal.ansiRed',
    'charts.yellow': 'terminal.ansiYellow',
  };
  return map[chart] ?? 'terminal.ansiWhite';
}
