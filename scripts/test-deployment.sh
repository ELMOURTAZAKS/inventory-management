#!/usr/bin/env bash
# Unit-test local deployment orchestration with fake Docker/Terraform/HTTP.
# No real engine, state, production password, or network is used.
set -euo pipefail
root=$(cd -- "$(dirname -- "$0")/.." && pwd)
tmp=$(mktemp -d)
trap 'rm -rf -- "$tmp"' EXIT
bash "$root/scripts/export-production-controller.sh" "$tmp/controller"
test ! -e "$tmp/controller/infra/local/terraform.tfvars"
test ! -e "$tmp/controller/infra/local/terraform.tfstate"
mkdir -p "$tmp/bin"
cat > "$tmp/bin/docker" <<'MOCK'
#!/usr/bin/env bash
case "$1" in
  context) printf 'unix:///tmp/mock-docker.sock\n';;
  info) printf 'mock-docker\n';;
  volume) [[ "${MOCK_EXISTING_VOLUME:-0}" == 1 ]];;
  *) exit 1;;
esac
MOCK
cat > "$tmp/bin/terraform" <<'MOCK'
#!/usr/bin/env bash
shift
case "$1" in
  init|validate|plan) exit 0;;
  show)
    if [[ "${MOCK_DELETE:-0}" == 1 ]]; then
      echo '{"resource_changes":[{"type":"docker_volume","change":{"actions":["delete","create"]}}]}'
    else
      echo '{"resource_changes":[{"type":"docker_volume","change":{"actions":["no-op"]}}]}'
    fi;;
  apply) touch "$MOCK_APPLY_MARKER";;
  *) exit 1;;
esac
MOCK
cat > "$tmp/bin/curl" <<'MOCK'
#!/usr/bin/env bash
if [[ "$*" == *'/Api/Auth/Login'* ]]; then printf 401; else printf 200; fi
MOCK
chmod +x "$tmp/bin/"*
export PATH="$tmp/bin:$PATH" XDG_CONFIG_HOME="$tmp/config" XDG_STATE_HOME="$tmp/state"
mkdir -p "$XDG_CONFIG_HOME/inventory-production"
printf '%064d\n' 123 > "$XDG_CONFIG_HOME/inventory-production/postgres-password"
chmod 600 "$XDG_CONFIG_HOME/inventory-production/postgres-password"
export EXPECTED_DOCKERHUB_USERNAME=example RELEASE_DOCKERHUB_USERNAME=example
export RELEASE_IMAGE_TAG="sha-$(printf '%040d' 1)" RELEASE_API_DIGEST="sha256:$(printf '%064d' 2)" RELEASE_CLIENT_DIGEST="sha256:$(printf '%064d' 3)"
export SOURCE_RUN_ID=123 MOCK_APPLY_MARKER="$tmp/applied"
# Do not write a mock production success to the CI job summary.
unset GITHUB_STEP_SUMMARY
script="$tmp/controller/scripts/deploy-production.sh"
state="$XDG_STATE_HOME/terraform/inventory-production/terraform.tfstate"
bash "$script"
test -f "$MOCK_APPLY_MARKER"
test -f "$(dirname "$state")/last-successful-release.json"
rm "$MOCK_APPLY_MARKER"
if MOCK_DELETE=1 bash "$script"; then echo 'Destructive plan was accepted' >&2; exit 1; fi
test ! -e "$MOCK_APPLY_MARKER"
if MOCK_EXISTING_VOLUME=1 bash "$script"; then echo 'Missing state was accepted' >&2; exit 1; fi
printf '{}\n' > "$state"
if bash "$script"; then echo 'Missing volume was accepted' >&2; exit 1; fi
if RELEASE_DOCKERHUB_USERNAME=untrusted bash "$script"; then echo 'Unapproved namespace was accepted' >&2; exit 1; fi
test ! -e "$MOCK_APPLY_MARKER"
echo 'All mocked deployment guard checks passed.'
