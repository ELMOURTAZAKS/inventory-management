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

variable "dockerhub_username" {
  description = "Docker Hub namespace that owns inventory-api and inventory-client."
  type        = string

  validation {
    condition     = length(trimspace(var.dockerhub_username)) > 0
    error_message = "dockerhub_username must not be empty."
  }
}

variable "image_tag" {
  description = "Immutable SHA tag published by the CD workflow."
  type        = string

  validation {
    condition     = can(regex("^sha-[0-9a-f]{40}$", var.image_tag))
    error_message = "image_tag must be sha- followed by exactly 40 lowercase hexadecimal characters."
  }
}

variable "app_port" {
  description = "Host port used to access the frontend."
  type        = number
  default     = 3002

  validation {
    condition     = var.app_port >= 1024 && var.app_port <= 65535
    error_message = "app_port must be between 1024 and 65535."
  }
}

variable "postgres_db" {
  description = "Disposable PostgreSQL database name for this deployment."
  type        = string
  default     = "Inventory"
}

variable "postgres_user" {
  description = "Disposable PostgreSQL username for this deployment."
  type        = string
  default     = "inventory"
}

variable "postgres_password" {
  description = "Disposable PostgreSQL password. Do not reuse a real password."
  type        = string
  sensitive   = true

  validation {
    condition     = length(var.postgres_password) >= 16
    error_message = "postgres_password must contain at least 16 characters."
  }
}
