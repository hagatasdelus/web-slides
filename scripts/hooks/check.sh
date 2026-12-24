#!/bin/bash
set -uo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"

cd "$ROOT" && vp run lint || exit 1

changed=$( { git -C "$ROOT" diff --name-only HEAD; git -C "$ROOT" ls-files --others --exclude-standard; } | sort -u )

format_files=()
while IFS= read -r file; do
  [ -z "$file" ] && continue
  [ -e "$ROOT/$file" ] || continue
  case "$file" in
    app/routes/*.mdx)
      if awk '
          /^---[[:space:]]*$/ { delimiters++; if (delimiters == 1) frontmatter = 1; else if (delimiters == 2) frontmatter = 0; next }
          frontmatter && /^slide:[[:space:]]*true[[:space:]]*$/ { found = 1 }
          END { exit(found ? 0 : 1) }
        ' "$ROOT/$file"; then
        continue
      fi
      format_files+=("$file")
      ;;
    *.ts|*.tsx|*.js|*.jsx|*.mjs|*.cjs|*.json|*.css|*.md|*.mdx|*.html)
      format_files+=("$file")
      ;;
  esac
done <<< "$changed"

if [ "${#format_files[@]}" -gt 0 ]; then
  (cd "$ROOT" && ./node_modules/.bin/oxfmt --check "${format_files[@]}") || exit 1
fi

cd "$ROOT" && vp run typecheck || exit 1

cd "$ROOT" && vp test --reporter=dot || exit 1

cd "$ROOT" && bun scripts/check-content.ts || exit 1

cd "$ROOT" && bun scripts/check-public-size.ts || exit 1

cd "$ROOT" && bun scripts/check-leaks.ts || exit 1

cd "$ROOT" && bun scripts/check-latex-math.ts || exit 1

cd "$ROOT" && bun scripts/check-youtube-embed.ts || exit 1

echo "checks ok"
