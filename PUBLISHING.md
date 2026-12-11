# Publishing Guide

This guide covers everything needed to build, version and publish **Claude Switchboard**:

- the **Visual Studio Marketplace** (VS Code);
- **Open VSX** (Cursor, VSCodium, Windsurf, Gitpod);
- **GitHub Releases**;
- the **GitHub Pages** website.

Copy and paste the values below into each place.

Repo: <https://github.com/hanif-mianjee/claude-switchboard>
Website: <https://hanif-mianjee.github.io/claude-switchboard/>
Marketplace (after the first publish): <https://marketplace.visualstudio.com/items?itemName=hanifmianjee.claude-switchboard>
Open VSX (after the first publish): <https://open-vsx.org/extension/hanifmianjee/claude-switchboard>

---

## Table of contents

1. [Pre-publishing checklist](#pre-publishing-checklist)
2. [One-time setup](#one-time-setup)
3. [Versioning with bump2version](#versioning-with-bump2version)
4. [Build and package](#build-and-package)
5. [Publish to the VS Code Marketplace](#publish-to-the-vs-code-marketplace)
6. [Publish to Open VSX](#publish-to-open-vsx)
7. [GitHub Release](#github-release)
8. [Website (GitHub Pages)](#website-github-pages)
9. [Store listing copy](#store-listing-copy)
10. [Required assets](#required-assets)
11. [Naming and trademark](#naming-and-trademark)
12. [Release notes](#release-notes)
13. [Announcement copy](#announcement-copy)
14. [SEO / discoverability](#seo--discoverability)

---

## Pre-publishing checklist

- [ ] `npm test` passes (22 tests).
- [ ] Manual end-to-end checklist in `docs/DEVELOPMENT.md` done on macOS, plus Windows/Linux if possible.
- [ ] Version bumped with `npm run bump -- <part>` ([below](#versioning-with-bump2version)), with a `CHANGELOG.md` section and, for minor/major releases, a `WHATS_NEW` entry in `src/whatsNew.ts`.
- [ ] Images regenerated if any UI or copy changed: `npm run assets`.
- [ ] `npm run package` produces `claude-switchboard-0.3.1.vsix`, and `npx vsce ls` lists only `out/src`, `media`, `resources`, docs and the license.
- [ ] The VSIX was installed locally and its welcome page opened (fresh profile: `code --profile Test --install-extension …`).
- [ ] The website is live on GitHub Pages and `privacy.html` and `multiple-claude-code-accounts.html` load.
- [ ] The site is submitted to Google Search Console and Bing Webmaster Tools with `sitemap.xml` (see [SEO](#seo--discoverability)).
- [ ] A publisher and access token exist for both stores ([below](#one-time-setup)).

---

## One-time setup

### Tools

```sh
npm install                       # dev tools: TypeScript, @vscode/vsce
pip install bump2version          # or: brew install bump2version
npm install -g ovsx               # optional; scripts use npx otherwise
```

### Visual Studio Marketplace publisher

1. Sign in at <https://marketplace.visualstudio.com/manage> with a Microsoft account.
2. **Create publisher**, with ID `hanifmianjee` (must match `"publisher"` in `package.json`) and display name **Hanif Mianjee**.
3. Create a **Personal Access Token** in Azure DevOps (<https://dev.azure.com> → User settings → Personal access tokens):
   - **Organization:** *All accessible organizations*
   - **Scopes:** *Custom defined → Marketplace → **Manage***
   - **Expiry:** up to 1 year (put a reminder in your calendar)
4. Run `npx vsce login hanifmianjee` and paste the token. It is stored in your OS keychain, not in the repo.

### Open VSX publisher

1. Sign in at <https://open-vsx.org> with GitHub, and sign the **Eclipse Publisher Agreement** (profile → *Publisher Agreement*).
2. Create an access token (profile → *Access Tokens*).
3. Create the namespace once: `npx ovsx create-namespace hanifmianjee -p <token>`.
4. Keep the token in your password manager; pass it with `-p` or the `OVSX_PAT` environment variable. Never commit it.

---

## Versioning with bump2version

The version lives in `.bumpversion.cfg`, which lists every file that shows it:

| Where | What gets updated |
| --- | --- |
| `package.json` | `"version"`. The extension reads it at runtime for the welcome page and "what's new". |
| `package-lock.json` | Re-synced by the bump script with `npm install --package-lock-only` |
| `docs/index.html` | The visible `v0.0.0` badge and the JSON-LD `softwareVersion` |
| `README.md`, `docs/USER_GUIDE.md`, `PUBLISHING.md` | The `claude-switchboard-<version>.vsix` file name in install commands |
| `store-assets/build-assets.js` | The images show no version number, so it needs no entry |

Bump with **one command**. It refuses to run with uncommitted changes, and it creates the release commit and the `vX.Y.Z` tag:

```sh
npm run bump -- patch    # bug fixes           1.4.2 → 1.4.3
npm run bump -- minor    # new features        1.4.2 → 1.5.0
npm run bump -- major    # breaking changes    1.4.2 → 2.0.0
```

Before bumping:

1. Add a `## X.Y.Z — YYYY-MM-DD` section to `CHANGELOG.md`. The script warns if it's missing.
2. For **minor/major** releases, add a `'X.Y'` entry to `WHATS_NEW` in `src/whatsNew.ts`. A unit test fails if the current minor has no entry. Existing users see this page once after updating.
3. Commit those, then bump.

To preview without changing anything: `bump2version --dry-run --verbose patch`.

Plain `bump2version <part>` also works. It changes the files but doesn't commit (`commit = False`), and the lockfile is synced the next time you run `npm install`.

**Adding a new place that shows the version:** add a `[bumpversion:file:<path>]` section with a `search`/`replace` pattern specific enough to match only the version. For a second pattern in the same file, use `[bumpversion:file(label):<path>]`. bump2version 1.0.1 can't handle multi-line patterns.

---

## Build and package

```sh
npm ci                  # clean install of dev tools
npm test                # compile + 22 unit tests
npm run assets          # (only if images changed) regenerate store-assets/ → media/ and docs/img/
npm run package         # → claude-switchboard-0.3.1.vsix
npx vsce ls --no-dependencies   # check exactly what ships
```

The VSIX contains compiled JS, `media/` (icon and logo), `resources/` (activity bar icon), README, CHANGELOG, SECURITY and LICENSE. Sources, tests, docs and store assets are excluded by `.vscodeignore`. There are no runtime dependencies, which is why `--no-dependencies` is used.

Install the package locally:

```sh
code --install-extension claude-switchboard-0.3.1.vsix
cursor --install-extension claude-switchboard-0.3.1.vsix     # Cursor
codium --install-extension claude-switchboard-0.3.1.vsix     # VSCodium
```

The `.vsix` file is git-ignored. Attach it to the GitHub Release instead.

---

## Publish to the VS Code Marketplace

```sh
npm run publish:vsce
```

This runs `vsce publish`, which builds and uploads in one step. Alternatively, upload the `.vsix` at <https://marketplace.visualstudio.com/manage> → publisher → **New extension → Visual Studio Code**.

- The **listing page is the README.md**. Relative image links are rewritten to the GitHub repo through the `repository` field, so push to `main` before publishing.
- The icon is `media/icon.png` (128×128, PNG; SVG is not allowed). The banner colour is `galleryBanner` (`#0A0E1A`, dark).
- Categories, keywords and Q&A come from `package.json`. The Marketplace allows at most 30 keywords.
- Verification takes a few minutes. Updates reach users automatically within about a day.

**Optional:** verify the publisher's domain in the Marketplace management page, using GitHub Pages (`hanif-mianjee.github.io`), to get the blue check.

---

## Publish to Open VSX

Cursor, VSCodium, Windsurf, Gitpod and Theia install from Open VSX, not from Microsoft's Marketplace.

```sh
npm run package
OVSX_PAT=<token> npm run publish:ovsx
```

Open VSX shows the same README, icon and changelog. A new extension may need a namespace-ownership claim: open an issue at <https://github.com/EclipseFdn/open-vsx.org> to get the verified badge for the `hanifmianjee` namespace.

---

## GitHub Release

```sh
V=$(node -p "require('./package.json').version")
git push origin main --follow-tags
gh release create "v$V" "claude-switchboard-$V.vsix" \
  --title "Claude Switchboard v$V" \
  --notes-file <(sed -n "/^## $V/,/^## /p" CHANGELOG.md | sed '$d')
```

Paste the matching [release notes](#release-notes) if you prefer hand-written ones. Attach the `.vsix` so people can install it without a store.

---

## Website (GitHub Pages)

- The site lives in `docs/`: `index.html` (marketing), `privacy.html`, and `img/` (generated by `npm run assets`).
- **Enable once:** repo **Settings → Pages → Build and deployment → Deploy from a branch → `main` / `/docs`**.
- URL: <https://hanif-mianjee.github.io/claude-switchboard/>. Markdown files in `docs/` are also rendered by Jekyll, but the site links to them on GitHub instead.
- The version badge and JSON-LD are updated by bump2version. Push `main` to publish.
- Set the repo's **social preview** (Settings → General) to `docs/img/og-1280x640.png`.
- Repo **About**: description = the short description below; website = the Pages URL; topics = the GitHub topics below.

---

## Store listing copy

### Display name (Marketplace `displayName`; ~50 characters shown)

```text
Claude Switchboard: Multiple Claude Code Accounts
```

### Short description (`description`; the first ~120 characters show in search results)

It leads with the search phrase and the benefit; "Unofficial" goes last so it doesn't use the visible part.

```text
Use multiple Claude Code accounts in VS Code at the same time. Switch between work and personal accounts without logging out: one account per window, one shared chat history. Unofficial, open source.
```

### GitHub repo description

```text
Use multiple Claude Code accounts in VS Code at the same time: one account per window, one shared chat history. No token handling, clean uninstall. MIT.
```

### GitHub topics

```text
vscode-extension claude claude-code anthropic multi-account account-switcher multiple-accounts developer-tools ai cursor open-vsx typescript
```

### Categories

`Other`, `AI`, `Chat`

### Keywords (`package.json → keywords`, 26 of 30 allowed)

`claude`, `claude code`, `claude-code`, `anthropic`, `claude code multiple accounts`, `multiple accounts`, `multi-account`, `account switcher`, `switch account`, `claude account`, `claude profiles`, `profiles`, `profile switcher`, `work and personal`, `claude max`, `claude pro`, `claude team`, `claude enterprise`, `CLAUDE_CONFIG_DIR`, `login`, `logout`, `account manager`, `ai`, `ai assistant`, `agent`, `chat`

These mirror how people describe the problem in GitHub issues and blog posts. The Marketplace and VS Code's Extensions view match them in search.

### Long description

The Marketplace and Open VSX listing is `README.md`. Keep its first screen benefit-first:

1. One-line promise.
2. Hero image (`docs/img/screenshot-1-two-windows.png`).
3. Three bullets: per-window, shared history, nothing touched.

### Q&A / support

Q&A link: GitHub issues, <https://github.com/hanif-mianjee/claude-switchboard/issues> (set in `package.json → qna`).

### Privacy statement (for listings and forms that ask)

```text
Claude Switchboard collects no data and makes no network requests. It has no telemetry and no runtime dependencies. It never reads, copies or transmits Claude Code credentials: Claude Code itself creates and stores each account's login. The extension only writes files under ~/.claude-switchboard and creates links to ~/.claude on your computer. Privacy policy: https://hanif-mianjee.github.io/claude-switchboard/privacy.html
```

---

## Required assets

Generate everything with `npm run assets`. Edit text and layout in `store-assets/build-assets.js`, never in the generated SVG or PNG files.

| Asset | File | Used by |
| --- | --- | --- |
| Extension icon 128×128 PNG | `media/icon.png` | Marketplace, Open VSX, VS Code Extensions view |
| Logo SVG (master) | `media/logo.svg` | Welcome page, website favicon, source of every icon |
| Activity bar icon (monochrome SVG) | `resources/switchboard.svg` | VS Code activity bar |
| Icon 256×256 | `docs/img/icon-256.png` | Website, social |
| Screenshots 1280×800 | `docs/img/screenshot-1-two-windows.png` … `screenshot-6-how-it-works.png` | README (store listing), website |
| Marquee 1400×560 | `docs/img/promo-marquee-1400x560.png` | Website, announcements |
| Social / OpenGraph 1280×640 | `docs/img/og-1280x640.png` | GitHub social preview, website `og:image`, posts |

All screenshots use made-up data (`alex@personal.dev`, `alex@acme.dev`, "Acme"). Keep it that way.

---

## Naming and trademark

"Claude" and "Claude Code" are trademarks of Anthropic. This extension is **unofficial** and must say so:

- The `description` starts with "Unofficial."
- The README, website footer, welcome page and promo images carry "Unofficial: not affiliated with or endorsed by Anthropic."
- Never use Anthropic's logo, the Claude starburst or Anthropic's brand colours. Our brand is the amber/violet switch.

**Risk to decide before the first public publish:** store reviewers and trademark owners generally accept a product named *for* another product (`Switchboard for Claude Code`) more readily than one *starting with* the trademark (`Claude Switchboard`). If the Marketplace, Open VSX or Anthropic objects, rename the display name to **"Switchboard for Claude Code"**. The extension ID `hanifmianjee.claude-switchboard` can stay, since IDs can't change after publishing anyway.

---

## Release notes

### 0.3.1 (first public 0.3 release; 0.3.0 was never published)

```text
• New: short email next to the account name in the status bar (setting: short / full / hidden)
• New: make any account the default for new windows (☆ on its row, or right-click)
• New: Git-style marks in the sidebar (✓ this window, ★ default for new windows, ! needs sign-in), plus an activity-bar count of accounts waiting for a sign-in
• Sidebar: a flat list with this window's account first; hover for Use here, Open in new window, ☆ Default and Edit
• More sidebar actions: hover buttons, a full right-click menu, more in the view's ⋯ menu
```

### 0.2.0

```text
• Fix: clicking the status bar when the window's account isn't signed in now starts sign-in. The item is highlighted until you do.
• New: Edit Account. Name, colour, icon, folder rules, new-window default, terminal command and delete, all in one place (click any account in the sidebar).
• New: account icons, shown in the status bar, sidebar, switcher and terminal tabs.
• New: welcome page on install and a "what's new" page after updates.
• New: user guide, how it works and troubleshooting docs; marketing site.
```

### 0.1.0

```text
• One Claude Code account per VS Code window, with one shared conversation history
• Status bar indicator, Accounts sidebar, command palette and ⌘⌥⇧C / Ctrl+Alt+Shift+C
• Open in New Window as…, folder rules, terminals that follow the window
• Doctor with one-click repairs; uninstalling removes everything Switchboard created
```

---

## Announcement copy

See **[docs/MARKETING.md](docs/MARKETING.md)**. It has positioning, where to market (with each community's rules), a launch plan, and ready-to-paste posts for LinkedIn, X, Bluesky/Threads/Mastodon, Reddit, Show HN, Product Hunt, dev.to, GitHub issues and newsletters.

---

## SEO / discoverability

Keyword research (December 2026): people search for **"Claude Code multiple accounts"**, **"switch Claude Code account without logging out"**, **"work and personal Claude Code account"**, **"two Claude Code accounts at the same time"** and **"CLAUDE_CONFIG_DIR"**. They repeatedly complain that **the VS Code extension ignores `CLAUDE_CONFIG_DIR`**. Today's top results are dev.to how-to posts and CLI-only switchers, so a VS Code-native answer has a clear gap to fill.

**Where each search surface is covered:**

| Surface | What ranks it | Ours |
| --- | --- | --- |
| Marketplace and the VS Code Extensions view | `displayName`, `description`, `keywords`, then installs and ratings | The name contains "Multiple Claude Code Accounts". The description opens with "Use multiple Claude Code accounts in VS Code…". 26 keywords. |
| Open VSX | Same fields | Same |
| Google: website | Title, meta description, h1, content, structured data, sitemap | Title "Multiple Claude Code Accounts in VS Code · Claude Switchboard". The h1 opens with the same phrase. SoftwareApplication and FAQPage structured data (12 Q&As). `sitemap.xml` and `robots.txt`. |
| Google: how-to searches | A guide page that answers the question | `docs/multiple-claude-code-accounts.html` compares CLI aliases, separate users and Switchboard, with TechArticle and FAQPage structured data. Cross-post it to dev.to with this page as the canonical URL. |
| GitHub search and Google: repo | Repo name, description, topics, README | Description and topics above. The README opens with the problem statement and a question-style FAQ. |
| AI assistants | Clear, crawlable summaries | `docs/llms.txt` |

**After the site goes live:**

1. Add the site to [Google Search Console](https://search.google.com/search-console) and submit `https://hanif-mianjee.github.io/claude-switchboard/sitemap.xml`.
2. Do the same in Bing Webmaster Tools. ChatGPT search and Copilot use Bing's index.
3. Check the FAQ structured data with Google's Rich Results Test.
4. Get backlinks: the Marketplace listing, Open VSX, the GitHub repo, awesome lists and dev.to (see MARKETING.md).

**Rules:**

- Keep the search phrases in the first sentence of the README and of every post.
- Ship all six screenshots; listings with media convert better.
- Ask early users for a Marketplace rating; ratings strongly affect ranking.
- "Claude Code" as compatibility wording is fine. See [Naming and trademark](#naming-and-trademark) for the display name.
- Never promise to bypass usage limits.
