#!/usr/bin/env bash
# Only the NEW PROD Platform index; each attempt reads ETag before reading site settings.
# Never publish default/stale site configuration after an API error.
set -euo pipefail
[[ $# == 1 && -s "$1" ]] || { echo 'PLATFORM_INDEX_INPUT=INVALID' >&2; exit 1; }
[[ "${DEPLOY_BUCKET:-}" == "ja-newprod-frontend-platform-264015108093" ]] || { echo 'PLATFORM_BUCKET_SCOPE=FAIL' >&2; exit 1; }
[[ "${DISTRIBUTION_ID:-}" == "E1SQOBKZPQT8AO" ]] || { echo 'PLATFORM_DISTRIBUTION_SCOPE=FAIL' >&2; exit 1; }
[[ "${PLATFORM_PUBLIC_ORIGIN:-}" == "https://jakorea.org" ]] || { echo 'PLATFORM_ORIGIN_SCOPE=FAIL' >&2; exit 1; }
[[ "${HOMEPAGE_API_BASE_URL:-}" == https://* ]] || { echo 'HOMEPAGE_API_SCOPE=FAIL' >&2; exit 1; }
script_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
tmp="$(mktemp)"
err="$(mktemp)"
trap 'rm -f "$tmp" "$err"' EXIT
export AWS_PAGER=""
export OG_INJECT_STRICT=1
for attempt in 1 2 3 4 5; do
  etag="$(aws s3api head-object --bucket "$DEPLOY_BUCKET" --key index.html --query ETag --output text)"
  [[ "$etag" == \"*\" && "${#etag}" -gt 2 ]] || { echo 'PLATFORM_ETAG=INVALID' >&2; exit 1; }
  cp "$1" "$tmp"
  node "$script_dir/inject-site-og.mjs" "$tmp"
  if aws s3api put-object --bucket "$DEPLOY_BUCKET" --key index.html --body "$tmp" \
      --if-match "$etag" --server-side-encryption AES256 \
      --cache-control "no-cache,no-store,must-revalidate" --content-type "text/html; charset=utf-8" \
      > /dev/null 2>"$err"; then
    echo "PLATFORM_INDEX_CONDITIONAL_PUBLISH=PASS|attempt=$attempt"
    exit 0
  fi
  if grep -Eq 'PreconditionFailed|ConditionalRequestConflict|\(412\)|\(409\)' "$err"; then
    echo "PLATFORM_INDEX_CONFLICT=RETRY|attempt=$attempt" >&2
    sleep "$attempt"
  else
    echo 'PLATFORM_INDEX_CONDITIONAL_PUBLISH=FAIL' >&2
    exit 1
  fi
done
echo 'PLATFORM_INDEX_CONDITIONAL_PUBLISH=CONFLICT_EXHAUSTED' >&2
exit 1
