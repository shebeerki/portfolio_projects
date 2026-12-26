terraform {
  required_version = ">= 1.10" # first version with S3 lock files

  # State is shared by your computer and GitHub Actions. The bucket and key are in backend.hcl:
  # terraform init -backend-config=backend.hcl
  backend "s3" {
    encrypt = true
  }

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
