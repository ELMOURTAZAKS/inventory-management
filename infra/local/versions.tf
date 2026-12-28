terraform {
  required_version = ">= 1.6.0"

  required_providers {
    docker = {
      source  = "kreuzwerker/docker"
      version = "4.7.0"
    }
  }
}

provider "docker" {
  host = var.docker_host

  # Uses credentials written by "docker login" or docker/login-action.
  # Keep the Docker Hub repositories public if you do not need authentication.
  registry_auth {
    address     = "registry-1.docker.io"
    config_file = pathexpand(var.docker_config_file)
  }
}
