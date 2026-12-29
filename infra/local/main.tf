locals {
  api_image_ref    = var.api_image_digest == null ? ":${var.image_tag}" : "@${var.api_image_digest}"
  client_image_ref = var.client_image_digest == null ? ":${var.image_tag}" : "@${var.client_image_digest}"
  api_image        = "${var.dockerhub_username}/inventory-api${local.api_image_ref}"
  client_image     = "${var.dockerhub_username}/inventory-client${local.client_image_ref}"
}

# A private bridge network lets containers resolve one another by alias.
resource "docker_network" "inventory" {
  name   = "${var.stack_name}-network"
  driver = "bridge"
}

# Keep database files outside the PostgreSQL container lifecycle.
resource "docker_volume" "postgres_data" {
  name = "${var.stack_name}-postgres-data"
}

# Pull the exact API image produced by the successful CI commit.
resource "docker_image" "api" {
  name         = local.api_image
  keep_locally = true
}

# Pull the exact React/Nginx image produced by the same CI commit.
resource "docker_image" "client" {
  name         = local.client_image
  keep_locally = true
}

resource "docker_image" "postgres" {
  name         = "postgres:15-alpine"
  keep_locally = true
}

resource "docker_container" "db" {
  name  = "${var.stack_name}-db"
  image = docker_image.postgres.image_id

  restart = "unless-stopped"

  env = [
    "POSTGRES_DB=${var.postgres_db}",
    "POSTGRES_USER=${var.postgres_user}",
    "POSTGRES_PASSWORD=${var.postgres_password}"
  ]

  mounts {
    target = "/var/lib/postgresql/data"
    source = docker_volume.postgres_data.name
    type   = "volume"
  }

  networks_advanced {
    name    = docker_network.inventory.name
    aliases = ["db"]
  }

  healthcheck {
    test         = ["CMD", "pg_isready", "-U", var.postgres_user, "-d", var.postgres_db]
    interval     = "5s"
    timeout      = "5s"
    retries      = 12
    start_period = "10s"
  }

  # Wait for PostgreSQL to become healthy before creating the API container.
  wait         = true
  wait_timeout = 120
}

resource "docker_container" "api" {
  name  = "${var.stack_name}-api"
  image = docker_image.api.image_id

  restart = "unless-stopped"

  env = [
    "SPRING_DATASOURCE_URL=jdbc:postgresql://db:5432/${var.postgres_db}",
    "SPRING_DATASOURCE_USERNAME=${var.postgres_user}",
    "SPRING_DATASOURCE_PASSWORD=${var.postgres_password}",
    "PORT=8083",
    "CORS_ALLOWED_ORIGINS=http://localhost:${var.app_port}"
  ]

  networks_advanced {
    name    = docker_network.inventory.name
    aliases = ["api"]
  }

  depends_on = [docker_container.db]
}

resource "docker_container" "client" {
  name  = "${var.stack_name}-client"
  image = docker_image.client.image_id

  restart = "unless-stopped"

  ports {
    internal = 80
    external = var.app_port
    ip       = "127.0.0.1"
  }

  networks_advanced {
    name = docker_network.inventory.name
  }

  depends_on = [docker_container.api]

  # Nginx resolves its upstream on startup; recreate it when the API changes.
  lifecycle {
    replace_triggered_by = [docker_container.api]
  }
}
