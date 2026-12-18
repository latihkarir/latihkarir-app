output "oci_object_storage_namespace" {
  description = "OCI Object Storage namespace (needed for S3 API endpoint)."
  value       = data.oci_objectstorage_namespace.this.namespace
}

output "oci_s3_endpoint" {
  description = "OCI S3-compatible endpoint URL for Supabase Storage."
  value       = "https://${data.oci_objectstorage_namespace.this.namespace}.compat.objectstorage.${var.oci_region}.oraclecloud.com"
}

output "oci_buckets" {
  description = "Created OCI Object Storage buckets."
  value = {
    prod    = oci_objectstorage_bucket.prod_files.name
    staging = oci_objectstorage_bucket.staging_files.name
  }
}

output "arm_instance" {
  description = "ARM VM details."
  value = {
    id                  = oci_core_instance.arm_main.id
    availability_domain = oci_core_instance.arm_main.availability_domain
    public_ip           = oci_core_instance.arm_main.public_ip
    private_ip          = oci_core_instance.arm_main.private_ip
    image_display_name  = data.oci_core_images.ubuntu_arm.images[0].display_name
  }
}

output "amd_monitor_instance" {
  description = "AMD Micro Monitoring VM details (if enabled)."
  value = var.enable_amd_monitor ? {
    id                  = oci_core_instance.amd_monitor[0].id
    availability_domain = oci_core_instance.amd_monitor[0].availability_domain
    public_ip           = oci_core_instance.amd_monitor[0].public_ip
    private_ip          = oci_core_instance.amd_monitor[0].private_ip
    image_display_name  = data.oci_core_images.ubuntu_amd[0].images[0].display_name
  } : null
}

output "cloudflare_tunnel_id" {
  description = "Cloudflare Tunnel UUID."
  value       = cloudflare_zero_trust_tunnel_cloudflared.lamarin.id
}

output "cloudflare_hostnames" {
  description = "Configured Cloudflare hostnames."
  value = {
    prod_web         = "https://${local.prod_fqdn}"
    prod_supabase    = "https://${local.prod_supabase_fqdn}"
    staging_web      = "https://${local.staging_fqdn}"
    staging_supabase = "https://${local.staging_supabase_fqdn}"
    grafana          = length(local.grafana_allowed_emails) > 0 ? "https://${local.grafana_fqdn}" : null
  }
}

output "oci_ons_topic_id" {
  description = "OCI Notifications topic OCID for monitoring alarms."
  value       = oci_ons_notification_topic.alerts.id
}
