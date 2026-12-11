# Marketing Claude Switchboard

This guide covers where to promote the extension, in what order, and ready-to-paste posts for each platform. Store listing text and publishing steps are in [PUBLISHING.md](../PUBLISHING.md).

**Links to use everywhere**

| What | URL |
| --- | --- |
| Website | <https://hanif-mianjee.github.io/claude-switchboard/> |
| Guide (best link for "how do I…" questions) | <https://hanif-mianjee.github.io/claude-switchboard/multiple-claude-code-accounts.html> |
| VS Code Marketplace | <https://marketplace.visualstudio.com/items?itemName=hanifmianjee.claude-switchboard> |
| Open VSX (Cursor, VSCodium, Windsurf) | <https://open-vsx.org/extension/hanifmianjee/claude-switchboard> |
| GitHub | <https://github.com/hanif-mianjee/claude-switchboard> |

**Images** (in `docs/img/`, regenerate with `npm run assets`):

- `og-1280x640.png` for link previews, LinkedIn and X;
- `promo-marquee-1400x560.png` for Product Hunt;
- `screenshot-1-two-windows.png` as the hero image;
- `screenshot-2…6` for carousels and galleries;
- `icon-256.png` as the logo.

---

## 1. Positioning

**One-liner:** Use multiple Claude Code accounts in VS Code at the same time: one account per window, one shared chat history.

**The problem, in users' own words** (taken from GitHub issues and dev.to posts):

- "Switching between personal and work Claude Code accounts is abysmal."
- "Claude Code requires /logout + /login every time I switch."
- "CLAUDE_CONFIG_DIR works in the terminal but the VS Code extension ignores it."
- "When I use a separate config dir, my old conversations disappear."

**Who it's for:**

- Developers with a personal Pro or Max plan *and* a Team or Enterprise seat at work.
- Freelancers and agencies with a seat per client.
- Teams that keep one account for an open-source project and another for paid work.

**Key messages, in this order:**

1. **Two accounts, two windows, at the same time.** No more `/logout` and `/login`.
2. **One shared history.** Every account sees every conversation.
3. **Safe by design.** It never reads tokens and never edits Claude's settings, and uninstalling reverts everything. It's open source with no network access.

**Proof points:**

- MIT licence, about 2,000 lines, no runtime dependencies.
- 23 unit tests, including one that checks uninstall restores `~/.claude` byte for byte.
- Works in VS Code, Cursor, VSCodium and Windsurf.

**Never say:**

- **"official", "by Anthropic", or Anthropic's logo or colours.** Always add "Unofficial, not affiliated with Anthropic."
- **"bypass", "get around" or "stack" usage limits or rate limits.** That invites a terms-of-service problem for users and for the listing. The use case is *separate accounts for separate contexts*, used within each plan's terms.
- **"shares your login" or "uses one subscription for two people".**
- **Competitors' names in a negative way.** Compare against approaches (CLI aliases, credential swapping, WSL), not products.

---

## 2. Where to market it

The table goes roughly from highest to lowest return.

| Channel | Why | How | Rules to respect |
| --- | --- | --- | --- |
| **VS Code Marketplace + Open VSX** | Where people search in the editor | The listing is the README. Ask early users for a rating. | – |
| **GitHub** | Developers check the repo before installing | Set the repo description, topics and social preview (PUBLISHING.md). Pin the repo on your profile. Tag releases. | – |
| **Claude Code GitHub issues** asking for multi-account support | The exact audience, with intent | Leave **one** helpful comment on each relevant open issue, explaining the workaround and mentioning the extension. Template in §4.9. | Be helpful first and disclose that you built it. Never repeat-post or bump. |
| **Awesome lists**: `awesome-claude-code` and `awesome-vscode` on GitHub | Long-lived backlinks and discovery | Open a PR adding one line in the list's format | Follow each list's CONTRIBUTING rules |
| **Reddit**: r/ClaudeAI, r/ClaudeCode, r/vscode, r/SideProject, r/opensource, r/coolgithubprojects | Large, active audiences | §4.4 and §4.5. Post on different days, not all at once. | Read each sub's self-promotion rules; some only allow it in weekly threads. Use the right flair, disclose that you're the author, reply to comments. |
| **Hacker News** (Show HN) | High-quality developer traffic | §4.6, Tuesday to Thursday, 8–10am US Eastern | Show HN rules: something people can try, title without hype, stay to answer comments |
| **LinkedIn** | Your network; Team/Enterprise buyers | §4.1. Native post with an image or carousel; put the link in the first comment if reach drops. | – |
| **X, Bluesky, Threads, Mastodon** (fosstodon.org) | The AI and developer-tools crowd | §4.2 and §4.3, with a demo GIF | Tag sparingly |
| **dev.to, Hashnode, Medium** | Today's top Google results for this problem are dev.to guides | Cross-post the guide (§4.8) with the canonical URL set to the website | Set `canonical_url` to the site so search credit isn't split |
| **Product Hunt** | One-day spike plus a lasting backlink | §4.7, launching 12:01am Pacific | Don't ask for upvotes; ask for feedback |
| **Discord and Slack communities** (Claude and AI-coding servers, VS Code communities) | Conversations where the problem comes up | Share only in #showcase or #projects channels, or when someone asks | Respect channel rules |
| **Newsletters**: Console.dev (developer tools), TLDR, Changelog News | Curated reach | Short blurb in §4.10, sent through each site's submission form | Check each site's current submission page |
| **Stack Overflow** and other Q&A | Evergreen search traffic | Answer existing questions about multiple Claude Code accounts. Give the `CLAUDE_CONFIG_DIR` answer first, then mention the extension for VS Code. | Disclose your affiliation; answer the question, don't just link |
| **YouTube Shorts, TikTok, LinkedIn video** | Visual demo | 30-second script in §4.11 | – |

---

## 3. Launch plan

| When | What |
| --- | --- |
| **Before launch** | Publish to the Marketplace and Open VSX. Enable GitHub Pages and add the site to Google Search Console (submit `sitemap.xml`). Set the repo description, topics and social preview. Record a 20–30 second demo GIF. |
| **Day 1** (Tue/Wed/Thu) | LinkedIn post (§4.1), X thread (§4.2), Bluesky, Threads and Mastodon (§4.3). |
| **Day 1, 8–10am ET** | Show HN (§4.6). Stay for 2–3 hours to answer. |
| **Day 2** | r/ClaudeAI (§4.4), or its weekly showcase thread if the rules require it. |
| **Day 3** | r/vscode (§4.5). dev.to article (§4.8) with canonical URL. |
| **Day 4–5** | Comments on the relevant Claude Code GitHub issues (§4.9). Awesome-list PRs. |
| **Week 2** | Product Hunt (§4.7). r/SideProject and r/opensource. Newsletter submissions (§4.10). |
| **Every release** | A short "what's new" post on LinkedIn and X from the CHANGELOG, with the updated screenshot. |
| **Ongoing** | Answer every issue and review. Reply to "how do I switch Claude accounts" questions wherever they appear. |

**How to measure:**

- Marketplace and Open VSX install counts.
- GitHub stars and traffic (Insights → Traffic shows referrers).
- Google Search Console impressions for "claude code multiple accounts".
- Product Hunt and HN ranking on launch day.

---

## 4. Ready-to-post copy

Replace nothing: the links are final. Attach `og-1280x640.png`, or the demo GIF where noted.

### 4.1 LinkedIn: launch post

```text
I use Claude Code with two accounts: a personal one and a work one.

Switching meant /logout, /login, a browser round-trip… several times a day. And I couldn't keep a work window and a personal window open at the same time.

So I built Claude Switchboard, a free, open-source VS Code extension:

✅ One Claude Code account per VS Code window, so two accounts run side by side
✅ Switch from the status bar in a second; nobody logs out
✅ One shared conversation history, so any chat can be resumed from any account
✅ Your work account in your work folders, automatically (folder rules)

The part I cared about most is trust. It never reads, copies or swaps your tokens: Claude Code keeps a separate login per account by itself. It never edits Claude's settings, it makes no network calls, and uninstalling puts everything back exactly as it was. About 2,000 lines of MIT-licensed TypeScript you can read.

Works in VS Code, Cursor, VSCodium and Windsurf.

👉 https://hanif-mianjee.github.io/claude-switchboard/

(Unofficial, not affiliated with Anthropic.)

#ClaudeCode #VSCode #DeveloperTools #OpenSource #AI
```

### 4.1b LinkedIn: story variant (for a second post a week later)

```text
The most annoying 30 seconds of my day used to be switching Claude accounts.

Work repo → personal side project → /logout → /login → browser → back to VS Code → "wait, where's my conversation?"

The fix turned out to be small. Every VS Code window runs its own extension host, and Claude Code already keeps a separate login per config folder. So an extension only has to give each window its own folder before Claude Code starts, and link the history back so nothing gets lost.

That's Claude Switchboard. Two accounts, two windows, one shared history, no token handling.

Free and open source: https://github.com/hanif-mianjee/claude-switchboard

What's your setup for juggling work and personal AI tools?

#ClaudeCode #VSCode #DevTools
```

### 4.1c LinkedIn: release update template

```text
Claude Switchboard {version} is out 🎛️

{2–3 bullets from CHANGELOG.md}

Use multiple Claude Code accounts in VS Code, one per window, with one shared history.
→ https://hanif-mianjee.github.io/claude-switchboard/

#ClaudeCode #VSCode
```

### 4.2 X: thread (attach the demo GIF to post 1)

```text
1/ Using Claude Code with a work account AND a personal one?

I got tired of /logout → /login → browser → repeat, so I built a free VS Code extension: one Claude Code account per window, both at the same time.

Claude Switchboard 🎛️ https://hanif-mianjee.github.io/claude-switchboard/

2/ Why the usual fix doesn't work in VS Code:
CLAUDE_CONFIG_DIR aliases work in the terminal, but the Claude Code panel starts from the VS Code window, not your shell, so it ignores them. Separate folders also split your chat history.

3/ How Switchboard does it:
• sets CLAUDE_CONFIG_DIR per window, before Claude Code starts
• Claude Code keeps a separate login per folder (no token handling at all)
• conversations, settings, skills and plugins are linked back to ~/.claude, so the history is shared

4/ Small things I like:
• status bar shows the window's account and email
• ⌘⌥⇧C to switch
• folder rules: ~/code/client-x always opens as Client X
• terminals follow the window

5/ MIT, no network, no telemetry, about 2k lines. Uninstall reverts everything.
VS Code + Cursor/VSCodium (Open VSX).
⭐ https://github.com/hanif-mianjee/claude-switchboard
(Unofficial, not affiliated with Anthropic)
```

### 4.3 Bluesky, Threads, Mastodon (≤ 300 characters)

```text
Built a free VS Code extension for anyone juggling Claude Code accounts: one account per window, both running at once, one shared chat history. No token handling, clean uninstall, MIT.
https://hanif-mianjee.github.io/claude-switchboard/
#ClaudeCode #VSCode #OpenSource
```

### 4.4 Reddit: r/ClaudeAI (or r/ClaudeCode)

**Title:** `I made a free VS Code extension to use multiple Claude Code accounts at the same time (one per window, shared history)`

```text
I have a personal and a work Claude account and was switching with /logout + /login several times a day. The CLAUDE_CONFIG_DIR alias trick works in the terminal, but the Claude Code panel in VS Code ignores it, and separate config folders split your conversation history.

So I built Claude Switchboard (open source, MIT):

- Each VS Code window gets its own Claude Code account, so two can run side by side
- Switch from the status bar; no logging out
- All accounts share one conversation history (conversation and settings folders are linked back to ~/.claude)
- Folder rules, a default account for new windows, and terminals that follow the window

How it works: it sets CLAUDE_CONFIG_DIR in each window's extension host before Claude Code starts. Claude Code already keeps a separate login per config folder (on macOS, a separate Keychain entry), so the extension never reads or swaps tokens. It doesn't touch Claude's settings, makes no network calls, and uninstalling removes everything it created.

Marketplace: https://marketplace.visualstudio.com/items?itemName=hanifmianjee.claude-switchboard
Source: https://github.com/hanif-mianjee/claude-switchboard

I'm the author. It's unofficial and not affiliated with Anthropic. Feedback welcome, especially from Windows and Linux users.
```

### 4.5 Reddit: r/vscode

**Title:** `Per-window environment for another extension: how I gave each VS Code window its own Claude Code account`

```text
A small extension story that might interest extension authors.

Problem: the Claude Code extension reads its config folder from CLAUDE_CONFIG_DIR, but its own setting for env vars is machine-scoped, so you can't have a different account per window.

Trick: every VS Code window runs its own extension host process. My extension activates with "*", and synchronously sets process.env.CLAUDE_CONFIG_DIR before Claude Code activates (onStartupFinished). Claude Code then inherits it, per window. Switching saves the choice in workspaceState and restarts the extension host.

Other bits:
- a FileDecorationProvider on a custom URI scheme for Git-style ✓/★/! marks in a TreeView
- view.badge for a count on the activity-bar icon
- a vscode:uninstall hook that reverts everything

Code (MIT, ~2k lines, no runtime deps): https://github.com/hanif-mianjee/claude-switchboard
Extension: https://marketplace.visualstudio.com/items?itemName=hanifmianjee.claude-switchboard
```

### 4.6 Hacker News: Show HN

**Title:** `Show HN: Claude Switchboard – one Claude Code account per VS Code window`
**URL:** `https://github.com/hanif-mianjee/claude-switchboard`

**First comment:**

```text
Hi HN. I use Claude Code with a work and a personal account, and switching meant /logout, /login and a browser round-trip several times a day.

Each VS Code window has its own extension host process, and Claude Code reads CLAUDE_CONFIG_DIR and keeps a separate login per config dir (on macOS, a Keychain item named after the folder). So a small extension that sets the variable per window, before Claude Code activates, gives per-window accounts with no credential swapping at all.

To avoid split histories, each account's config dir links projects/, settings, skills, plugins and so on back to ~/.claude. Uninstall rescues anything left behind into ~/.claude (never overwriting), removes the extra logins and folders, and never follows links.

MIT, no runtime dependencies, no network calls. A "Doctor" command repairs drift (for example when an atomic write replaces a link with a file). I'd love feedback, especially on Windows (junctions) and Linux.
```

### 4.7 Product Hunt

| Field | Copy |
| --- | --- |
| Name | Claude Switchboard |
| Tagline (≤ 60) | `Multiple Claude Code accounts in VS Code, side by side` |
| Topics | Developer Tools, Artificial Intelligence, Open Source, Productivity |
| Gallery | `promo-marquee-1400x560.png`, then screenshots 1–6, plus the demo GIF |
| Pricing | Free |

**Description (≤ 260):**

```text
Use a different Claude Code account in every VS Code window, at the same time. Switch from the status bar without logging out; all accounts share one chat history. Never reads tokens or edits Claude's settings. Free, open source, unofficial.
```

**Maker's first comment:**

```text
Hey Product Hunt 👋 I built Claude Switchboard because I was logging out of Claude Code several times a day to move between my work and personal accounts.

Now each VS Code window has its own account: work on the left, side project on the right, both chatting at once, and every conversation is available to both.

I built it to be trustworthy: it never touches your tokens (Claude Code keeps each login itself), never edits Claude's settings, makes no network calls, and uninstalling restores everything. It's MIT-licensed on GitHub.

Would love your feedback: what would make juggling AI accounts easier for you?
```

### 4.8 dev.to, Hashnode, Medium article

**Title:** `How to use multiple Claude Code accounts in VS Code (work and personal, at the same time)`

**Tags:** `claude, vscode, ai, productivity`

**Canonical URL:** `https://hanif-mianjee.github.io/claude-switchboard/multiple-claude-code-accounts.html`

**Body:** paste the guide page's text:

1. The problem.
2. Option 1: terminal aliases with `CLAUDE_CONFIG_DIR`, including the alias snippet.
3. Option 2: a separate OS user or WSL.
4. Option 3: one account per window.
5. The comparison table.
6. The FAQ.

End with the install links and the unofficial note. Add the hero screenshot after the intro.

### 4.9 Comment for Claude Code GitHub issues about multiple accounts

Post once per relevant open issue. Edit it so it answers that issue.

```text
Until there's built-in support, a workaround that works today: Claude Code keeps a separate login per config folder, so pointing CLAUDE_CONFIG_DIR at a different folder per account lets you stay signed in to several accounts without /logout.

- CLI: `alias claude-work='CLAUDE_CONFIG_DIR=~/.claude-work claude'`
- VS Code: the panel doesn't see variables from your shell. I built a small open-source extension that sets it per VS Code window and links the history back to ~/.claude so conversations stay shared: https://github.com/hanif-mianjee/claude-switchboard (disclosure: I'm the author; it's unofficial).
```

### 4.10 Newsletter and directory blurb (≤ 50 words)

```text
Claude Switchboard is a free, open-source VS Code extension for using multiple Claude Code accounts at the same time: one account per window, switching without logging out, and one shared conversation history. It never reads tokens or edits Claude's settings, and uninstalling reverts everything. https://hanif-mianjee.github.io/claude-switchboard/
```

### 4.11 30-second video or GIF script

| Time | Screen | Voice-over or caption |
| --- | --- | --- |
| 0–4s | Claude Code panel showing `/logout`, then the login page | "Switching Claude Code accounts used to look like this." |
| 4–10s | Status bar click → pick **Work** → window reloads → panel shows the work account | "Now each VS Code window has its own account. One click, no logout." |
| 10–17s | Two windows side by side, Personal and Work, both answering | "Run them side by side." |
| 17–23s | Open the session list in both windows, showing the same conversations | "With one shared history." |
| 23–30s | Website and install button | "Claude Switchboard. Free and open source. Link below." |

### 4.12 GitHub repository settings (paste)

- **Description:** `Use multiple Claude Code accounts in VS Code at the same time: one account per window, one shared chat history. No token handling, clean uninstall. MIT.`
- **Website:** `https://hanif-mianjee.github.io/claude-switchboard/`
- **Topics:**

  ```text
  vscode-extension claude claude-code anthropic multi-account account-switcher multiple-accounts developer-tools ai cursor open-vsx typescript
  ```

- **Social preview:** `docs/img/og-1280x640.png`

---

## 5. Hashtags and keywords

- **Hashtags:** `#ClaudeCode #Claude #VSCode #DeveloperTools #DevTools #OpenSource #AI #AICoding`
- **Search phrases to use naturally in titles and first sentences:**
  - "multiple Claude Code accounts"
  - "switch Claude Code account"
  - "work and personal Claude account"
  - "without logging out"
  - "Claude Code in VS Code"
  - "CLAUDE_CONFIG_DIR"
