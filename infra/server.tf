locals {
  # sslip.io turns 1-2-3-4.sslip.io into 1.2.3.4, which is enough to get an HTTPS certificate.
  domain = var.domain != "" ? var.domain : "${replace(aws_eip.web.public_ip, ".", "-")}.sslip.io"
}

data "aws_ssm_parameter" "ubuntu" {
  name = "/aws/service/canonical/ubuntu/server/24.04/stable/current/arm64/hvm/ebs-gp3/ami-id"
}

data "aws_iam_policy_document" "ec2" {
  statement {
    actions = ["sts:AssumeRole"]
    principals {
      type        = "Service"
      identifiers = ["ec2.amazonaws.com"]
    }
  }
}

resource "aws_iam_role" "server" {
  name               = "${var.project}-server"
  assume_role_policy = data.aws_iam_policy_document.ec2.json
}

resource "aws_iam_role_policy_attachment" "server" {
  for_each   = toset(["AmazonSSMManagedInstanceCore", "CloudWatchAgentServerPolicy"])
  role       = aws_iam_role.server.name
  policy_arn = "arn:aws:iam::aws:policy/${each.key}"
}

resource "aws_iam_instance_profile" "server" {
  name = "${var.project}-server"
  role = aws_iam_role.server.name
}

resource "aws_instance" "server" {
  ami                    = data.aws_ssm_parameter.ubuntu.insecure_value
  instance_type          = var.instance_type
  subnet_id              = aws_subnet.public.id
  vpc_security_group_ids = [aws_security_group.web.id]
  iam_instance_profile   = aws_iam_instance_profile.server.name

  user_data = templatefile("${path.module}/user_data.sh.tftpl", {
    volume_id   = aws_ebs_volume.data.id
    domain      = local.domain
    repo_url    = var.repo_url
    repo_branch = var.repo_branch
    namespace   = local.namespace
  })
  # The setup script runs only on a new server. Content is safe: it lives on the data volume.
  user_data_replace_on_change = true

  root_block_device {
    volume_type = "gp3"
    volume_size = var.root_volume_gb
    encrypted   = true
    tags        = merge(local.tags, { Name = "${var.project}-root" })
  }

  metadata_options {
    http_tokens                 = "required"
    http_put_response_hop_limit = 1 # keeps containers away from the server's AWS role
  }

  tags = { Name = var.project }

  # A newer Ubuntu image must not replace a running server.
  lifecycle { ignore_changes = [ami] }

  depends_on = [aws_default_route_table.main, aws_iam_role_policy_attachment.server]
}

# AWS creates the network interface with the instance and leaves it untagged.
resource "aws_ec2_tag" "network_interface" {
  for_each    = merge(local.tags, { Name = var.project })
  resource_id = aws_instance.server.primary_network_interface_id
  key         = each.key
  value       = each.value
}

resource "aws_eip_association" "web" {
  allocation_id = aws_eip.web.id
  instance_id   = aws_instance.server.id
}

resource "aws_ebs_volume" "data" {
  availability_zone = aws_subnet.public.availability_zone
  type              = "gp3"
  size              = var.data_volume_gb
  encrypted         = true
  final_snapshot    = true
  tags              = { Name = "${var.project}-data" }

  # All site content is here. Remove this line first if you really want to delete it.
  lifecycle { prevent_destroy = true }
}

resource "aws_volume_attachment" "data" {
  device_name = "/dev/sdf"
  volume_id   = aws_ebs_volume.data.id
  instance_id = aws_instance.server.id
  # Lets PostgreSQL shut down cleanly before the disk goes away.
  stop_instance_before_detaching = true
}
