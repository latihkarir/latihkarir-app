terraform {
  required_version = ">= 1.8.0"

  required_providers {
    oci = {
      source  = "oracle/oci"
      version = "~> 6.0"
    }
    cloudflare = {
      source  = "cloudflare/cloudflare"
      version = "~> 5.0"
    }
    random = {
      source  = "hashicorp/random"
      version = "~> 3.6"
    }
  }
}

provider "oci" {
  region              = var.oci_region
  config_file_profile = var.oci_user_ocid == null ? var.oci_config_file_profile : null
  tenancy_ocid        = var.oci_user_ocid != null ? var.oci_tenancy_ocid : null
  user_ocid           = var.oci_user_ocid
  fingerprint         = var.oci_fingerprint
  private_key_path    = var.oci_private_key_path
}

provider "cloudflare" {
  api_token = var.cloudflare_api_token
}
