data "oci_identity_availability_domains" "ads" {
  compartment_id = var.oci_tenancy_ocid
}

data "oci_core_images" "ubuntu_arm" {
  compartment_id   = local.compartment_id
  operating_system = "Canonical Ubuntu"
  shape            = "VM.Standard.A1.Flex"
  state            = "AVAILABLE"
  sort_by          = "TIMECREATED"
  sort_order       = "DESC"

  filter {
    name   = "display_name"
    values = ["^Canonical-Ubuntu-24\\.04-Minimal-"]
    regex  = true
  }
}

data "oci_core_images" "ubuntu_amd" {
  count            = var.enable_amd_monitor ? 1 : 0
  compartment_id   = local.compartment_id
  operating_system = "Canonical Ubuntu"
  shape            = "VM.Standard.E2.1.Micro"
  state            = "AVAILABLE"
  sort_by          = "TIMECREATED"
  sort_order       = "DESC"

  filter {
    name   = "display_name"
    values = ["^Canonical-Ubuntu-24\\.04-Minimal-"]
    regex  = true
  }
}

resource "oci_core_instance" "arm_main" {
  compartment_id      = local.compartment_id
  availability_domain = data.oci_identity_availability_domains.ads.availability_domains[var.arm_availability_domain_index].name
  fault_domain        = var.arm_fault_domain
  display_name        = "lamarin-arm-main"
  shape               = "VM.Standard.A1.Flex"
  freeform_tags       = merge(local.common_tags, { "Role" = "prod-staging-app" })

  shape_config {
    ocpus         = var.arm_ocpus
    memory_in_gbs = var.arm_memory_gb
  }

  source_details {
    source_type             = "image"
    source_id               = data.oci_core_images.ubuntu_arm.images[0].id
    boot_volume_size_in_gbs = var.arm_boot_volume_gb
  }

  create_vnic_details {
    subnet_id        = oci_core_subnet.public.id
    assign_public_ip = true
    display_name     = "lamarin-arm-vnic"
    hostname_label   = "lamarin-arm"
  }

  agent_config {
    is_management_disabled = false
    is_monitoring_disabled = false
  }

  metadata = {
    ssh_authorized_keys = var.ssh_public_key
    user_data = base64encode(templatefile("${path.module}/cloud-init/arm-bootstrap.yaml.tftpl", {
      hostname               = "lamarin-oci-arm"
      cloudflared_token      = data.cloudflare_zero_trust_tunnel_cloudflared_token.lamarin.token
      tailscale_auth_key     = coalesce(var.tailscale_auth_key, "")
      allow_ssh_public       = var.admin_ssh_cidr != null && var.admin_ssh_cidr != ""
    }))
  }

  lifecycle {
    ignore_changes = [
      source_details[0].source_id,
      metadata["user_data"],
    ]
  }
}

resource "oci_core_instance" "amd_monitor" {
  count               = var.enable_amd_monitor ? 1 : 0
  compartment_id      = local.compartment_id
  availability_domain = data.oci_identity_availability_domains.ads.availability_domains[var.amd_availability_domain_index].name
  display_name        = "lamarin-amd-monitor"
  shape               = "VM.Standard.E2.1.Micro"
  freeform_tags       = merge(local.common_tags, { "Role" = "monitoring-node" })

  source_details {
    source_type             = "image"
    source_id               = data.oci_core_images.ubuntu_amd[0].images[0].id
    boot_volume_size_in_gbs = var.amd_boot_volume_gb >= 50 ? var.amd_boot_volume_gb : null
  }

  create_vnic_details {
    subnet_id        = oci_core_subnet.public.id
    assign_public_ip = true
    display_name     = "lamarin-amd-monitor-vnic"
    hostname_label   = "lamarin-monitor"
  }

  agent_config {
    is_management_disabled = false
    is_monitoring_disabled = false
  }

  metadata = {
    ssh_authorized_keys = var.ssh_public_key
    user_data = base64encode(templatefile("${path.module}/cloud-init/amd-monitor-bootstrap.yaml.tftpl", {
      hostname           = "lamarin-oci-monitor"
      tailscale_auth_key = coalesce(var.tailscale_auth_key, "")
      allow_ssh_public   = var.admin_ssh_cidr != null && var.admin_ssh_cidr != ""
    }))
  }

  lifecycle {
    ignore_changes = [
      source_details[0].source_id,
      metadata["user_data"],
    ]
  }
}
