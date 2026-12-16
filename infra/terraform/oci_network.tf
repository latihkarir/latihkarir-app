resource "oci_core_vcn" "lamarin" {
  compartment_id = local.compartment_id
  cidr_blocks    = ["10.0.0.0/16"]
  display_name   = "lamarin-vcn"
  dns_label      = "lamarinvcn"
  freeform_tags  = local.common_tags
}

resource "oci_core_internet_gateway" "lamarin" {
  compartment_id = local.compartment_id
  vcn_id         = oci_core_vcn.lamarin.id
  display_name   = "lamarin-igw"
  enabled        = true
  freeform_tags  = local.common_tags
}

resource "oci_core_route_table" "public" {
  compartment_id = local.compartment_id
  vcn_id         = oci_core_vcn.lamarin.id
  display_name   = "lamarin-public-rt"
  freeform_tags  = local.common_tags

  route_rules {
    description       = "Default outbound internet via IGW (Always Free, avoids paid NAT Gateway)"
    destination       = "0.0.0.0/0"
    destination_type  = "CIDR_BLOCK"
    network_entity_id = oci_core_internet_gateway.lamarin.id
  }
}

# Ports 80, 443, and 5432 are intentionally NOT exposed to 0.0.0.0/0.
# Public web traffic enters solely via outbound Cloudflare Tunnel (cloudflared).
# Admin, DB, and Studio traffic enters via Tailscale / OCI Bastion.
resource "oci_core_security_list" "lamarin" {
  compartment_id = local.compartment_id
  vcn_id         = oci_core_vcn.lamarin.id
  display_name   = "lamarin-sec-list"
  freeform_tags  = local.common_tags

  egress_security_rules {
    description = "Allow all outbound (Docker Hub/GHCR, cloudflared, Tailscale, Brevo, Gemini, OCI Object Storage)"
    destination = "0.0.0.0/0"
    protocol    = "all"
  }

  ingress_security_rules {
    description = "Allow internal VCN communication (ARM <-> AMD Monitor)"
    protocol    = "all"
    source      = "10.0.0.0/16"
  }

  ingress_security_rules {
    description = "ICMP Path MTU discovery (Fragmentation Needed)"
    protocol    = "1"
    source      = "0.0.0.0/0"
    icmp_options {
      type = 3
      code = 4
    }
  }

  ingress_security_rules {
    description = "ICMP Destination Unreachable inside VCN"
    protocol    = "1"
    source      = "10.0.0.0/16"
    icmp_options {
      type = 3
    }
  }

  dynamic "ingress_security_rules" {
    for_each = var.allow_tailscale_direct_udp ? [1] : []
    content {
      description = "Tailscale WireGuard direct UDP"
      protocol    = "17"
      source      = "0.0.0.0/0"
      udp_options {
        min = 41641
        max = 41641
      }
    }
  }

  dynamic "ingress_security_rules" {
    for_each = var.admin_ssh_cidr != null && var.admin_ssh_cidr != "" ? [var.admin_ssh_cidr] : []
    content {
      description = "Optional restricted emergency SSH from owner IP"
      protocol    = "6"
      source      = ingress_security_rules.value
      tcp_options {
        min = 22
        max = 22
      }
    }
  }
}

resource "oci_core_subnet" "public" {
  compartment_id             = local.compartment_id
  vcn_id                     = oci_core_vcn.lamarin.id
  cidr_block                 = "10.0.1.0/24"
  display_name               = "lamarin-public-subnet"
  dns_label                  = "public"
  route_table_id             = oci_core_route_table.public.id
  security_list_ids          = [oci_core_security_list.lamarin.id]
  prohibit_public_ip_on_vnic = false
  freeform_tags              = local.common_tags
}
