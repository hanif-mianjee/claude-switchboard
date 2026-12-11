// Copies VS Code's icon font (codicons, CC-BY-4.0) into media/codicons so the
// Accounts card view (a webview) can show the same icons as the rest of VS Code.
// Runs as part of `npm run compile`; the copied files are git-ignored.
const fs = require('fs');
const path = require('path');
const src = path.join(__dirname, '..', 'node_modules', '@vscode', 'codicons', 'dist');
const dst = path.join(__dirname, '..', 'media', 'codicons');
fs.mkdirSync(dst, { recursive: true });
for (const f of ['codicon.css', 'codicon.ttf']) fs.copyFileSync(path.join(src, f), path.join(dst, f));
fs.copyFileSync(path.join(src, '..', 'LICENSE'), path.join(dst, 'LICENSE'));
