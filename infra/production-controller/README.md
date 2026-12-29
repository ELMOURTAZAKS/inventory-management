# Private inventory production controller

This is a template. From the public application checkout, run `bash scripts/export-production-controller.sh /path/to/private-controller-checkout` to copy the reviewed workflow, scripts and shared Terraform files into a separate empty private repository checkout. Commit them to its `main` branch. Do not enable this workflow in the public application repository.

## 1. Set up the private repository

- Create a **private** GitHub repository (for example, `inventory-production`) and protect its `main` branch against untrusted changes. Limit write access to trusted maintainers; anyone who controls deployment code or has dispatch access can cause execution on the runner.
- Set its repository Actions variable `DOCKERHUB_USERNAME` to the same namespace as the public repository. This independently restricts which image namespace can be deployed.
- Register a Linux x64 self-hosted runner exclusively in this repository with the custom label `inventory-production`. Settings > Actions > Runners > New self-hosted runner provides account-specific installation instructions. Keep it online. Use a dedicated VM/user, not your everyday workstation account. Docker access is effectively privileged; do not attach a personal host to a public repository or allow untrusted code onto this runner.
- Install Docker Engine, Terraform (the public workflow uses 1.17.3), curl, jq and util-linux (`flock`) on the runner machine. Verify `terraform version`, `docker info` as the runner user, and that port 3002 is free. The runner must have access to the intended local Docker Engine; the workflow detects its Docker context.
- If Docker Hub images are private, run `docker login` with a read-only token as the runner user, and set `TF_VAR_docker_registry_auth=true` in the runner service environment. Ensure its Docker config is readable by Terraform. For public images, no Docker Hub credential is required on the production host.

## 2. Provision local production credentials once

Run these as the **same operating-system user as the runner** on the production machine. The password is not sent to GitHub:

```bash
umask 077
config_dir="${XDG_CONFIG_HOME:-$HOME/.config}/inventory-production"
install -d -m 700 "$config_dir"
if [ ! -e "$config_dir/postgres-password" ]; then
  openssl rand -hex 32 > "$config_dir/postgres-password"
fi
chmod 600 "$config_dir/postgres-password"
```

Do not regenerate this password after the first deployment or PostgreSQL's persisted credential will stop matching the API configuration. Password rotation requires a separate database-aware procedure. The workflow checks file ownership/mode, requires a strong hex password and masks it in Actions. It does not upload state or plan files.

## 3. Connect GitHub approval to this repository

In the **public** application repo, configure the `production` environment with required reviewers and restrict deployments to `main`. The protected gate must exist **before** connecting the repository. A fine-grained PAT created by a trusted owner must be scoped only to the private controller with repository Actions read/write and implicit Metadata read, with an expiry. Store it as `PRODUCTION_DISPATCH_TOKEN` in the public project's **production environment secrets** (not repository secrets). Finally set public repository variable `PRODUCTION_REPOSITORY` to `owner/private-repo-name`.

Successful staging then creates an approval request. On approval the public hosted job dispatches this private workflow with the tested registry digests and source run ID. The private workflow has no push or PR triggers, refuses non-private repositories/non-main refs, checks namespace and input format, never checks out the public application or executes its workflow code, and waits for the dedicated self-hosted runner. The only intended dispatch path is the public approval gate; trusted maintainers with write/dispatch permission can also start it manually, so restrict those permissions.

## 4. Verify and maintain production

The workflow retains all deployment state on the runner:

```text
~/.local/state/terraform/inventory-production/
  terraform.tfstate                 # may contain credentials; never upload
  terraform.tfstate.backup          # protect/backup like state
  deploy.lock
  last-successful-release.json      # image digests and source run, no secrets
```

It creates an isolated network and volume `inventory-production-postgres-data`; the frontend is only reachable from the host at http://127.0.0.1:3002. PostgreSQL and API are not published. The production plan cannot delete or replace a Docker volume. The workflow fails if the volume exists but state is missing (or state exists but the volume is missing), or if either smoke test fails. It does not automatically roll back; investigate and deploy a known-good tested release through the trusted workflow, accounting for database schema compatibility. Successful deployment leaves containers running, even after the workflow exits. Keep the Docker daemon running and configure restart behavior as appropriate.

If the runner is offline, the private job queues. The public job confirms dispatch, not readiness; follow its deployment link to the private workflow. Never run `terraform destroy` against production state. Take secure backups of both state and the database; a named Docker volume, even one retained by Terraform, is not a backup. This is a local demo, not a public production-grade service. Before public exposure, fix the app's hardcoded JWT secret and authorization rules, and implement appropriate migrations, TLS, backups and access controls.
