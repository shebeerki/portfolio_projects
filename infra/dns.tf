# Points your domain at the server. Created only when both the domain and its Route 53 zone ID are
# set. The zone itself already exists and is not managed here, so Terraform can't change or delete
# its other records.
resource "aws_route53_record" "site" {
  count   = var.domain != "" && var.route53_zone_id != "" ? 1 : 0
  zone_id = var.route53_zone_id
  name    = var.domain
  type    = "A"
  ttl     = 300
  records = [aws_eip.web.public_ip]
}
