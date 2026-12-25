#!/usr/bin/env bash
# Used by .github/workflows/notes.yml: release_notes.sh v1.24.0 [v1.23.0 …]
# Needs gh (GH_TOKEN) and GITHUB_REPOSITORY.
set -euo pipefail

# stdin: a release's notes. Keeps everything up to the end of the section
# "## <tag> …"; fails if there is no such section, so nothing gets emptied.
own_section() {
  tr -d '\r' | awk -v tag="$1" '
    # Reads to the end (an early exit would break the pipe under pipefail).
    /^## v/ { if ($2 == tag) found = 1; else over = 1 }
    !over { line[++n] = $0 }
    END {
      while (n && line[n] == "") n--
      for (i = 1; i <= n; i++) print line[i]
      exit !found
    }'
}

main() {
  local tag out
  out=$(mktemp)
  for tag in "$@"; do
    if grep -q "^## ${tag//./\\.} " RELEASE_NOTES.md; then
      cp RELEASE_NOTES.md "$out"
    else
      gh release view "$tag" --repo "$GITHUB_REPOSITORY" --json body --jq .body | own_section "$tag" > "$out"
    fi
    gh release edit "$tag" --repo "$GITHUB_REPOSITORY" --notes-file "$out"
  done
}

if [[ "${BASH_SOURCE[0]}" == "$0" ]]; then main "$@"; fi
