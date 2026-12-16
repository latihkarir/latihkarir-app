data "oci_objectstorage_namespace" "this" {
  compartment_id = local.compartment_id
}

resource "oci_objectstorage_bucket" "prod_files" {
  compartment_id        = local.compartment_id
  namespace             = data.oci_objectstorage_namespace.this.namespace
  name                  = "lamarin-prod-files"
  access_type           = "NoPublicAccess"
  storage_tier          = "Standard"
  auto_tiering          = "Disabled"
  versioning            = "Disabled"
  object_events_enabled = false
  freeform_tags         = merge(local.common_tags, { "Environment" = "production" })
}

resource "oci_objectstorage_bucket" "staging_files" {
  compartment_id        = local.compartment_id
  namespace             = data.oci_objectstorage_namespace.this.namespace
  name                  = "lamarin-staging-files"
  access_type           = "NoPublicAccess"
  storage_tier          = "Standard"
  auto_tiering          = "Disabled"
  versioning            = "Disabled"
  object_events_enabled = false
  freeform_tags         = merge(local.common_tags, { "Environment" = "staging" })
}
