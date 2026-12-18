# ==============================================================================
# OCI Authentication & Tenancy
# ==============================================================================

variable "oci_region" {
  type        = string
  description = "OCI region identifier (home region for Always Free A1/E2)."
  default     = "ap-singapore-1"
}

variable "oci_config_file_profile" {
  type        = string
  description = "Profile name in ~/.oci/config when oci_user_ocid is omitted."
  default     = "DEFAULT"
}

variable "oci_tenancy_ocid" {
  type        = string
  description = "OCI Tenancy OCID."
}

variable "oci_compartment_ocid" {
  type        = string
  description = "OCI Compartment OCID (defaults to oci_tenancy_ocid if null)."
  default     = null
}

variable "oci_user_ocid" {
  type        = string
  description = "Optional OCI User OCID (leave null to authenticate via ~/.oci/config)."
  default     = null
}

variable "oci_fingerprint" {
  type        = string
  description = "Optional OCI API key fingerprint (leave null when using ~/.oci/config)."
  default     = null
}

variable "oci_private_key_path" {
  type        = string
  description = "Optional path to OCI API private key PEM (leave null when using ~/.oci/config)."
  default     = null
}

# ==============================================================================
# OCI Compute (Always Free Pool: 200 GB total boot volume)
# ==============================================================================

variable "ssh_public_key" {
  type        = string
  description = "OpenSSH public key injected into both VMs (~/.ssh/*.pub)."
}

variable "admin_ssh_cidr" {
  type        = string
  description = "Optional CIDR allowed for emergency SSH port 22 (e.g. your home IP x.x.x.x/32). Leave null to keep port 22 closed to the internet and use Tailscale / OCI Bastion."
  default     = null
}

variable "allow_tailscale_direct_udp" {
  type        = bool
  description = "Allow inbound UDP 41641 for direct Tailscale WireGuard peer-to-peer connections."
  default     = true
}

variable "arm_availability_domain_index" {
  type        = number
  description = "0-based Availability Domain index for VM.Standard.A1.Flex (0=AD-1, 1=AD-2, 2=AD-3). Change when retrying Out of host capacity."
  default     = 0

  validation {
    condition     = var.arm_availability_domain_index >= 0 && var.arm_availability_domain_index <= 2
    error_message = "arm_availability_domain_index must be 0, 1, or 2."
  }
}

variable "arm_fault_domain" {
  type        = string
  description = "Optional Fault Domain (e.g. FAULT-DOMAIN-1, FAULT-DOMAIN-2, FAULT-DOMAIN-3). Leave null to let OCI choose automatically."
  default     = null
}

variable "arm_ocpus" {
  type        = number
  description = "OCPUs for VM.Standard.A1.Flex (Always Free max 4 across tenancy; plan allocates 2)."
  default     = 2
}

variable "arm_memory_gb" {
  type        = number
  description = "RAM in GB for VM.Standard.A1.Flex (Always Free max 24 across tenancy; plan allocates 12)."
  default     = 12
}

variable "arm_boot_volume_gb" {
  type        = number
  description = "Boot volume size in GB for ARM VM (153 + 47 AMD = 200 GB Always Free max)."
  default     = 153
}

variable "enable_amd_monitor" {
  type        = bool
  description = "Provision VM.Standard.E2.1.Micro #1 external monitoring node."
  default     = true
}

variable "amd_availability_domain_index" {
  type        = number
  description = "0-based Availability Domain index for VM.Standard.E2.1.Micro."
  default     = 0

  validation {
    condition     = var.amd_availability_domain_index >= 0 && var.amd_availability_domain_index <= 2
    error_message = "amd_availability_domain_index must be 0, 1, or 2."
  }
}

variable "amd_boot_volume_gb" {
  type        = number
  description = "Boot volume size in GB for AMD Micro (47 uses default image size ~46.6 GB; >=50 passes explicit size)."
  default     = 47
}

variable "tailscale_auth_key" {
  type        = string
  description = "Optional reusable/ephemeral Tailscale auth key to auto-join VMs during cloud-init."
  default     = null
  sensitive   = true
}

# ==============================================================================
# OCI Monitoring & Notifications
# ==============================================================================

variable "oci_notification_protocol" {
  type        = string
  description = "OCI ONS subscription protocol when oci_notification_endpoint is set (EMAIL or CUSTOM_HTTPS)."
  default     = "EMAIL"

  validation {
    condition     = contains(["EMAIL", "CUSTOM_HTTPS"], var.oci_notification_protocol)
    error_message = "oci_notification_protocol must be EMAIL or CUSTOM_HTTPS."
  }
}

variable "oci_notification_endpoint" {
  type        = string
  description = "Optional email address or HTTPS webhook URL for OCI Monitoring alarm notifications."
  default     = null
}

# ==============================================================================
# Cloudflare DNS, Tunnel & Zero Trust Access
# ==============================================================================

variable "cloudflare_api_token" {
  type        = string
  description = "Cloudflare API Token with Zone/DNS/SSL/Tunnel/Access edit permissions."
  sensitive   = true
}

variable "cloudflare_account_id" {
  type        = string
  description = "Cloudflare Account ID."
}

variable "cloudflare_zone_id" {
  type        = string
  description = "Cloudflare Zone ID for your .my.id domain."
}

variable "domain_name" {
  type        = string
  description = "Root domain managed in Cloudflare (e.g. lamarin.my.id)."
}

variable "prod_subdomain" {
  type        = string
  description = "Subdomain label for production web app (use '@' if apex, or 'lamarin' for lamarin.<domain>)."
  default     = "lamarin"
}

variable "prod_supabase_subdomain" {
  type        = string
  description = "Subdomain label for production Self-Hosted Supabase Kong gateway."
  default     = "supabase"
}

variable "staging_subdomain" {
  type        = string
  description = "Subdomain label for staging web app."
  default     = "staging"
}

variable "staging_supabase_subdomain" {
  type        = string
  description = "Subdomain label for staging Self-Hosted Supabase Kong gateway."
  default     = "supabase-staging"
}

variable "grafana_subdomain" {
  type        = string
  description = "Subdomain label for Grafana dashboard routed via Cloudflare Tunnel + Zero Trust Access."
  default     = "grafana"
}

variable "cloudflare_access_allowed_emails" {
  type        = list(string)
  description = "Email addresses allowed through Cloudflare Zero Trust Access on staging.<domain> (e.g. your Google email). Leave empty to skip creating Access applications for now."
  default     = []
}

variable "cloudflare_grafana_allowed_emails" {
  type        = list(string)
  description = "Optional separate email allowlist for grafana.<domain> Zero Trust Access. Falls back to cloudflare_access_allowed_emails when empty."
  default     = []
}

variable "cloudflare_access_allowed_idp_ids" {
  type        = list(string)
  description = "Optional Cloudflare Zero Trust Identity Provider UUIDs (e.g. Google IdP) for staging Access app."
  default     = []
}

locals {
  compartment_id = coalesce(var.oci_compartment_ocid, var.oci_tenancy_ocid)

  prod_fqdn              = var.prod_subdomain == "@" ? var.domain_name : "${var.prod_subdomain}.${var.domain_name}"
  prod_supabase_fqdn     = "${var.prod_supabase_subdomain}.${var.domain_name}"
  staging_fqdn           = "${var.staging_subdomain}.${var.domain_name}"
  staging_supabase_fqdn  = "${var.staging_supabase_subdomain}.${var.domain_name}"
  grafana_fqdn           = "${var.grafana_subdomain}.${var.domain_name}"
  grafana_allowed_emails = length(var.cloudflare_grafana_allowed_emails) > 0 ? var.cloudflare_grafana_allowed_emails : var.cloudflare_access_allowed_emails

  common_tags = {
    "Project"   = "LamarIn"
    "ManagedBy" = "Terraform"
  }
}
