// Regenerate every Claude Switchboard brand image: Marketplace screenshots,
// promo/social tiles and the extension icon.
//   cd store-assets && npm install && npm run build
// Edit the text/data HERE, never the generated SVG/PNG. Pure SVG -> PNG via sharp.
//
// Brand: dark "patch bay" theme. Amber = account A, violet = account B, teal = accent.
// All people, emails and companies are dummy data.
const sharp = require('sharp');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const OUT = __dirname;
const DOCS_IMG = path.join(ROOT, 'docs', 'img');
const MEDIA = path.join(ROOT, 'media');
fs.mkdirSync(DOCS_IMG, { recursive: true });

const C = {
  bg: '#0A0E1A', bg2: '#0F1424', card: '#131A2E', card2: '#0E1426', deep: '#070A13',
  line: '#24304D', line2: '#33405F',
  ink: '#F8FAFC', sub: '#94A3B8', faint: '#64748B',
  amber: '#F5A524', violet: '#A78BFA', teal: '#2DD4BF', red: '#F87171',
  warnBg: '#7A5A0B', chrome: '#0C1120', code: '#0B1020',
  kw: '#C4B5FD', str: '#FCD34D', fn: '#5EEAD4', cm: '#5B6884', num: '#F9A8D4',
};
const SANS = 'Helvetica, Arial, sans-serif';
const MONO = 'Menlo, Monaco, Courier New, monospace';
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const tw = (s, size, mono = false) => String(s).length * size * (mono ? 0.6 : 0.56);

// ---- dummy data ----
const A = {
  personal: { name: 'Personal', icon: 'home', color: C.amber, email: 'alex@personal.dev', plan: 'Max', org: null },
  work: { name: 'Work', icon: 'briefcase', color: C.violet, email: 'alex@acme.dev', plan: 'Team', org: 'Acme' },
  client: { name: 'Client X', icon: 'rocket', color: C.teal, email: null, plan: null, org: null },
};
const RULE_FOLDER = '~/code/acme/api';

// ---- logo (embedded from media/logo.svg, ids namespaced) ----
const LOGO_SRC = fs.readFileSync(path.join(MEDIA, 'logo.svg'), 'utf8');
let logoN = 0;
function logo(x, y, size) {
  const p = `lg${logoN++}-`;
  const inner = LOGO_SRC.replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '')
    .replace(/id="([^"]+)"/g, `id="${p}$1"`).replace(/url\(#([^)]+)\)/g, `url(#${p}$1)`);
  return `<svg x="${x}" y="${y}" width="${size}" height="${size}" viewBox="0 0 128 128">${inner}</svg>`;
}

function defs() {
  return `<defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${C.bg2}"/><stop offset="1" stop-color="${C.deep}"/></linearGradient>
    <radialGradient id="glowA" cx="0.15" cy="0" r="0.9"><stop offset="0" stop-color="${C.amber}" stop-opacity="0.16"/><stop offset="0.7" stop-color="${C.amber}" stop-opacity="0"/></radialGradient>
    <radialGradient id="glowB" cx="0.9" cy="1" r="0.9"><stop offset="0" stop-color="${C.violet}" stop-opacity="0.16"/><stop offset="0.7" stop-color="${C.violet}" stop-opacity="0"/></radialGradient>
    <linearGradient id="sig" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${C.amber}"/><stop offset="1" stop-color="${C.violet}"/></linearGradient>
    <linearGradient id="sigd" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${C.amber}"/><stop offset="1" stop-color="${C.violet}"/></linearGradient>
  </defs>`;
}
function wrap(w, h, inner) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" font-family="${SANS}">${defs()}${inner}</svg>`;
}
function page(w, h) {
  let s = `<rect width="${w}" height="${h}" fill="url(#bg)"/><rect width="${w}" height="${h}" fill="url(#glowA)"/><rect width="${w}" height="${h}" fill="url(#glowB)"/>`;
  for (let gx = 0; gx <= w; gx += 44) s += `<line x1="${gx}" y1="0" x2="${gx}" y2="${h}" stroke="#94A3B8" stroke-opacity="0.04"/>`;
  for (let gy = 0; gy <= h; gy += 44) s += `<line x1="0" y1="${gy}" x2="${w}" y2="${gy}" stroke="#94A3B8" stroke-opacity="0.04"/>`;
  return s;
}
function T(x, y, str, o = {}) {
  const { size = 20, weight = 400, fill = C.ink, mono = false, anchor = 'start', ls = 0, op = 1 } = o;
  return `<text x="${x}" y="${y}" font-family="${mono ? MONO : SANS}" font-size="${size}" font-weight="${weight}" fill="${fill}" text-anchor="${anchor}"${ls ? ` letter-spacing="${ls}"` : ''}${op !== 1 ? ` opacity="${op}"` : ''}>${esc(str)}</text>`;
}
/** Text made of coloured segments: [[text, colour], …] */
function TS(x, y, segs, o = {}) {
  const { size = 14, mono = true, weight = 400 } = o;
  return `<text x="${x}" y="${y}" font-family="${mono ? MONO : SANS}" font-size="${size}" font-weight="${weight}" xml:space="preserve">${segs
    .map(([t, c]) => `<tspan fill="${c}">${esc(t)}</tspan>`).join('')}</text>`;
}
function card(x, y, w, h, r = 14, fill = C.card, shadow = true) {
  let s = '';
  if (shadow) s += `<rect x="${x + 3}" y="${y + 14}" width="${w}" height="${h}" rx="${r}" fill="#000" opacity="0.45"/>`;
  s += `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" stroke="${C.line}"/>`;
  return s;
}

// ---- glyphs (codicon-like, stroke drawings centred on cx,cy in a box of size s) ----
function glyph(name, cx, cy, s, color, sw = null) {
  const k = s / 16;
  const w = sw ?? Math.max(1.4, 1.5 * k);
  const g = (d, extra = '') => `<g transform="translate(${cx - 8 * k},${cy - 8 * k}) scale(${k})" fill="none" stroke="${color}" stroke-width="${w / k}" stroke-linecap="round" stroke-linejoin="round"${extra}>${d}</g>`;
  switch (name) {
    case 'home': return g('<path d="M2 8 L8 2.5 L14 8"/><path d="M4 7 V13.5 H12 V7"/><path d="M6.8 13.5 V10 H9.2 V13.5"/>');
    case 'briefcase': return g('<rect x="2" y="5" width="12" height="8.5" rx="1.5"/><path d="M6 5 V3.2 H10 V5"/><path d="M2 9 H14"/>');
    case 'rocket': return g('<path d="M8 1.8 C11 4 11.5 8 10.2 11.5 H5.8 C4.5 8 5 4 8 1.8 Z"/><circle cx="8" cy="6.5" r="1.3"/><path d="M5.8 9.5 L3.5 12 L5.6 12.4"/><path d="M10.2 9.5 L12.5 12 L10.4 12.4"/><path d="M7 13.5 L8 15 L9 13.5"/>');
    case 'account': return g('<circle cx="8" cy="5.5" r="3"/><path d="M2.5 14 C3.5 10.5 12.5 10.5 13.5 14"/>');
    case 'check': return g('<path d="M3 8.5 L6.5 12 L13 4.5"/>');
    case 'plus': return g('<path d="M8 3 V13 M3 8 H13"/>');
    case 'edit': return g('<path d="M10.5 2.5 L13.5 5.5 L5.5 13.5 H2.5 V10.5 Z"/><path d="M9 4 L12 7"/>');
    case 'folder': return g('<path d="M1.8 4 H6.2 L7.6 5.6 H14.2 V13 H1.8 Z"/>');
    case 'window': return g('<rect x="2" y="2.5" width="12" height="11" rx="1.2"/><path d="M2 5.5 H14"/>');
    case 'signin': return g('<path d="M9 2.5 H13.5 V13.5 H9"/><path d="M2 8 H10 M7 5 L10 8 L7 11"/>');
    case 'trash': return g('<path d="M3 4.5 H13 M6 4.5 V2.8 H10 V4.5"/><path d="M4.3 4.5 L5 13.5 H11 L11.7 4.5"/>');
    case 'copy': return g('<rect x="5" y="5" width="8.5" height="8.5" rx="1"/><path d="M11 5 V2.5 H2.5 V11 H5"/>');
    case 'tag': return g('<path d="M2 2.5 H8 L14 8.5 L8.5 14 L2 7.8 Z"/><circle cx="5.2" cy="5.6" r="1"/>');
    case 'paint': return g('<path d="M8 2 C10.5 5.5 12.5 7.8 12.5 10 A4.5 4.5 0 0 1 3.5 10 C3.5 7.8 5.5 5.5 8 2 Z"/>');
    case 'pulse': return g('<path d="M1.5 8.5 H4.5 L6.5 3.5 L9.5 13 L11.5 8.5 H14.5"/>');
    case 'swap': return g('<path d="M2.5 5.5 H13 M10 2.5 L13 5.5 L10 8.5"/><path d="M13.5 10.5 H3 M6 7.5 L3 10.5 L6 13.5"/>');
    case 'files': return g('<path d="M4 1.8 H9.5 L12.5 4.8 V14.2 H4 Z"/><path d="M9.5 1.8 V4.8 H12.5"/>');
    case 'search': return g('<circle cx="7" cy="7" r="4.3"/><path d="M10.2 10.2 L14 14"/>');
    case 'git': return g('<circle cx="4.5" cy="3.5" r="1.6"/><circle cx="4.5" cy="12.5" r="1.6"/><circle cx="11.5" cy="6" r="1.6"/><path d="M4.5 5.1 V10.9 M11.5 7.6 C11.5 10 4.5 9 4.5 10.9"/>');
    case 'ext': return g('<rect x="2" y="2" width="5" height="5"/><rect x="2" y="9" width="5" height="5"/><rect x="9" y="9" width="5" height="5"/><rect x="9.5" y="1.5" width="5" height="5" transform="rotate(12 12 4)"/>');
    case 'toggle': return g('<rect x="1" y="4.5" width="14" height="7" rx="3.5"/><circle cx="11.3" cy="8" r="2" fill="' + color + '"/>');
    case 'terminal': return g('<path d="M3 4.5 L7 8 L3 11.5 M8.5 12 H13"/>');
    case 'close': return g('<path d="M4 4 L12 12 M12 4 L4 12"/>');
    case 'key': return g('<circle cx="5" cy="8" r="3"/><path d="M8 8 H14.5 M12 8 V10.5 M14 8 V10"/>');
    case 'link': return g('<path d="M6.8 9.2 L9.2 6.8"/><path d="M5.5 7.6 L3.8 9.3 A2.4 2.4 0 0 0 7.2 12.7 L8.9 11"/><path d="M10.5 8.4 L12.2 6.7 A2.4 2.4 0 0 0 8.8 3.3 L7.1 5"/>');
    case 'chat': return g('<path d="M2 3 H14 V11 H7 L4 13.8 V11 H2 Z"/>');
    default: return '';
  }
}
function spark(cx, cy, r, color) {
  return `<path d="M${cx} ${cy - r} Q${cx} ${cy} ${cx + r} ${cy} Q${cx} ${cy} ${cx} ${cy + r} Q${cx} ${cy} ${cx - r} ${cy} Q${cx} ${cy} ${cx} ${cy - r} Z" fill="${color}"/>`;
}
function pill(x, y, label, color, o = {}) {
  const { size = 18, h = 40, glyphName = null, fillOp = 0.14 } = o;
  const gw = glyphName ? size + 10 : 0;
  const w = Math.round(tw(label, size) + 36 + gw);
  let s = `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${h / 2}" fill="${color}" fill-opacity="${fillOp}" stroke="${color}" stroke-opacity="0.55"/>`;
  if (glyphName) s += glyph(glyphName, x + 18 + size / 2, y + h / 2, size, color);
  s += T(x + 18 + gw, y + h / 2 + size * 0.36, label, { size, weight: 700, fill: color });
  return { svg: s, w };
}

// ---- a dark VS Code window ----
const CODE = [
  [['import', C.kw], [' { retry } ', C.ink], ['from', C.kw], [" './net'", C.str], [';', C.sub]],
  [],
  [['// Sync the orders feed every minute', C.cm]],
  [['export async function', C.kw], [' syncOrders', C.fn], ['(api: Api) {', C.ink]],
  [['  const', C.kw], [' res = ', C.ink], ['await', C.kw], [' retry', C.fn], ['(() => api.', C.ink], ['get', C.fn], ["('/orders'", C.str], [')', C.ink]],
  [['    , { attempts: ', C.ink], ['5', C.num], [', backoff: ', C.ink], ['250', C.num], [' });', C.ink]],
  [['  return', C.kw], [' res.items.', C.ink], ['filter', C.fn], ['(o => o.open);', C.ink]],
  [['}', C.ink]],
  [],
  [['export const', C.kw], [' INTERVAL_MS = ', C.ink], ['60_000', C.num], [';', C.sub]],
];

function statusBar(x, y, w, acct, o = {}) {
  const { h = 24, size = 12.5, warn = false, highlight = false, label = null, right = 'Ln 6, Col 31  ·  UTF-8  ·  TypeScript' } = o;
  let s = `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${C.card2}"/><line x1="${x}" y1="${y}" x2="${x + w}" y2="${y}" stroke="${C.line}"/>`;
  // Matches the extension's default `statusBar.email: "short"` (name · local@firstDomainLabel).
  const short = acct.email ? acct.email.replace(/@([^.]+).*$/, '@$1') : null;
  const text = label ?? (short ? `${acct.name} · ${short}` : acct.name);
  const iw = Math.round(tw(text, size) + size * 2.6 + 14);
  const ix = x + 8;
  if (warn) s += `<rect x="${ix}" y="${y + 1}" width="${iw}" height="${h - 1}" fill="${C.warnBg}"/>`;
  else if (highlight) s += `<rect x="${ix}" y="${y + 1}" width="${iw}" height="${h - 1}" fill="${acct.color}" fill-opacity="0.12"/>`;
  const col = warn ? C.ink : acct.color;
  s += glyph(acct.icon, ix + 7 + size / 2, y + h / 2, size * 1.05, col);
  s += T(ix + 14 + size * 1.25, y + h / 2 + size * 0.36, text, { size, weight: 600, fill: col });
  if (right) s += T(x + w - 12, y + h / 2 + size * 0.36, right, { size: size * 0.92, fill: C.faint, anchor: 'end' });
  return { svg: s, itemX: ix, itemW: iw };
}

let clipN = 0;
function vscodeWindow(x, y, w, h, o = {}) {
  const { acct = A.personal, title = 'api — Visual Studio Code', chat = true, sidebar = null, sidebarW = 0, code = CODE, chatLines = null, status = {} } = o;
  const TB = 34, AB = 46, SB = status.h ?? 24;
  let s = card(x, y, w, h, 12, C.bg2);
  // title bar
  s += `<path d="M${x} ${y + 12} a12 12 0 0 1 12 -12 H${x + w - 12} a12 12 0 0 1 12 12 V${y + TB} H${x} Z" fill="${C.chrome}"/>`;
  s += `<line x1="${x}" y1="${y + TB}" x2="${x + w}" y2="${y + TB}" stroke="${C.line}"/>`;
  ['#F87171', '#FBBF24', '#34D399'].forEach((c, i) => { s += `<circle cx="${x + 20 + i * 18}" cy="${y + TB / 2}" r="5.5" fill="${c}" fill-opacity="0.75"/>`; });
  s += T(x + w / 2, y + TB / 2 + 4.5, title, { size: 12.5, fill: C.faint, anchor: 'middle' });
  // activity bar
  const top = y + TB, bottom = y + h - SB;
  s += `<rect x="${x}" y="${top}" width="${AB}" height="${bottom - top}" fill="${C.chrome}"/><line x1="${x + AB}" y1="${top}" x2="${x + AB}" y2="${bottom}" stroke="${C.line}"/>`;
  ['files', 'search', 'git', 'ext'].forEach((n, i) => { s += glyph(n, x + AB / 2, top + 26 + i * 44, 20, C.faint); });
  const sbActive = !!sidebar;
  s += glyph('toggle', x + AB / 2, top + 26 + 4 * 44, 22, sbActive ? C.amber : C.sub);
  if (sbActive) s += `<rect x="${x}" y="${top + 26 + 4 * 44 - 16}" width="2.5" height="32" fill="${C.amber}"/>`;
  // sidebar
  let cx = x + AB;
  if (sidebar) {
    s += `<rect x="${cx}" y="${top}" width="${sidebarW}" height="${bottom - top}" fill="${C.card2}"/><line x1="${cx + sidebarW}" y1="${top}" x2="${cx + sidebarW}" y2="${bottom}" stroke="${C.line}"/>`;
    s += sidebar(cx, top, sidebarW, bottom - top);
    cx += sidebarW;
  }
  // chat panel
  const chatW = chat ? Math.round((x + w - cx) * 0.42) : 0;
  const edW = x + w - cx - chatW;
  // editor (clipped so long lines never run under the chat panel)
  const clipId = `ed${clipN++}`;
  s += `<clipPath id="${clipId}"><rect x="${cx}" y="${top}" width="${edW - 8}" height="${bottom - top}"/></clipPath>`;
  s += `<rect x="${cx}" y="${top}" width="${edW}" height="${bottom - top}" fill="${C.code}"/>`;
  s += `<g clip-path="url(#${clipId})">`;
  s += `<rect x="${cx}" y="${top}" width="${edW}" height="30" fill="${C.chrome}"/>`;
  s += `<rect x="${cx}" y="${top}" width="104" height="30" fill="${C.code}"/><rect x="${cx}" y="${top}" width="104" height="2" fill="${acct.color}"/>`;
  s += T(cx + 16, top + 20, 'sync.ts', { size: 12.5, fill: C.sub, mono: true });
  const fs_ = 12.5, lh = 21;
  code.forEach((segs, i) => {
    const ly = top + 54 + i * lh;
    if (ly > bottom - 10) return;
    s += T(cx + 26, ly, String(i + 1), { size: 11.5, fill: C.cm, mono: true, anchor: 'end' });
    if (segs.length) s += TS(cx + 40, ly, segs, { size: fs_ });
  });
  s += '</g>';
  // chat panel
  if (chat) {
    const px = cx + edW;
    s += `<rect x="${px}" y="${top}" width="${chatW}" height="${bottom - top}" fill="${C.card2}"/><line x1="${px}" y1="${top}" x2="${px}" y2="${bottom}" stroke="${C.line}"/>`;
    s += `<rect x="${px}" y="${top}" width="${chatW}" height="30" fill="${C.chrome}"/>`;
    s += glyph('chat', px + 18, top + 15, 14, C.sub);
    s += T(px + 32, top + 20, 'Claude Code', { size: 12.5, weight: 700, fill: C.ink });
    const lines = chatLines ?? ['Make syncOrders retry with backoff'];
    let cy = top + 46;
    const bw = chatW - 28;
    // user bubble
    s += `<rect x="${px + 14}" y="${cy}" width="${bw}" height="${18 + lines.length * 17}" rx="8" fill="${C.card}" stroke="${C.line2}"/>`;
    lines.forEach((l, i) => { s += T(px + 24, cy + 22 + i * 17, l, { size: 12, fill: C.ink }); });
    cy += 18 + lines.length * 17 + 18;
    // assistant lines
    [0.92, 0.78, 0.86, 0.55].forEach((f, i) => { s += `<rect x="${px + 16}" y="${cy + i * 16}" width="${(bw - 4) * f}" height="7" rx="3.5" fill="${C.sub}" fill-opacity="0.28"/>`; });
    cy += 4 * 16 + 12;
    s += `<rect x="${px + 14}" y="${cy}" width="${bw}" height="46" rx="7" fill="${C.code}" stroke="${C.line}"/>`;
    s += TS(px + 24, cy + 19, [['+', C.teal], [' retry(…, { attempts: 5 })', C.sub]], { size: 11 });
    s += TS(px + 24, cy + 36, [['-', C.red], [' api.get(\'/orders\')', C.sub]], { size: 11 });
    // input
    s += `<rect x="${px + 14}" y="${bottom - 50}" width="${bw}" height="36" rx="8" fill="${C.card}" stroke="${C.line2}"/>`;
    s += T(px + 26, bottom - 27, 'Ask Claude…', { size: 12, fill: C.faint });
  }
  const sb = statusBar(x, bottom, w, acct, status);
  s += sb.svg;
  // round the bottom corners by overdrawing the frame stroke
  s += `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="12" fill="none" stroke="${C.line2}"/>`;
  return { svg: s, statusItem: { x: sb.itemX, w: sb.itemW, y: bottom, h: SB } };
}

function headline(x, y, a, b, o = {}) {
  const { size = 46, anchor = 'start' } = o;
  return T(x, y, a, { size, weight: 800, fill: C.ink, anchor, ls: -0.8 }) + (b ? T(x, y + size * 1.15, b, { size, weight: 800, fill: 'url(#sig)', anchor, ls: -0.8 }) : '');
}
function brandTag(x, y) {
  return logo(x, y - 26, 34) + T(x + 46, y - 3, 'Claude Switchboard', { size: 19, weight: 700, fill: C.ink });
}

function render(name, w, h, inner, { flatten = true } = {}) {
  const svg = wrap(w, h, inner);
  fs.writeFileSync(path.join(OUT, `${name}.svg`), svg);
  let img = sharp(Buffer.from(svg), { density: 72 });
  if (flatten) img = img.flatten({ background: C.bg });
  const file = path.join(OUT, `${name}.png`);
  return img.png({ compressionLevel: 9 }).toFile(file).then(() => {
    fs.copyFileSync(file, path.join(DOCS_IMG, `${name}.png`));
    console.log('  ', `${name}.png`);
  });
}

// ===================== 1. Two windows =====================
function ss1() {
  const W = 1280, H = 800;
  let s = page(W, H);
  s += brandTag(60, 64);
  s += headline(W / 2, 128, 'Two accounts. Two windows. At the same time.', null, { size: 40, anchor: 'middle' });
  s += T(W / 2, 168, 'Each VS Code window runs Claude Code with its own account. Conversations stay shared.', { size: 20, fill: C.sub, anchor: 'middle' });
  const wy = 206, ww = 568, wh = 470;
  const left = vscodeWindow(56, wy, ww, wh, { acct: A.personal, title: 'side-project — VS Code', chatLines: ['Add dark mode to the', 'settings page'], status: { highlight: true } });
  const right = vscodeWindow(W - 56 - ww, wy, ww, wh, { acct: A.work, title: 'api — VS Code', chatLines: ['Make syncOrders retry', 'with backoff'], status: { highlight: true } });
  s += left.svg + right.svg;
  // callouts under the status bar items
  const p1 = pill(56, wy + wh + 30, 'Personal · alex@personal.dev', C.amber, { glyphName: 'home', size: 19, h: 44 });
  const p2 = pill(W - 56 - ww, wy + wh + 30, 'Work · alex@acme.dev · Acme', C.violet, { glyphName: 'briefcase', size: 19, h: 44 });
  s += p1.svg + p2.svg;
  [[left, 56], [right, W - 56 - ww]].forEach(([win, px]) => {
    const ax = win.statusItem.x + 30;
    s += `<path d="M${ax} ${win.statusItem.y + win.statusItem.h + 2} V${wy + wh + 28}" stroke="${C.sub}" stroke-opacity="0.5" stroke-dasharray="3 4"/>`;
  });
  s += T(W - 60, wy + wh + 58, '', {});
  return render('screenshot-1-two-windows', W, H, s);
}

// ===================== 2. Status bar =====================
function ss2() {
  const W = 1280, H = 800;
  let s = page(W, H);
  s += brandTag(60, 64);
  s += headline(60, 150, 'Always know which', 'account you are on.', { size: 44 });
  const bullets = [
    ['Account name, colour and icon in the status bar', 'check', C.teal],
    ['Hover for email, organisation, plan and quick links', 'check', C.teal],
    ['Not signed in? It lights up — one click to sign in', 'signin', C.amber],
  ];
  bullets.forEach(([b, g, c], i) => { const y = 284 + i * 46; s += glyph(g, 76, y - 7, 22, c, 2.4); s += T(102, y, b, { size: 20, fill: C.sub }); });

  // big zoomed status bar with tooltip (signed in)
  const bx = 640, bw = 590;
  // tooltip card
  const tx = bx + 10, ty = 120, tW = 430, tH = 280;
  s += card(tx, ty, tW, tH, 12, C.card);
  s += glyph('briefcase', tx + 34, ty + 42, 24, C.violet, 2.2);
  s += T(tx + 58, ty + 50, 'Work', { size: 26, weight: 800 });
  s += T(tx + 26, ty + 96, 'alex@acme.dev', { size: 20, weight: 700 });
  s += T(tx + 26, ty + 128, 'Acme · Team', { size: 19, fill: C.sub });
  s += T(tx + 26, ty + 166, 'Config:', { size: 16, fill: C.faint });
  s += `<rect x="${tx + 92}" y="${ty + 147}" width="${tW - 118}" height="28" rx="5" fill="${C.code}" stroke="${C.line}"/>`;
  s += T(tx + 102, ty + 167, '~/.claude-switchboard/profiles/work', { size: 13.5, mono: true, fill: C.sub });
  s += `<line x1="${tx + 20}" y1="${ty + 196}" x2="${tx + tW - 20}" y2="${ty + 196}" stroke="${C.line}"/>`;
  let lx = tx + 26;
  [['swap', 'Switch'], ['edit', 'Edit'], ['plus', 'Add'], ['pulse', 'Doctor']].forEach(([g, l]) => {
    s += glyph(g, lx + 9, ty + 236, 18, C.teal);
    s += T(lx + 24, ty + 242, l, { size: 18, weight: 600, fill: C.teal });
    lx += tw(l, 18) + 50;
  });
  // pointer from tooltip to status bar
  const sbY = 430;
  s += `<path d="M${tx + 60} ${ty + tH} L${tx + 74} ${ty + tH + 14} L${tx + 88} ${ty + tH}" fill="${C.card}" stroke="${C.line}"/>`;
  s += `<rect x="${tx + 61}" y="${ty + tH - 2}" width="26" height="4" fill="${C.card}"/>`;
  const sb1 = statusBar(bx, sbY, bw, A.work, { h: 46, size: 20, highlight: true });
  s += `<rect x="${bx}" y="${sbY}" width="${bw}" height="46" rx="8" fill="${C.card2}" stroke="${C.line2}"/>` + sb1.svg;
  s += T(bx, sbY + 76, 'Signed in', { size: 18, fill: C.faint });

  // not signed in state
  const sbY2 = 590;
  const sb2 = statusBar(bx, sbY2, bw, A.client, { h: 46, size: 20, warn: true, label: 'Client X · Sign in' });
  s += `<rect x="${bx}" y="${sbY2}" width="${bw}" height="46" rx="8" fill="${C.card2}" stroke="${C.line2}"/>` + sb2.svg;
  // cursor on it
  const cx = sb2.itemX + sb2.itemW - 30, cy = sbY2 + 30;
  s += `<path d="M${cx} ${cy} l0 26 l7 -6 l5 11 l5 -2 l-5 -11 l9 0 Z" fill="${C.ink}" stroke="${C.bg}" stroke-width="1.5"/>`;
  s += T(bx, sbY2 + 76, 'Not signed in yet — click to sign in with Claude Code', { size: 18, fill: C.amber });
  return render('screenshot-2-status-bar', W, H, s);
}

// ===================== 3. Sidebar =====================
// Five-point star centred at (cx, cy).
function star(cx, cy, r, fill, stroke) {
  const pts = [];
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 ? r * 0.45 : r;
    pts.push(`${(cx + rr * Math.cos(a)).toFixed(1)},${(cy + rr * Math.sin(a)).toFixed(1)}`);
  }
  return `<polygon points="${pts.join(' ')}" fill="${fill || 'none'}" stroke="${stroke || fill}" stroke-width="1.6" stroke-linejoin="round"/>`;
}
function dots(cx, cy, fill) {
  return [-6, 0, 6].map((d) => `<circle cx="${cx + d}" cy="${cy}" r="1.8" fill="${fill}"/>`).join('');
}
// The Accounts sidebar as cards (matches src/ui/accountsView.ts).
function accountsSidebar(x, y, w, h) {
  let s = T(x + 18, y + 26, 'CLAUDE SWITCHBOARD', { size: 12, weight: 700, fill: C.sub, ls: 0.8 });
  s += `<rect x="${x}" y="${y + 40}" width="${w}" height="30" fill="${C.card}"/>`;
  s += T(x + 14, y + 60, '⌄', { size: 14, fill: C.sub });
  s += T(x + 30, y + 61, 'ACCOUNTS', { size: 12.5, weight: 700, fill: C.ink, ls: 0.6 });
  s += T(x + 116, y + 61, 'Work', { size: 12.5, fill: C.faint });
  [['plus', 0], ['pulse', 1], ['swap', 2]].forEach(([g, i]) => { s += glyph(g, x + w - 22 - i * 26, y + 55, 15, C.sub); });

  const cx = x + 14, cw = w - 28;
  const cards = [
    { a: A.personal, lines: [A.personal.email, A.personal.plan], btn: 'Use here' },
    { a: A.work, lines: [A.work.email, 'Acme · Team'], active: true, star: true, rule: RULE_FOLDER },
    { a: A.client, warn: true, btn: 'Sign in' },
  ];
  let cy = y + 84;
  cards.forEach((c) => {
    const ch = (c.lines ? 114 : 96) + (c.star ? 30 : 0) + (c.rule ? 26 : 0);
    s += `<rect x="${cx}" y="${cy}" width="${cw}" height="${ch}" rx="10" fill="${C.card}" stroke="${c.active ? c.a.color : C.line2}" stroke-opacity="${c.active ? 0.8 : 1}"/>`;
    if (c.active) s += `<rect x="${cx}" y="${cy + 6}" width="3" height="${ch - 12}" rx="1.5" fill="${c.a.color}"/>`;
    // avatar
    s += `<rect x="${cx + 12}" y="${cy + 12}" width="34" height="34" rx="9" fill="${c.a.color}" fill-opacity="0.16" stroke="${c.a.color}" stroke-opacity="0.4"/>`;
    s += glyph(c.a.icon, cx + 29, cy + 29, 18, c.a.color, 1.9);
    s += T(cx + 58, cy + 27, c.a.name, { size: 16, weight: 700, fill: C.ink });
    s += c.star ? star(cx + cw - 22, cy + 22, 8, C.amber) : star(cx + cw - 22, cy + 22, 8, 'none', C.faint);
    let ly = cy + 46;
    if (c.warn) {
      s += T(cx + 58, ly, '⚠ Not signed in yet', { size: 13.5, fill: C.amber });
      ly += 4;
    } else {
      s += T(cx + 58, ly, c.lines[0], { size: 13.5, fill: C.ink });
      s += T(cx + 58, ly + 18, c.lines[1], { size: 12.5, fill: C.sub });
      ly += 22;
    }
    if (c.star) {
      const bw = 176;
      s += `<rect x="${cx + 58}" y="${ly + 10}" width="${bw}" height="22" rx="11" fill="none" stroke="${C.amber}" stroke-opacity="0.5"/>`;
      s += star(cx + 72, ly + 21, 5, C.amber);
      s += T(cx + 82, ly + 25.5, 'default for new windows', { size: 12, fill: C.amber });
      ly += 30;
    }
    if (c.rule) {
      s += glyph('folder', cx + 66, ly + 14, 13, C.sub);
      s += T(cx + 78, ly + 18.5, c.rule, { size: 12.5, fill: C.sub, mono: true });
      s += glyph('close', cx + cw - 22, ly + 14, 12, C.faint);
      ly += 26;
    }
    // footer
    const fy = cy + ch - 22;
    if (c.btn) {
      const bw = tw(c.btn, 13.5) + 38;
      s += `<rect x="${cx + 12}" y="${fy - 13}" width="${bw}" height="26" rx="5" fill="${c.warn ? C.amber : '#2F6FDB'}"/>`;
      s += glyph(c.warn ? 'signin' : 'swap', cx + 26, fy, 13, c.warn ? C.onAmber || '#1A1203' : '#FFFFFF');
      s += T(cx + 38, fy + 5, c.btn, { size: 13.5, weight: 600, fill: c.warn ? '#1A1203' : '#FFFFFF' });
    } else {
      s += glyph('check', cx + 22, fy, 14, c.a.color, 2.2);
      s += T(cx + 34, fy + 5, 'In use here', { size: 13.5, fill: c.a.color });
    }
    s += glyph('window', cx + cw - 78, fy, 14, C.sub);
    s += glyph('edit', cx + cw - 52, fy, 14, C.sub);
    s += dots(cx + cw - 24, fy, C.sub);
    cy += ch + 12;
  });
  s += `<rect x="${cx}" y="${cy}" width="${cw}" height="40" rx="8" fill="none" stroke="${C.line2}" stroke-dasharray="5 4"/>`;
  s += glyph('plus', cx + cw / 2 - 52, cy + 20, 15, C.teal);
  s += T(cx + cw / 2 - 38, cy + 25, 'Add account', { size: 15, fill: C.teal });
  return s;
}
function ss3() {
  const W = 1280, H = 800;
  let s = page(W, H);
  s += brandTag(60, 64);
  s += headline(60, 150, 'All your accounts,', 'one sidebar.', { size: 44 });
  const bullets = [
    'Roomy cards: icon, email, organisation and plan',
    'Star an account: default for new windows',
    'Folder rules: ~/code/acme/api always opens as Work',
    'Right-click a card for every action',
  ];
  bullets.forEach((b, i) => { const y = 286 + i * 46; s += glyph('check', 76, y - 7, 22, C.teal, 2.4); s += T(102, y, b, { size: 19, fill: C.sub }); });
  const win = vscodeWindow(560, 110, 680, 620, {
    acct: A.work, title: 'api — VS Code', chat: false,
    sidebar: (x, y, w, h) => accountsSidebar(x, y, w, h), sidebarW: 440,
  });
  s += win.svg;
  return render('screenshot-3-sidebar', W, H, s);
}

// ===================== quick pick helper =====================
function quickPick(x, y, w, title, rows, o = {}) {
  const { placeholder = '', active = 0 } = o;
  const RH = 46, SEP = 14;
  let h = 52 + 50;
  rows.forEach((r) => { h += r.sep ? SEP : r.detail ? RH + 18 : RH; });
  h += 10;
  let s = card(x, y, w, h, 10, C.card);
  s += T(x + w / 2, y + 30, title, { size: 16, weight: 700, fill: C.ink, anchor: 'middle' });
  s += `<rect x="${x + 14}" y="${y + 46}" width="${w - 28}" height="38" rx="6" fill="${C.code}" stroke="${C.amber}" stroke-opacity="0.8"/>`;
  s += T(x + 28, y + 71, placeholder, { size: 16, fill: C.faint });
  let ry = y + 96;
  rows.forEach((r, i) => {
    if (r.sep) {
      s += `<line x1="${x + 14}" y1="${ry + SEP / 2}" x2="${x + w - 14}" y2="${ry + SEP / 2}" stroke="${C.line}"/>`;
      ry += SEP;
      return;
    }
    const rh = r.detail ? RH + 18 : RH;
    if (i === active) s += `<rect x="${x + 8}" y="${ry}" width="${w - 16}" height="${rh}" rx="6" fill="${C.line}" fill-opacity="0.8"/>`;
    s += glyph(r.g, x + 34, ry + 24, 20, r.c ?? C.sub, 1.9);
    s += T(x + 58, ry + 30, r.label, { size: 18, weight: 600, fill: C.ink });
    if (r.desc) s += T(x + 58 + tw(r.label, 18) + 14, ry + 30, r.desc, { size: 15.5, fill: r.descColor ?? C.sub });
    if (r.detail) s += T(x + 58, ry + 52, r.detail, { size: 14, fill: C.faint });
    ry += rh;
  });
  return { svg: s, h };
}
function dimWindow(acct) {
  const win = vscodeWindow(40, 40, 1200, 720, { acct, title: 'api — VS Code' });
  return win.svg + `<rect x="40" y="40" width="1200" height="720" rx="12" fill="${C.deep}" fill-opacity="0.62"/>`;
}

// ===================== 4. Switcher =====================
function ss4() {
  const W = 1280, H = 800;
  let s = page(W, H) + dimWindow(A.personal);
  const qp = quickPick(290, 74, 700, 'Claude account for this window', [
    { g: 'home', c: C.amber, label: 'Personal', desc: '✓ this window · alex@personal.dev', detail: 'Max' },
    { g: 'briefcase', c: C.violet, label: 'Work', desc: 'alex@acme.dev', detail: 'Acme · Team' },
    { g: 'rocket', c: C.teal, label: 'Client X', desc: 'not signed in', descColor: C.amber },
    { sep: true },
    { g: 'plus', c: C.teal, label: 'Add account…' },
    { g: 'edit', label: 'Edit this account…' },
    { g: 'window', label: 'Open in new window as…' },
    { g: 'pulse', label: 'Run Doctor' },
  ], { placeholder: 'Now: Personal', active: 1 });
  s += qp.svg;
  const ky = 74 + qp.h + 64;
  const keys = ['⌘', '⌥', '⇧', 'C'];
  let kx = W / 2 - 260;
  keys.forEach((k) => {
    s += `<rect x="${kx}" y="${ky - 34}" width="48" height="48" rx="9" fill="${C.card}" stroke="${C.line2}"/><rect x="${kx}" y="${ky + 10}" width="48" height="4" rx="2" fill="${C.line2}"/>`;
    s += T(kx + 24, ky - 1, k, { size: 22, weight: 700, anchor: 'middle' });
    kx += 58;
  });
  s += T(kx + 14, ky - 2, 'switch in a second', { size: 26, weight: 700, fill: 'url(#sig)' });
  return render('screenshot-4-switcher', W, H, s);
}

// ===================== 5. Edit account =====================
function ss5() {
  const W = 1280, H = 800;
  let s = page(W, H) + dimWindow(A.work);
  const qp = quickPick(330, 56, 620, 'Edit account: Work', [
    { g: 'tag', label: 'Name', desc: 'Work' },
    { g: 'paint', c: C.violet, label: 'Colour', desc: 'Purple' },
    { g: 'briefcase', c: C.violet, label: 'Icon', desc: 'Work' },
    { sep: true },
    { g: 'signin', label: 'Sign-in', desc: 'alex@acme.dev · Team' },
    { g: 'window', label: 'New windows', desc: 'select to make this the default' },
    { g: 'folder', label: 'Folder rules', desc: '1 folder(s)' },
    { sep: true },
    { g: 'copy', label: 'Copy terminal command' },
    { g: 'folder', label: 'Reveal account folder', desc: '~/.claude-switchboard/profiles/work' },
    { g: 'trash', c: C.red, label: 'Delete account…' },
    { sep: true },
    { g: 'check', c: C.teal, label: 'Done' },
  ], { placeholder: 'Choose what to change', active: 1 });
  s += qp.svg;
  s += T(W / 2, 56 + qp.h + 46, 'Name, colour, icon, sign-in, rules — all in one place.', { size: 22, weight: 700, fill: C.ink, anchor: 'middle' });
  return render('screenshot-5-edit-account', W, H, s);
}

// ===================== 6. How it works =====================
function ss6() {
  const W = 1280, H = 800;
  let s = page(W, H);
  s += brandTag(60, 64);
  s += headline(W / 2, 128, 'Shared history. Separate logins.', null, { size: 40, anchor: 'middle' });
  s += T(W / 2, 168, "Nothing of Claude's touched — no settings written, no tokens read.", { size: 20, fill: C.sub, anchor: 'middle' });

  const colX = [70, 470, 870];
  // column titles
  [['VS Code windows', 0], ['Account folders', 1], ['Your ~/.claude', 2]].forEach(([t, i]) => { s += T(colX[i], 232, t.toUpperCase(), { size: 15, weight: 700, fill: C.faint, ls: 1.2 }); });

  const rows = [
    { a: A.personal, win: 'side-project', dir: '~/.claude  (Default)', login: 'your normal login' },
    { a: A.work, win: 'api', dir: '…/profiles/work', login: 'own Keychain login' },
    { a: A.client, win: 'client-site', dir: '…/profiles/client-x', login: 'own Keychain login' },
  ];
  rows.forEach((r, i) => {
    const y = 256 + i * 132;
    // window box
    s += card(colX[0], y, 320, 100, 12, C.card);
    s += `<rect x="${colX[0]}" y="${y + 74}" width="320" height="26" fill="${C.card2}"/>`;
    s += glyph(r.a.icon, colX[0] + 22, y + 87, 15, r.a.color);
    s += T(colX[0] + 36, y + 92, r.a.name, { size: 14, weight: 700, fill: r.a.color });
    s += glyph('window', colX[0] + 26, y + 34, 20, C.sub);
    s += T(colX[0] + 46, y + 40, r.win, { size: 19, weight: 700 });
    s += T(colX[0] + 20, y + 64, `CLAUDE_CONFIG_DIR = ${i === 0 ? '(unset)' : r.dir}`, { size: 12, mono: true, fill: C.faint });
    // arrow 1
    s += `<path d="M${colX[0] + 330} ${y + 50} H${colX[1] - 14}" stroke="${r.a.color}" stroke-width="2.5"/><path d="M${colX[1] - 22} ${y + 43} L${colX[1] - 12} ${y + 50} L${colX[1] - 22} ${y + 57}" fill="none" stroke="${r.a.color}" stroke-width="2.5" stroke-linecap="round"/>`;
    // account folder
    s += card(colX[1], y, 330, 100, 12, C.card);
    s += `<rect x="${colX[1]}" y="${y}" width="5" height="100" rx="2" fill="${r.a.color}"/>`;
    s += glyph('folder', colX[1] + 30, y + 34, 20, r.a.color);
    s += T(colX[1] + 50, y + 40, r.dir, { size: 16, mono: true, weight: 700 });
    s += glyph('key', colX[1] + 30, y + 70, 18, C.teal);
    s += T(colX[1] + 50, y + 76, r.login, { size: 16, fill: C.sub });
    // account folders link their shared items into ~/.claude; Default IS ~/.claude
    if (i > 0) s += `<path d="M${colX[1] + 340} ${y + 50} C${colX[2] - 50} ${y + 50} ${colX[2] - 60} ${438} ${colX[2] - 12} ${438}" fill="none" stroke="${r.a.color}" stroke-opacity="0.7" stroke-width="2" stroke-dasharray="6 5"/>`;
    else s += `<path d="M${colX[1] + 340} ${y + 50} H${colX[2] - 12}" stroke="${r.a.color}" stroke-width="2.5"/>` + T(colX[1] + 352, y + 40, 'is', { size: 14, fill: C.faint });
  });
  s += glyph('link', colX[2] - 40, 470, 20, C.sub) + T(colX[2] - 64, 500, 'links', { size: 14, fill: C.faint });
  // shared box
  const sy = 256, sh = 364;
  s += card(colX[2], sy, 340, sh, 14, C.card);
  s += `<rect x="${colX[2]}" y="${sy}" width="340" height="4" rx="2" fill="url(#sig)"/>`;
  s += T(colX[2] + 24, sy + 44, 'Shared by every account', { size: 19, weight: 800 });
  const items = [
    ['chat', 'projects/  — conversations'],
    ['files', 'settings.json · CLAUDE.md'],
    ['ext', 'skills · agents · commands'],
    ['toggle', 'plugins · hooks'],
    ['check', 'plans · todos · history'],
  ];
  items.forEach(([g, t], i) => {
    const y = sy + 96 + i * 52;
    s += glyph(g, colX[2] + 36, y - 6, 20, C.teal, 1.9);
    s += T(colX[2] + 60, y, t, { size: 17, fill: C.ink });
  });
  s += T(W / 2, 700, 'Switch a window → resume any conversation, whichever account started it.', { size: 21, weight: 700, fill: 'url(#sig)', anchor: 'middle' });
  return render('screenshot-6-how-it-works', W, H, s);
}

// ===================== promo pieces =====================
function miniSwitch(x, y, w) {
  // two stacked status bars showing the switch from Personal to Work
  let s = '';
  const sbA = statusBar(x, y, w, A.personal, { h: 44, size: 19, highlight: true, right: 'alex@personal.dev' });
  s += `<rect x="${x}" y="${y}" width="${w}" height="44" rx="8" fill="${C.card2}" stroke="${C.line2}"/>` + sbA.svg;
  s += glyph('swap', x + w / 2, y + 74, 26, C.sub, 2.2);
  const sbB = statusBar(x, y + 104, w, A.work, { h: 44, size: 19, highlight: true, right: 'alex@acme.dev' });
  s += `<rect x="${x}" y="${y + 104}" width="${w}" height="44" rx="8" fill="${C.card2}" stroke="${C.line2}"/>` + sbB.svg;
  return s;
}
function promo(name, W, H) {
  let s = page(W, H);
  const scale = H / 560;
  const lx = Math.round(80 * scale);
  s += logo(lx, Math.round(70 * scale), Math.round(96 * scale));
  s += T(lx + Math.round(116 * scale), Math.round(132 * scale), 'Claude Switchboard', { size: Math.round(40 * scale), weight: 800, ls: -0.6 });
  s += T(lx, Math.round(250 * scale), 'Every window,', { size: Math.round(54 * scale), weight: 800, ls: -1 });
  s += T(lx, Math.round(314 * scale), 'its own Claude.', { size: Math.round(54 * scale), weight: 800, fill: 'url(#sig)', ls: -1 });
  s += T(lx, Math.round(366 * scale), 'Run your Claude Code accounts side by side —', { size: Math.round(21 * scale), fill: C.sub });
  s += T(lx, Math.round(396 * scale), 'one shared history.', { size: Math.round(21 * scale), fill: C.sub });
  s += T(lx, Math.round(458 * scale), 'Free & open source · VS Code · Cursor · VSCodium', { size: Math.round(18 * scale), weight: 700, fill: C.teal });
  s += T(lx, Math.round(504 * scale), 'Unofficial · not affiliated with Anthropic', { size: Math.round(14 * scale), fill: C.faint });
  // right: mini switch mock in a card
  const cw = Math.round(440 * scale), cx = W - cw - Math.round(70 * scale), cy = Math.round(196 * scale), ch = Math.round(290 * scale);
  s += card(cx, cy, cw, ch, 16, C.card);
  s += T(cx + 28, cy + 44 * scale, 'Status bar', { size: Math.round(15 * scale), weight: 700, fill: C.faint, ls: 1 });
  s += miniSwitch(cx + 28, cy + 70 * scale, cw - 56);
  s += T(cx + 28, cy + ch - 30 * scale, '⌘⌥⇧C to switch · history stays shared', { size: Math.round(16 * scale), fill: C.sub });
  return render(name, W, H, s);
}

// ===================== icons =====================
async function icons() {
  const src = path.join(MEDIA, 'logo.svg');
  await sharp(src, { density: 300 }).resize(128, 128).png({ compressionLevel: 9 }).toFile(path.join(MEDIA, 'icon.png'));
  await sharp(src, { density: 300 }).resize(256, 256).png({ compressionLevel: 9 }).toFile(path.join(DOCS_IMG, 'icon-256.png'));
  fs.copyFileSync(src, path.join(DOCS_IMG, 'logo.svg'));
  console.log('   media/icon.png, docs/img/icon-256.png, docs/img/logo.svg');
}

(async () => {
  console.log('Rendering brand assets to', OUT);
  await icons();
  await ss1(); await ss2(); await ss3(); await ss4(); await ss5(); await ss6();
  await promo('promo-marquee-1400x560', 1400, 560);
  await promo('og-1280x640', 1280, 640);
  console.log('done (PNGs also copied to docs/img/)');
})().catch((e) => { console.error(e); process.exit(1); });
