locals {
  console = "https://${var.region}.console.aws.amazon.com"
}

output "site" {
  value = "https://${local.domain}"
}

output "ip_address" {
  description = "Point your domain's A record here."
  value       = aws_eip.web.public_ip
}

output "connect" {
  description = "Opens a terminal on the server in the browser."
  value       = "${local.console}/systems-manager/session-manager/${aws_instance.server.id}?region=${var.region}"
}

output "usage_dashboard" {
  value = "${local.console}/cloudwatch/home?region=${var.region}#dashboards/dashboard/${var.project}"
}

output "all_resources" {
  value = "${local.console}/resource-groups/group/${var.project}?region=${var.region}"
}
