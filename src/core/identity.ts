import * as fs from 'fs';

/** Non-secret account details Claude Code keeps in `.claude.json` → `oauthAccount`. */
export interface Identity {
  signedIn: boolean;
  email?: string;
  name?: string;
  org?: string;
  plan?: string;
}

const cache = new Map<string, { mtimeMs: number; value: Identity }>();

function prettyPlan(raw: unknown): string | undefined {
  if (typeof raw !== 'string' || !raw) return undefined;
  return raw
    .replace(/^claude_/, '')
    .split(/[_\s]+/)
    .filter(Boolean)
    .map((w) => w[0].toUpperCase() + w.slice(1))
    .join(' ');
}

/** Reads identity from a `.claude.json`. Only these display fields are read into memory. */
export function readIdentity(globalJsonPath: string): Identity {
  let mtimeMs = -1;
  try {
    mtimeMs = fs.statSync(globalJsonPath).mtimeMs;
  } catch {
    return { signedIn: false };
  }
  const hit = cache.get(globalJsonPath);
  if (hit && hit.mtimeMs === mtimeMs) return hit.value;

  let value: Identity = { signedIn: false };
  try {
    const acct = JSON.parse(fs.readFileSync(globalJsonPath, 'utf8'))?.oauthAccount;
    if (acct && typeof acct === 'object') {
      value = {
        signedIn: true,
        email: typeof acct.emailAddress === 'string' ? acct.emailAddress : undefined,
        name: typeof acct.displayName === 'string' ? acct.displayName : undefined,
        org: typeof acct.organizationName === 'string' ? acct.organizationName : undefined,
        plan: prettyPlan(acct.organizationType ?? acct.billingType),
      };
    }
  } catch {
    // Being rewritten right now; the file watcher will refresh us.
  }
  cache.set(globalJsonPath, { mtimeMs, value });
  return value;
}
