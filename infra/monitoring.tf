locals {
  namespace = "${var.project}/server"
  instance  = { InstanceId = aws_instance.server.id }
  disks     = { data = "/data", root = "/" }

  alarms = merge(
    { for name, path in local.disks : "${name}-disk-80-percent-full" => {
      namespace  = local.namespace, metric = "disk_used_percent", limit = 80, minutes = 15, stat = "Maximum"
      dimensions = merge(local.instance, { path = path, fstype = "ext4" })
    } },
    {
      memory-90-percent = {
        namespace  = local.namespace, metric = "mem_used_percent", limit = 90, minutes = 15, stat = "Average"
        dimensions = local.instance
      }
      cpu-80-percent = {
        namespace  = "AWS/EC2", metric = "CPUUtilization", limit = 80, minutes = 30, stat = "Average"
        dimensions = local.instance
      }
      server-unhealthy = {
        namespace  = "AWS/EC2", metric = "StatusCheckFailed", limit = 1, minutes = 10, stat = "Maximum"
        dimensions = local.instance
      }
    },
  )
}

resource "aws_sns_topic" "alerts" {
  name = "${var.project}-alerts"
}

resource "aws_sns_topic_subscription" "email" {
  topic_arn = aws_sns_topic.alerts.arn
  protocol  = "email"
  endpoint  = var.alert_email
}

resource "aws_cloudwatch_metric_alarm" "server" {
  for_each            = local.alarms
  alarm_name          = "${var.project}-${each.key}"
  namespace           = each.value.namespace
  metric_name         = each.value.metric
  dimensions          = each.value.dimensions
  statistic           = each.value.stat
  comparison_operator = "GreaterThanOrEqualToThreshold"
  threshold           = each.value.limit
  period              = 300
  evaluation_periods  = each.value.minutes / 5
  alarm_actions       = [aws_sns_topic.alerts.arn]
  ok_actions          = [aws_sns_topic.alerts.arn]
}

locals {
  volumes = { data = aws_ebs_volume.data.id, root = aws_instance.server.root_block_device[0].volume_id }

  charts = [
    { title = "Storage used (%)", stat = "Maximum", max = 100, metrics = [for name, path in local.disks :
    [local.namespace, "disk_used_percent", "InstanceId", aws_instance.server.id, "path", path, "fstype", "ext4", { label = name }]] },
    { title = "Storage used (bytes)", stat = "Maximum", max = null, metrics = [for name, path in local.disks :
    [local.namespace, "disk_used", "InstanceId", aws_instance.server.id, "path", path, "fstype", "ext4", { label = name }]] },
    { title = "EBS bytes read and written", stat = "Sum", max = null, metrics = flatten([for name, id in local.volumes : [
      for m in ["VolumeReadBytes", "VolumeWriteBytes"] : { row = ["AWS/EBS", m, "VolumeId", id, { label = "${name} ${m}" }] }
    ]])[*].row },
    { title = "EBS operations", stat = "Sum", max = null, metrics = flatten([for name, id in local.volumes : [
      for m in ["VolumeReadOps", "VolumeWriteOps"] : { row = ["AWS/EBS", m, "VolumeId", id, { label = "${name} ${m}" }] }
    ]])[*].row },
    { title = "Memory used (%)", stat = "Average", max = 100, metrics = [[local.namespace, "mem_used_percent", "InstanceId", aws_instance.server.id]] },
    { title = "CPU used (%)", stat = "Average", max = 100, metrics = [["AWS/EC2", "CPUUtilization", "InstanceId", aws_instance.server.id]] },
    { title = "CPU credits left", stat = "Average", max = null, metrics = [["AWS/EC2", "CPUCreditBalance", "InstanceId", aws_instance.server.id]] },
    { title = "Network bytes", stat = "Sum", max = null, metrics = [for m in ["NetworkIn", "NetworkOut"] :
    ["AWS/EC2", m, "InstanceId", aws_instance.server.id]] },
  ]
}

resource "aws_cloudwatch_dashboard" "main" {
  dashboard_name = var.project
  dashboard_body = jsonencode({
    widgets = [for i, c in local.charts : {
      type = "metric", x = (i % 2) * 12, y = floor(i / 2) * 6, width = 12, height = 6
      properties = {
        title = c.title, region = var.region, stat = c.stat, period = 300, metrics = c.metrics
        yAxis = { left = merge({ min = 0 }, c.max == null ? {} : { max = c.max }) }
      }
    }]
  })
}

# One console page listing everything with this project's tag.
resource "aws_resourcegroups_group" "project" {
  name = var.project
  resource_query {
    query = jsonencode({
      ResourceTypeFilters = ["AWS::AllSupported"]
      TagFilters          = [{ Key = "Project", Values = [var.project] }]
    })
  }
}

# AWS reports cost by tag only after the tag is activated, and it can be activated only once
# billing has seen it, up to 24 hours after the first apply.
resource "aws_ce_cost_allocation_tag" "project" {
  count   = var.activate_cost_tag ? 1 : 0
  tag_key = "Project"
  status  = "Active"
}

# Counts only this project once the tag is active; until then it covers the whole account.
resource "aws_budgets_budget" "monthly" {
  name         = "${var.project}-monthly"
  budget_type  = "COST"
  limit_amount = tostring(var.monthly_budget_usd)
  limit_unit   = "USD"
  time_unit    = "MONTHLY"

  dynamic "cost_filter" {
    for_each = var.activate_cost_tag ? [1] : []
    content {
      name   = "TagKeyValue"
      values = [format("user:Project$%s", var.project)]
    }
  }

  dynamic "notification" {
    for_each = { ACTUAL = 80, FORECASTED = 100 }
    content {
      notification_type          = notification.key
      threshold                  = notification.value
      threshold_type             = "PERCENTAGE"
      comparison_operator        = "GREATER_THAN"
      subscriber_email_addresses = [var.alert_email]
    }
  }
}
