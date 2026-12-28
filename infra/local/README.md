# Local Terraform deployment

This directory deploys the already-published Docker Hub images onto the Docker Engine of the machine running Terraform. It does not create a cloud VM and does not cost for server hosting.

## Requirements

- Docker Engine running locally.
- Terraform CLI 1.17.x (or a compatible newer 1.x release).
- Docker Hub images named `<username>/inventory-api:<sha-tag>` and `<username>/inventory-client:<sha-tag>`.
- Docker Hub repositories must be public, or Docker must be logged in with permission to pull them.

## Run locally

From the repository root:

```bash
docker info
docker login
cp infra/local/terraform.tfvars.example infra/local/terraform.tfvars
```

Edit `infra/local/terraform.tfvars` and replace:

- `dockerhub_username` with your Docker Hub username.
- `image_tag` with the exact `sha-<40-character-commit>` tag from the CD workflow summary.
- `postgres_password` with a disposable local password.

Then run:

```bash
terraform -chdir=infra/local init
terraform -chdir=infra/local fmt -check
terraform -chdir=infra/local validate
terraform -chdir=infra/local plan
terraform -chdir=infra/local apply
```

Open the URL printed by Terraform, normally http://localhost:3002.

The frontend container uses the repository's Nginx configuration. Nginx forwards `/Api/` requests to the API container using the Docker network alias `api`. The API connects to PostgreSQL using the Docker network alias `db`.

## Inspect and stop

```bash
docker ps
docker logs inventory-terraform-api
terraform -chdir=infra/local destroy
```

Destroying the Terraform deployment also deletes the Terraform-managed PostgreSQL volume and its test data. Do not use this configuration for production data.

## Important distinction

The GitHub Actions deployment job runs this same Terraform configuration on a temporary GitHub-hosted runner, performs HTTP smoke tests, and destroys the stack. That proves that the images can be deployed and communicate, but the temporary application is not a permanent public website.

Running Terraform manually on your own computer leaves the containers running locally until you destroy them or stop them.
