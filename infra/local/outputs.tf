output "application_url" {
  description = "Local URL served by the React/Nginx container."
  value       = "http://localhost:${var.app_port}"
}

output "api_container_name" {
  description = "Docker container running the Spring Boot API."
  value       = docker_container.api.name
}

output "database_volume_name" {
  description = "Named Docker volume holding PostgreSQL data."
  value       = docker_volume.postgres_data.name
}
