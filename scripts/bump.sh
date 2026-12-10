#!/bin/sh
# Bump the version everywhere, keep package-lock.json in sync, then commit and tag.
#   npm run bump -- patch     1.4.2 -> 1.4.3   (fixes)
#   npm run bump -- minor     1.4.2 -> 1.5.0   (features; also add a WHATS_NEW entry in src/whatsNew.ts)
#   npm run bump -- major     1.4.2 -> 2.0.0
# Requires bump2version (pip install bump2version, or brew install bump2version).
set -eu
part="${1:-}"
case "$part" in patch|minor|major) ;; *) echo "usage: npm run bump -- patch|minor|major" >&2; exit 2 ;; esac
command -v bump2version >/dev/null || { echo "bump2version not found: pip install bump2version" >&2; exit 1; }
if ! git diff --quiet || ! git diff --cached --quiet; then
  echo "Commit or stash your changes first; the bump makes its own commit." >&2; exit 1
fi

bump2version "$part"
# bump2version can't safely edit the lockfile (the version appears twice, and dependencies may share it).
npm install --package-lock-only --ignore-scripts --no-audit --no-fund >/dev/null

version="$(node -p "require('./package.json').version")"
if ! grep -q "^## $version" CHANGELOG.md; then
  echo "warning: CHANGELOG.md has no '## $version' section yet; add it and amend the commit." >&2
fi
git add -A
git commit -m "Release v$version"
git tag -a "v$version" -m "v$version"
echo "Bumped to v$version (commit + tag created). Next: npm test && npm run package, then see PUBLISHING.md."
