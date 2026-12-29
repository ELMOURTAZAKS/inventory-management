# Inventory CI/CD — main-first delivery

## Implementation plan and architecture

1. Use a simple GitHub Flow: create a short-lived feature branch from `main`, push changes, then open a pull request directly into protected `main`. GitHub's native auto-merge is optional. There is no intermediate integration branch or custom merge automation. Require successful CI before merging, as in the GitHub Actions TP.
2. `Inventory Manager CI` runs backend, frontend and Terraform checks on pushes to any branch and pull requests into `main`. A backend matrix tests Java 25 on Linux and Windows; the Linux job creates the canonical executable JAR. CI publishes test/coverage reports and the JAR and React build as artifacts. Failed CI blocks CD.
3. A successful **push** CI run on `main` triggers `Inventory CD`. It checks out the exact tested commit and downloads `backend-jar` and `frontend-build` from that CI run using the built-in token with Actions read permission. Runtime-only Dockerfiles package those existing outputs without compiling again. The workflow pushes SHA tags and records the registry digests. Local Docker Compose still uses the original multi-stage Dockerfiles.
4. After required approval on the `staging` environment (the TP's *recette*), a GitHub-hosted runner uses Terraform to create an isolated staging Docker network, PostgreSQL volume and three containers. It tests frontend HTTP 200 and a non-mutating login rejection through Nginx. It destroys the temporary stack even if tests fail, and only publishes the tested release artifact after staging and cleanup pass.
5. The public repository's `production` environment waits for reviewer approval. The approved job rejects a stale `main` candidate and dispatches the exact tested digests to a **separate private repository**. It reports that workflow's URL, not a false production-success status.
6. The private controller's self-hosted runner executes trusted deployment code, retains its state and volume, applies a protected production plan, and repeats the smoke tests. No automatic production destroy.

```text
feature/* -> branch CI -> PR into protected main -> PR CI -> merge
  -> CI on main -> publish JAR + React bundle
  -> CD downloads artifacts -> package/push images once
  -> approve staging -> temporary Terraform staging -> smoke tests -> destroy + tested release
  -> approve production (public GitHub environment, hosted runner)
  -> dispatch private deployment workflow -> Fedora/VM self-hosted runner
  -> Terraform plan + apply exact digests -> smoke tests -> persistent app
```

Branches and environments are independent. Only `main` is necessary; no permanent integration, staging or production branch is required. Local development continues using `docker compose up --build` and port 3000; the temporary staging and production stacks use port 3002 on their **different** hosts. Terraform defaults to a separate local demo prefix, `inventory-terraform`, for compatibility with existing manual deployments.

The two GitHub Actions workflows have separate responsibilities:

| Event | `ci.yml` | `cd.yml` |
| --- | --- | --- |
| Push to a feature or other non-main branch | Validate code | No deployment |
| Pull request into main | Validate proposed merge | No deployment |
| Merge into main | Validate final code; publish JAR and frontend bundle | Package exact artifacts into images |
| Approve staging | — | Deploy and test the published images |
| Approve production | — | Deploy the same validated image digests |

For day-to-day feature development:

```bash
git switch main
git pull --ff-only origin main
git switch -c feature/my-change
# Make and test changes locally, then stage the intended files.
git add <changed-files>
git commit -m "feat: describe the change"
git push -u origin feature/my-change
```

Open a pull request to `main`, wait for the CI checks, and merge (or enable
GitHub auto-merge). No custom PR bot or separate integration branch is needed.

| Target | Runner | Resources | Terraform state |
| --- | --- | --- | --- |
| Dev | Your computer | Docker Compose | Not applicable |
| Staging | GitHub-hosted Linux VM | `inventory-staging-*`, temporary | `infra/local/terraform.tfstate`, discarded with runner |
| Production demo | Dedicated private self-hosted runner | `inventory-production-*`, persistent | `~/.local/state/terraform/inventory-production/terraform.tfstate` (runner user; respects XDG_STATE_HOME) |

This is continuous **delivery**: staging and production require approval for the course demonstration. Temporary staging is an automated deployment test, not a permanently accessible QA website. Both Terraform deployments use a loopback-only frontend port; API and database have no host-published ports. This is a local demonstration, not an internet-ready production service. The application's existing JWT secret and authorization rules must be addressed before any public exposure; also plan database migrations/backups and TLS. Rolling deployment/automatic rollback are not implemented; container replacement can cause brief downtime.

## Step 1 — Public repository configuration

You already use these GitHub repository Actions settings (keep them):

| Setting | Type | Purpose |
| --- | --- | --- |
| `DOCKERHUB_USERNAME` | Repository variable | Docker Hub namespace where `inventory-api` and `inventory-client` are located |
| `DOCKERHUB_TOKEN` | Repository secret | Docker Hub read/write token used for publishing and staging pulls |
| `PRODUCTION_REPOSITORY` | Repository variable, **optional until production is ready** | Private controller's `owner/repository` name |
| `PRODUCTION_DISPATCH_TOKEN` | **Production environment secret only** | Fine-grained GitHub PAT scoped to the private controller; Actions read/write and implicit Metadata read |

Use GitHub-hosted Linux and Windows runners; no cloud provider credentials are required. Keep the production repository variable **unset** until the private repo, token and approval are fully configured. Approved staging runs and publishes a tested artifact without it. Do not put a dispatch token in repository-wide secrets.

### A. Prepare repository settings before merging the implementation

1. If you previously set up the custom merge workflow, disable it, cancel its already-running jobs, delete its unused `PROMOTION_TOKEN` secret and `AUTO_PROMOTE_ENABLED` variable, and revoke the token if it was created solely for that workflow. Keep the Docker Hub and production-controller credentials.
2. In **Settings > Environments**, create/edit `staging` and `production`. Add **Required reviewers** (yourself or your teammate), restrict deployment branches to `main` only, and disallow administrator bypass. If working alone, leave **Prevent self-review** disabled so you can approve your own deployment. Both workflow jobs check that a reviewer gate is actually configured. The public repository can support required reviewers on GitHub Free; do not assume the same gate is available in a private repo.
3. In **Settings > Actions > General**, allow the official GitHub, Docker and HashiCorp actions used by the workflows. Keep the default workflow permission read-only; CD declares its own `actions: read` permission for artifact downloads. No custom GitHub PAT is needed for CI/CD artifact transfer. Do not enable workflow PR creation/approval.
4. In **Settings > General**, keep at least one merge method enabled. Enable **Allow auto-merge** only if you want it. It is not required for manual PR merging.
5. Push these changes on your current working branch and open a PR to `main`. Wait for its CI jobs to appear before selecting required status checks. GitHub needs each new check to run before it appears in the selection list.

### B. Protect main (TP exercise 5)

Open **Settings > Branches** and add/edit the classic branch protection rule
matching `main` (or use an equivalent ruleset).

- Require a pull request before merging; direct pushes are not allowed.
- If working alone, leave required PR approvals unchecked. For a team, require
  one reviewer. GitHub PR authors cannot approve their own PR.
- Require status checks to pass before merging. Select all four:
  - `Backend - Spring Boot (ubuntu-latest, Java 25)`
  - `Backend - Spring Boot (windows-latest, Java 25)`
  - `Frontend - React`
  - `Infrastructure - Terraform`
- If the old `Main PR validation` or non-matrix backend check is required,
  replace it with the new checks after they have run successfully.
- Select GitHub Actions as the expected status-check source; requiring the
  branch to be up to date is recommended. Do not allow bypass, force
  pushes or branch deletion.

### C. Merge and inspect the two workflows

The CI run displays test summaries, backend and frontend line coverage,
platform-specific reports, `backend-jar` and `frontend-build`. No Java 17/21
matrix entries are used because the project itself requires Java 25.

CD only receives successful main push runs. Its image-build summary links the
release inputs to the CI run and reports the JAR checksum. Its runtime
Dockerfiles do not run Maven or npm again. The commit SHA is the release tag;
staging and production always use immutable registry digests, not a floating
`latest` tag. Tag-triggered GitHub Releases are not part of this deployment
pipeline.

Approve staging in Actions using **Review deployments**. After staging passes,
`inventory-tested-release` contains only the Docker Hub namespace, SHA tag
and API/client digests. If production is configured, review its separate
approval request. If a new push occurs while production waits, approve the
latest successful staging run; stale candidates are rejected.

Existing branches do not need to be deleted. Inspect any unmerged work and move only the changes you still need to `main`. Avoid committing credentials or Terraform state.

## Test the protected PR workflow (TP exercises 3–9)

After merging this cleanup into `main`, synchronize your local branch:

```bash
git switch main
git pull --ff-only origin main
git switch -c feature/ci-cd-demo
```

Make a harmless documentation change, commit it and push:

```bash
printf '\nMain CI/CD smoke test: %s\n' "$(date -u +%FT%TZ)" >> infra/local/README.md
git add infra/local/README.md
git commit -m "test: verify main CI/CD"
git push -u origin feature/ci-cd-demo
```

In GitHub [Actions](https://github.com/ELMOURTAZAKS/inventory-management/actions),
inspect the feature branch CI (no CD), then open a PR into main. For a failure
demonstration, temporarily break an existing unit test on the feature branch
and push: required CI must fail and the merge button must be blocked. Fix the
test, push again, verify the checks turn green, and merge. The main CI run
publishes both artifacts, then CD downloads them and pushes the images.
Approve staging, inspect the staging logs and `inventory-tested-release`
artifact, and leave production unapproved until you are ready to deploy.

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
