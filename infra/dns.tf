# Points your domain at the server. The Route 53 zone already exists and is only looked up here,
# so Terraform can't change or delete its other records.
locals {
  manage_dns = var.domain != "" && var.manage_dns
}

data "aws_route53_zone" "site" {
  count        = local.manage_dns ? 1 : 0
  name         = var.domain
  private_zone = false
}

resource "aws_route53_record" "site" {
  count   = local.manage_dns ? 1 : 0
  zone_id = data.aws_route53_zone.site[0].zone_id
  name    = var.domain
  type    = "A"
  ttl     = 300
  records = [aws_eip.web.public_ip]
}
