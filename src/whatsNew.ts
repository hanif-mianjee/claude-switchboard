/**
 * Release highlights shown on the "What's new" page after an update.
 * Keyed by `major.minor`; add an entry whenever you bump the minor version.
 * Plain text only (rendered escaped). Keep each item to one sentence.
 */
export const WHATS_NEW: Record<string, { title: string; items: string[] }> = {
  '0.3': {
    title: 'Email in the status bar, a default account, and a richer sidebar',
    items: [
      'The status bar shows a short form of the email next to the account name (setting: Status Bar: Email).',
      'Click ☆ on an account (or right-click it) to make it the default for new windows.',
      'The sidebar stays one small row per account, with Git-style marks: ✓ this window, ★ default for new windows, ! needs sign-in.',
      'This window’s account is listed first. Hover a row for Use here, Open in new window, ☆ Default and Edit; click it for every action.',
      'The activity-bar icon counts accounts waiting for a sign-in.',
      'More actions in the sidebar: hover buttons, a full right-click menu, and more in the view’s ⋯ menu.',
    ],
  },
  '0.2': {
    title: 'Edit Account, icons and one-click sign-in',
    items: [
      'Clicking the status bar when an account is not signed in now starts sign-in. The item is highlighted until you do.',
      'Edit Account: change the name, colour, icon, folder rules and new-window default in one place. Click any account in the sidebar to open it.',
      'Accounts have icons (Work, Home, Team, Startup, Lab…), shown in the status bar, sidebar, switcher and terminal tabs.',
      'A Sign In button appears on sidebar rows that need it.',
      'New docs: user guide, how it works, troubleshooting.',
    ],
  },
  '0.1': {
    title: 'First release',
    items: [
      'One Claude Code account per VS Code window, with a shared conversation history.',
      'Status bar indicator, Accounts sidebar, command palette and ⌘⌥⇧C / Ctrl+Alt+Shift+C.',
      'Open in New Window as…, folder rules, terminals that follow the window, and Doctor.',
      'Uninstalling removes everything Switchboard created.',
    ],
  },
};

export function majorMinor(version: string): string {
  const [maj = '0', min = '0'] = version.split('.');
  return `${maj}.${min}`;
}

function cmp(a: string, b: string): number {
  const [a1, a2] = a.split('.').map(Number);
  const [b1, b2] = b.split('.').map(Number);
  return a1 - b1 || a2 - b2;
}

/** Release notes newer than `from` (exclusive) up to `to` (inclusive), newest first. */
export function notesBetween(from: string | undefined, to: string): { version: string; title: string; items: string[] }[] {
  const lo = from ? majorMinor(from) : undefined;
  const hi = majorMinor(to);
  return Object.keys(WHATS_NEW)
    .filter((k) => cmp(k, hi) <= 0 && (!lo || cmp(k, lo) > 0))
    .sort((a, b) => cmp(b, a))
    .map((k) => ({ version: k, ...WHATS_NEW[k] }));
}
