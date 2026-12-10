import * as os from 'os';
import * as path from 'path';
import { expandHome } from './paths';

/**
 * Builds the terminal command that runs the claude CLI as `p`. The only
 * variable part is the profile folder path (home dir + validated id), and it
 * is quoted for the target shell anyway.
 */
export function cliCommand(p: { configDir?: string }, shell: string): string {
  const sh = path.basename(shell || (os.platform() === 'win32' ? 'powershell' : 'sh')).toLowerCase();
  const dir = p.configDir ? expandHome(p.configDir) : undefined;
  if (sh.includes('pwsh') || sh.includes('powershell')) {
    const q = (s: string) => `'${s.replace(/'/g, "''")}'`;
    return dir ? `$env:CLAUDE_CONFIG_DIR=${q(dir)}; claude` : 'Remove-Item Env:CLAUDE_CONFIG_DIR -ErrorAction SilentlyContinue; claude';
  }
  if (sh === 'cmd.exe' || sh === 'cmd') {
    return dir ? `set "CLAUDE_CONFIG_DIR=${dir}" && claude` : 'set "CLAUDE_CONFIG_DIR=" && claude';
  }
  const q = (s: string) => `'${s.replace(/'/g, `'\\''`)}'`;
  return dir ? `env CLAUDE_CONFIG_DIR=${q(dir)} claude` : 'env -u CLAUDE_CONFIG_DIR claude';
}
