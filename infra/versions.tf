terraform {
  required_version = ">= 1.6"
  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 6.0"
    }
  }
}

# default_tags puts the tags on every resource that supports them. The few that AWS creates by
# itself (root disk, network interface, VPC defaults) are tagged explicitly in the other files.
provider "aws" {
  region = var.region
  default_tags {
    tags = local.tags
  }
}

locals {
  tags = {
    Project   = var.project
    ManagedBy = "terraform"
  }
}
