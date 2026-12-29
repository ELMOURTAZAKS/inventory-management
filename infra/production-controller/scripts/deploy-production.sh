#!/usr/bin/env bash
# Executed only by the trusted private repository's runner.
set -euo pipefail
umask 077

: "${EXPECTED_DOCKERHUB_USERNAME:?Set DOCKERHUB_USERNAME in the private repository variables}"
: "${RELEASE_DOCKERHUB_USERNAME:?Missing approved image namespace}"
: "${RELEASE_IMAGE_TAG:?Missing release commit tag}"
: "${RELEASE_API_DIGEST:?Missing API digest}"
: "${RELEASE_CLIENT_DIGEST:?Missing frontend digest}"
: "${SOURCE_RUN_ID:?Missing source CD run ID}"
[[ "$EXPECTED_DOCKERHUB_USERNAME" =~ ^[a-z0-9][a-z0-9_-]{0,63}$ ]]
[[ "$RELEASE_DOCKERHUB_USERNAME" == "$EXPECTED_DOCKERHUB_USERNAME" ]] || { echo 'Unapproved image namespace.' >&2; exit 1; }
[[ "$RELEASE_IMAGE_TAG" =~ ^sha-[0-9a-f]{40}$ ]]
[[ "$RELEASE_API_DIGEST" =~ ^sha256:[0-9a-f]{64}$ ]]
[[ "$RELEASE_CLIENT_DIGEST" =~ ^sha256:[0-9a-f]{64}$ ]]
[[ "$SOURCE_RUN_ID" =~ ^[0-9]+$ ]]

base_dir=$(cd -- "$(dirname -- "$0")/.." && pwd)
infra_dir="$base_dir/infra/local"
state_dir="${XDG_STATE_HOME:-$HOME/.local/state}/terraform/inventory-production"
config_dir="${XDG_CONFIG_HOME:-$HOME/.config}/inventory-production"
password_file="$config_dir/postgres-password"
state_file="$state_dir/terraform.tfstate"

for executable in terraform docker curl jq flock; do
  command -v "$executable" >/dev/null || { echo "Missing required command: $executable" >&2; exit 1; }
done
[[ -s "$password_file" ]] || { echo "Set the production database password at $password_file first." >&2; exit 1; }
[[ ! -L "$password_file" && $(stat -c %a "$password_file") == 600 && -O "$password_file" ]] || {
  echo 'The database password file must be owned by the runner user with mode 600.' >&2; exit 1;
}
password=$(<"$password_file")
[[ "$password" =~ ^[a-f0-9]{64}$ ]] || { echo 'Use a 64-character hex password (openssl rand -hex 32).' >&2; exit 1; }
if [[ "${GITHUB_ACTIONS:-}" == true ]]; then
  echo "::add-mask::$password"
fi
install -d -m 700 "$state_dir"
chmod 700 "$state_dir"
# Serialize operations even if another local deployment command is started.
exec 9>"$state_dir/deploy.lock"
flock -n 9 || { echo 'Another production deployment is active.' >&2; exit 1; }

export TF_IN_AUTOMATION=true
export TF_VAR_postgres_password="$password"
export TF_VAR_docker_host="$(docker context inspect --format '{{.Endpoints.docker.Host}}')"
# Public Docker Hub images work without credentials. For private images, sign
# in using a pull-only token as the runner user and enable this variable.
export TF_VAR_docker_registry_auth="${TF_VAR_docker_registry_auth:-false}"
export TF_VAR_docker_config_file="${DOCKER_CONFIG:-$HOME/.docker}/config.json"
docker info --format '{{.ServerVersion}}'

# Refuse to initialize a fresh state over an existing production volume.
# Recover or import the original state explicitly instead of risking the data.
if [[ ! -s "$state_file" ]] && docker volume inspect inventory-production-postgres-data >/dev/null 2>&1; then
  echo 'Existing production volume but missing state. Recover the original state before deploying.' >&2
  exit 1
elif [[ -s "$state_file" ]] && ! docker volume inspect inventory-production-postgres-data >/dev/null 2>&1; then
  echo 'Production state exists but its volume is missing. Check Docker context and recover data before deploying.' >&2
  exit 1
fi

terraform -chdir="$infra_dir" init -input=false -reconfigure -backend-config="path=$state_file"
terraform -chdir="$infra_dir" validate

# The plan can contain database credentials. Keep it in the private state
# directory, never upload it to Actions, and remove it after use.
plan_file=$(mktemp "$state_dir/release.XXXXXXXX.tfplan")
trap 'rm -f -- "$plan_file"' EXIT
terraform -chdir="$infra_dir" plan -input=false -lock-timeout=60s -out="$plan_file" \
  -var="dockerhub_username=$EXPECTED_DOCKERHUB_USERNAME" \
  -var="image_tag=$RELEASE_IMAGE_TAG" \
  -var="api_image_digest=$RELEASE_API_DIGEST" \
  -var="client_image_digest=$RELEASE_CLIENT_DIGEST" \
  -var='stack_name=inventory-production' -var='app_port=3002'

# Prevent planned deletion or replacement of ANY Docker volume in production.
# A named volume is retained across application updates, not a backup.
if ! terraform -chdir="$infra_dir" show -json "$plan_file" | jq -e \
  'all(.resource_changes[]?; .type != "docker_volume" or (.change.actions | index("delete") | not))' >/dev/null; then
  echo 'Refusing a plan that deletes/replaces persistent storage (or could not be inspected).' >&2
  exit 1
fi

terraform -chdir="$infra_dir" apply -input=false -lock-timeout=60s "$plan_file"
bash "$base_dir/scripts/smoke-test.sh" http://127.0.0.1:3002

# Persist a non-secret record only after readiness checks succeed.
jq -n --arg tag "$RELEASE_IMAGE_TAG" --arg api "$RELEASE_API_DIGEST" \
  --arg client "$RELEASE_CLIENT_DIGEST" --arg namespace "$EXPECTED_DOCKERHUB_USERNAME" \
  --arg run "$SOURCE_RUN_ID" --arg deployed_at "$(date -u +%FT%TZ)" \
  '{image_tag:$tag,api_image_digest:$api,client_image_digest:$client,dockerhub_username:$namespace,source_run_id:$run,deployed_at:$deployed_at}' \
  > "$state_dir/last-successful-release.json.tmp"
mv "$state_dir/last-successful-release.json.tmp" "$state_dir/last-successful-release.json"

if [[ -n "${GITHUB_STEP_SUMMARY:-}" ]]; then
  {
    echo '## Production deployment verified'
    echo "- Release: $RELEASE_IMAGE_TAG"
    echo "- Source CD run: $SOURCE_RUN_ID"
    echo '- Frontend and backend checks passed at http://127.0.0.1:3002 on the runner.'
    echo '- PostgreSQL volume and Terraform state were retained.'
  } >> "$GITHUB_STEP_SUMMARY"
fi
