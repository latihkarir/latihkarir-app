resource "oci_ons_notification_topic" "alerts" {
  compartment_id = local.compartment_id
  name           = "lamarin-oci-alerts"
  description    = "OCI Monitoring alerts for LamarIn Always Free VMs and Object Storage"
  freeform_tags  = local.common_tags
}

resource "oci_ons_subscription" "alerts_endpoint" {
  count          = var.oci_notification_endpoint != null && var.oci_notification_endpoint != "" ? 1 : 0
  compartment_id = local.compartment_id
  topic_id       = oci_ons_notification_topic.alerts.id
  protocol       = var.oci_notification_protocol
  endpoint       = var.oci_notification_endpoint
  freeform_tags  = local.common_tags
}

resource "oci_monitoring_alarm" "arm_high_cpu" {
  compartment_id        = local.compartment_id
  metric_compartment_id = local.compartment_id
  display_name          = "lamarin-arm-high-cpu"
  namespace             = "oci_computeagent"
  query                 = "CpuUtilization[5m]{resourceId = \"${oci_core_instance.arm_main.id}\"}.mean() > 85"
  severity              = "WARNING"
  pending_duration      = "PT10M"
  repeat_notification_duration = "PT4H"
  is_enabled            = true
  message_format        = "PRETTY_JSON"
  destinations          = [oci_ons_notification_topic.alerts.id]
  body                  = "LamarIn ARM VM CPU utilization > 85% for 10 minutes."
  freeform_tags         = local.common_tags
}

resource "oci_monitoring_alarm" "arm_instance_absent" {
  compartment_id        = local.compartment_id
  metric_compartment_id = local.compartment_id
  display_name          = "lamarin-arm-instance-down"
  namespace             = "oci_computeagent"
  query                 = "CpuUtilization[5m]{resourceId = \"${oci_core_instance.arm_main.id}\"}.absent(15m)"
  severity              = "CRITICAL"
  pending_duration      = "PT5M"
  repeat_notification_duration = "PT1H"
  is_enabled            = true
  message_format        = "PRETTY_JSON"
  destinations          = [oci_ons_notification_topic.alerts.id]
  body                  = "LamarIn ARM VM monitoring heartbeat missing for 15 minutes (VM may be stopped/down)."
  freeform_tags         = local.common_tags
}

# Always Free limit is 20 GB total; alert at > 16 GiB (17,179,869,184 bytes)
resource "oci_monitoring_alarm" "object_storage_capacity" {
  compartment_id        = local.compartment_id
  metric_compartment_id = local.compartment_id
  display_name          = "lamarin-object-storage-quota-warning"
  namespace             = "oci_objectstorage"
  query                 = "StoredBytes[1h]{namespace = \"${data.oci_objectstorage_namespace.this.namespace}\"}.max() > 17179869184"
  severity              = "WARNING"
  pending_duration      = "PT5M"
  repeat_notification_duration = "PT12H"
  is_enabled            = true
  message_format        = "PRETTY_JSON"
  destinations          = [oci_ons_notification_topic.alerts.id]
  body                  = "OCI Object Storage usage exceeded 16 GiB (Always Free quota is 20 GB)."
  freeform_tags         = local.common_tags
}
