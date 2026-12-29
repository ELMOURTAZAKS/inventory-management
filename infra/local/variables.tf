variable "docker_host" {
  description = "Docker Engine API endpoint on the machine running Terraform."
  type        = string
  default     = "unix:///var/run/docker.sock"
}

variable "docker_config_file" {
  description = "Docker CLI config written by docker login."
  type        = string
  default     = "~/.docker/config.json"
}

variable "docker_registry_auth" {
  description = "Use Docker CLI registry credentials for authenticated pulls."
  type        = bool
  default     = false
}

variable "stack_name" {
  description = "Prefix for Docker resources; use a distinct value for each deployment target."
  type        = string
  default     = "inventory-terraform"

  validation {
    condition     = can(regex("^[a-z][a-z0-9-]{0,39}$", var.stack_name))
    error_message = "stack_name must be a lowercase Docker resource prefix (1-40 characters)."
  }
}

variable "dockerhub_username" {
  description = "Docker Hub namespace that owns inventory-api and inventory-client."
  type        = string

  validation {
    condition     = can(regex("^[a-z0-9][a-z0-9_-]{0,63}$", var.dockerhub_username))
    error_message = "dockerhub_username must be a valid lowercase Docker Hub namespace."
  }
}

variable "image_tag" {
  description = "Commit SHA tag for traceability; used for manual pulls only when no digest is supplied."
  type        = string

  validation {
    condition     = can(regex("^sha-[0-9a-f]{40}$", var.image_tag))
    error_message = "image_tag must be sha- followed by exactly 40 lowercase hexadecimal characters."
  }
}

variable "api_image_digest" {
  description = "Registry digest of the API image produced by CD."
  type        = string
  default     = null

  validation {
    condition     = var.api_image_digest == null || can(regex("^sha256:[0-9a-f]{64}$", var.api_image_digest))
    error_message = "api_image_digest must be a SHA-256 registry digest."
  }
}

variable "client_image_digest" {
  description = "Registry digest of the frontend image produced by CD."
  type        = string
  default     = null

  validation {
    condition     = var.client_image_digest == null || can(regex("^sha256:[0-9a-f]{64}$", var.client_image_digest))
    error_message = "client_image_digest must be a SHA-256 registry digest."
  }
}

variable "app_port" {
  description = "Host port used to access the frontend."
  type        = number
  default     = 3002

  validation {
    condition     = var.app_port >= 1024 && var.app_port <= 65535 && floor(var.app_port) == var.app_port
    error_message = "app_port must be between 1024 and 65535."
  }
}

variable "postgres_db" {
  description = "PostgreSQL database name for this deployment."
  type        = string
  default     = "Inventory"
}

variable "postgres_user" {
  description = "PostgreSQL username for this deployment."
  type        = string
  default     = "inventory"
}

variable "postgres_password" {
  description = "Environment-specific PostgreSQL password; never commit it."
  type        = string
  sensitive   = true

  validation {
    condition     = length(var.postgres_password) >= 16
    error_message = "postgres_password must contain at least 16 characters."
  }
}
