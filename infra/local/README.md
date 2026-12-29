# Inventory CI/CD — develop-first delivery

## Implementation plan and architecture

1. Developers push to `develop` (or merge feature branches into it). `Inventory Manager CI` validates the branch.
2. When enabled, `Inventory Promote` creates or reuses a `develop → main` PR and waits for its own successful `Main PR validation` check. It then merges the exact tested head through GitHub's normal protected PR API. See [automatic promotion setup and testing](../automatic-promotion.md).
3. A successful **push** CI run on `main` triggers `Inventory CD`. It checks out the tested commit, builds the Linux amd64 API and frontend images, pushes SHA tags to Docker Hub and records the actual registry digests.
4. A GitHub-hosted runner uses Terraform to create an isolated staging Docker network, PostgreSQL volume and three containers; it tests frontend HTTP 200 and a non-mutating login rejection through Nginx. It destroys the temporary stack even if tests fail, and only publishes the tested release artifact after staging and cleanup pass.
5. The public repository's `production` environment waits for reviewer approval. The approved job rejects a stale `main` candidate and dispatches the exact tested digests to a **separate private repository**. It reports that workflow's URL, not a false production-success status.
6. The private controller's self-hosted runner executes trusted deployment code, retains its state and volume, applies a protected production plan, and repeats the smoke tests. No automatic production destroy.

```text
feature/* -> develop -> CI -> automatic PR into main -> PR CI -> automatic merge
  -> CI on main -> build/push once
  -> temporary Terraform staging -> smoke tests -> destroy + tested release
  -> approve production (public GitHub environment, hosted runner)
  -> dispatch private deployment workflow -> Fedora/VM self-hosted runner
  -> Terraform plan + apply exact digests -> smoke tests -> persistent app
```

Branches and environments are independent. `develop` is the integration branch; no permanent staging or production branch is required. Local development continues using `docker compose up --build` and port 3000; the temporary staging and production stacks use port 3002 on their **different** hosts. Terraform defaults to a separate local demo prefix, `inventory-terraform`, for compatibility with existing manual deployments.

| Target | Runner | Resources | Terraform state |
| --- | --- | --- | --- |
| Dev | Your computer | Docker Compose | Not applicable |
| Staging | GitHub-hosted Linux VM | `inventory-staging-*`, temporary | `infra/local/terraform.tfstate`, discarded with runner |
| Production demo | Dedicated private self-hosted runner | `inventory-production-*`, persistent | `~/.local/state/terraform/inventory-production/terraform.tfstate` (runner user; respects XDG_STATE_HOME) |

This is continuous **delivery**: production requires approval. Temporary staging is an automated deployment test, not a permanently accessible QA website. Both Terraform deployments use a loopback-only frontend port; API and database have no host-published ports. This is a local demonstration, not an internet-ready production service. The application's existing JWT secret and authorization rules must be addressed before any public exposure; also plan database migrations/backups and TLS. Rolling deployment/automatic rollback are not implemented; container replacement can cause brief downtime.

## Step 1 — Public repository configuration

You already use these GitHub repository Actions settings (keep them):

| Setting | Type | Purpose |
| --- | --- | --- |
| `DOCKERHUB_USERNAME` | Repository variable | Docker Hub namespace where `inventory-api` and `inventory-client` are located |
| `DOCKERHUB_TOKEN` | Repository secret | Docker Hub read/write token used for publishing and staging pulls |
| `PRODUCTION_REPOSITORY` | Repository variable, **optional until production is ready** | Private controller's `owner/repository` name |
| `PRODUCTION_DISPATCH_TOKEN` | **Production environment secret only** | Fine-grained GitHub PAT scoped to the private controller; Actions read/write and implicit Metadata read |

Use standard Linux GitHub-hosted runners; no cloud provider credentials are required. Keep the production repository variable **unset** until the private repo, token and approval are fully configured. Staging runs and publishes a tested artifact without it. Do not put a dispatch token in repository-wide secrets.

- Commit/review this change in a PR to `main` (GitHub requires the `workflow_run` workflow on the default branch).
- Configure branch protection for `main` using the [automatic promotion guide](../automatic-promotion.md): PRs required, the PR-only `Main PR validation` check required, no bypass, no force pushes/deletion. Automatic promotion uses zero required human approvals; leave it disabled if human code review is required. Avoid committing free-form secrets or state.
- Settings > Environments: create `staging` without required reviewers; create `production` with required reviewers and restrict deployment branches to `main`. If you are the only reviewer, allow self-review for this coursework or add another reviewer. The public repo can support required reviewers on GitHub Free; **do not** assume the same gate is available in a private repo.
- Merge, then inspect CI and CD under Actions. `inventory-tested-release` contains only Docker Hub namespace, SHA tag and API/client digests. If a new push occurs while a production approval waits, approve the latest successful staging run; stale candidates are rejected.

Retain `develop` after merges, synchronize it with `main` during first-time setup, and resolve any divergence without discarding unmerged work. There is no need to create a staging branch.

## Step 2 — Set up private production controller

See [production-controller/README.md](../production-controller/README.md). The template is deliberately **outside the public repository's active workflow directory**. Export it (and the shared Terraform definition) to an empty checkout of a new private repository with:

```bash
bash scripts/export-production-controller.sh /path/to/private-controller-checkout
```

Review and manually commit the exported files to the controller's `main` branch. The controller is the only repository that should have the `inventory-production` runner. Keep the private deployment code maintained/reviewed; when Terraform or smoke tests change, export into a fresh directory and review/copy the corresponding changes into the private controller. Never transfer state or credentials as part of the export.

After the controller is registered and ready, add the environment secret `PRODUCTION_DISPATCH_TOKEN` in the public repo's protected `production` environment, then the repository variable `PRODUCTION_REPOSITORY`. A new successful staging run will request approval. Upon approval the private repo's workflow runs on the designated machine. Follow the link in the public job summary to confirm actual production success. If the runner is offline, deployment will queue; your current application remains unchanged until the new job executes.

## Optional — deploy a tested release manually for local testing

From the application repository root, download the `inventory-tested-release` artifact from a successful staging job and extract `release.tfvars.json` into `infra/local/`. It contains no password. Keep it out of Git. Install Terraform and Docker, confirm the correct Docker context and set a **local demo only** password (at least 16 characters):

```bash
docker info
export TF_VAR_docker_host="$(docker context inspect --format '{{.Endpoints.docker.Host}}')"
# First deployment only; don't overwrite existing local settings:
cp -n infra/local/terraform.tfvars.example infra/local/terraform.tfvars
```

Edit the local ignored `terraform.tfvars`: set your unique database password and keep it stable. For private image repositories, log in with a read-only Docker Hub token and set `docker_registry_auth = true` (and `docker_config_file` if needed); public images can be pulled without credentials. For Docker Desktop, the Docker context selects the Engine endpoint.

```bash
terraform -chdir=infra/local init
terraform -chdir=infra/local plan -var-file=release.tfvars.json
terraform -chdir=infra/local apply -var-file=release.tfvars.json
bash scripts/smoke-test.sh http://127.0.0.1:3002
```

If an earlier local deployment already exists, do not discard the original state; use Terraform's backend migration guidance if prompted. The local demo and production must not share a port on the same host. Stop the local demo or use a different local demo port before bringing up production.

For the local demo only, the command below removes its containers **and database volume**, permanently deleting demo data:

```bash
terraform -chdir=infra/local destroy -var-file=release.tfvars.json
```

Do not use this for production. The production workflow uses a fixed external state path, private password file, stable resource names and refuses any plan that deletes a Docker volume. This guard does not replace backups or migration safety. State and saved plans may contain credentials; keep them outside Git, do not upload them, and back up state and database data securely. Application images are digest-pinned; PostgreSQL still uses `postgres:15-alpine` and its updates should be managed/reviewed separately.
