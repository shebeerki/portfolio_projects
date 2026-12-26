variable "alert_email" {
  description = "Receives storage, health and cost alerts. AWS sends a confirmation link first."
  type        = string
}

variable "region" {
  type    = string
  default = "ap-south-1"
}

variable "project" {
  description = "Value of the Project tag, and the prefix of every name."
  type        = string
  default     = "portfolio"
}

variable "domain" {
  description = "Your domain, e.g. example.com. Empty uses a free name based on the server's IP address."
  type        = string
  default     = ""
}

variable "route53_zone_id" {
  description = "Route 53 hosted zone of the domain, e.g. Z0123456789ABC. Empty means you add the A record yourself."
  type        = string
  default     = ""
}

variable "repo_url" {
  description = "Public Git repository to deploy."
  type        = string
  default     = "https://github.com/shebeerki/portfolio_projects.git"
}

variable "repo_branch" {
  type    = string
  default = "main"
}

variable "instance_type" {
  description = "Must be an ARM (Graviton) type, because the system image is ARM."
  type        = string
  default     = "t4g.medium"
}

variable "data_volume_gb" {
  description = "EBS volume for the database, uploaded images and HTTPS certificates."
  type        = number
  default     = 30
}

variable "root_volume_gb" {
  description = "EBS volume for the system and Docker images."
  type        = number
  default     = 16
}

variable "monthly_budget_usd" {
  type    = number
  default = 30
}

variable "activate_cost_tag" {
  description = "Set to true about a day after the first apply, so AWS can report cost by the Project tag."
  type        = bool
  default     = false
}
