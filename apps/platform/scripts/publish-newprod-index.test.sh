#!/usr/bin/env bash
# No AWS or network calls: deterministic CLI and site-injector doubles.
set -euo pipefail
d="$(mktemp -d)"
trap 'rm -rf "$d"' EXIT
export MOCK_DIR="$d"
export DEPLOY_BUCKET=ja-newprod-frontend-platform-264015108093 DISTRIBUTION_ID=E1SQOBKZPQT8AO
export PLATFORM_PUBLIC_ORIGIN=https://jakorea.org HOMEPAGE_API_BASE_URL=https://d24javvkj8m9ih.cloudfront.net
export PATH="$d:$PATH"
printf '<html><head><title>New build</title></head></html>' > "$d/index.html"
cat > "$d/aws" <<'MOCK'
#!/usr/bin/env bash
set -euo pipefail
case "$2" in
  head-object)
    n="$(cat "$MOCK_DIR/head" 2>/dev/null || echo 0)"
    n=$((n+1)); echo "$n" > "$MOCK_DIR/head"
    printf '"etag%s"\n' "$n"
    ;;
  put-object)
    n="$(cat "$MOCK_DIR/head")"
    args=" $* "
    [[ "$args" == *" --if-match \"etag$n\" "* ]]
    while [[ $# -gt 0 ]]; do
      if [[ "$1" == --body ]]; then shift; grep -Fq "fresh-settings-$n" "$1"; fi
      shift
    done
    echo "$n" >> "$MOCK_DIR/put"
    if [[ "$n" == 1 ]]; then echo 'PreconditionFailed' >&2; exit 1; fi
    ;;
  *) exit 88 ;;
esac
MOCK
cat > "$d/node" <<'MOCK'
#!/usr/bin/env bash
set -euo pipefail
[[ "$OG_INJECT_STRICT" == 1 ]]
if [[ "${MOCK_API_FAIL:-0}" == 1 ]]; then exit 1; fi
n="$(cat "$MOCK_DIR/head")"
grep -Fq 'New build' "$2"
! grep -Fq 'fresh-settings-' "$2"
echo "fresh-settings-$n" >> "$2"
MOCK
cat > "$d/sleep" <<'MOCK'
#!/usr/bin/env bash
exit 0
MOCK
chmod +x "$d/aws" "$d/node" "$d/sleep"
script="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/publish-newprod-index.sh"
bash "$script" "$d/index.html"
[[ "$(cat "$d/put")" == $'1\n2' ]]
rm "$d/head" "$d/put"
if MOCK_API_FAIL=1 bash "$script" "$d/index.html"; then exit 1; fi
[[ ! -e "$d/put" ]]
echo 'PLATFORM_INDEX_PUBLISH_TEST=PASS'
