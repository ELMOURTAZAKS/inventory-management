#!/usr/bin/env bash
# Export only reviewed deployment code, NOT local tfvars, provider caches,
# state, tokens, application source, or any user files.
set -euo pipefail
root=$(cd -- "$(dirname -- "$0")/.." && pwd)
[[ $# == 1 ]] || { echo 'Usage: bash scripts/export-production-controller.sh /path/to/private-repo' >&2; exit 1; }
mkdir -p -- "$1"
destination=$(cd -- "$1" && pwd)
[[ "$destination" != "$root" && "$destination" != "$root/"* ]] || {
  echo 'Choose a separate directory outside the public application repository.' >&2; exit 1;
}
mkdir -p "$destination/.github/workflows" "$destination/infra/local" "$destination/scripts"
# Avoid silently replacing a reviewed production controller. Export into an
# empty checkout, or a new directory and review diffs for subsequent updates.
for target in .github/workflows/deploy.yml scripts/deploy-production.sh scripts/smoke-test.sh \
  infra/local/main.tf infra/local/variables.tf infra/local/versions.tf infra/local/outputs.tf; do
  [[ ! -e "$destination/$target" ]] || { echo "Already exists: $destination/$target; export to a fresh directory and review changes." >&2; exit 1; }
done
cp "$root/infra/production-controller/.github/workflows/deploy.yml" "$destination/.github/workflows/deploy.yml"
cp "$root/infra/production-controller/scripts/deploy-production.sh" "$destination/scripts/"
cp "$root/scripts/smoke-test.sh" "$destination/scripts/"
cp "$root/infra/local/"{main,variables,versions,outputs}.tf "$destination/infra/local/"
if [[ -f "$root/infra/local/.terraform.lock.hcl" ]]; then
  cp "$root/infra/local/.terraform.lock.hcl" "$destination/infra/local/"
fi
cp "$root/infra/local/.gitignore" "$destination/infra/local/.gitignore"
[[ -e "$destination/.gitignore" ]] || cp "$root/infra/production-controller/.gitignore" "$destination/.gitignore"
[[ -e "$destination/README.md" ]] || cp "$root/infra/production-controller/README.md" "$destination/README.md"
echo "Production controller exported to $destination. Review and commit ONLY to your private repository."
