# ==============================================================================
# Zone TLS & Security Settings
# ==============================================================================

resource "cloudflare_zone_setting" "ssl_strict" {
  zone_id    = var.cloudflare_zone_id
  setting_id = "ssl"
  value      = "strict"
}

resource "cloudflare_zone_setting" "min_tls_version" {
  zone_id    = var.cloudflare_zone_id
  setting_id = "min_tls_version"
  value      = "1.2"
}

resource "cloudflare_zone_setting" "always_use_https" {
  zone_id    = var.cloudflare_zone_id
  setting_id = "always_use_https"
  value      = "on"
}

# ==============================================================================
# Cloudflare Tunnel (Remotely Managed)
# ==============================================================================

resource "random_bytes" "tunnel_secret" {
  length = 32
}

resource "cloudflare_zero_trust_tunnel_cloudflared" "lamarin" {
  account_id    = var.cloudflare_account_id
  name          = "lamarin-oci-arm"
  config_src    = "cloudflare"
  tunnel_secret = random_bytes.tunnel_secret.base64
}

data "cloudflare_zero_trust_tunnel_cloudflared_token" "lamarin" {
  account_id = var.cloudflare_account_id
  tunnel_id  = cloudflare_zero_trust_tunnel_cloudflared.lamarin.id
}

resource "cloudflare_zero_trust_tunnel_cloudflared_config" "lamarin" {
  account_id = var.cloudflare_account_id
  tunnel_id  = cloudflare_zero_trust_tunnel_cloudflared.lamarin.id

  config = {
    ingress = concat(
      [
        {
          hostname = local.prod_fqdn
          service  = "http://127.0.0.1:80"
        },
        {
          hostname = local.prod_supabase_fqdn
          service  = "http://127.0.0.1:80"
        },
        {
          hostname = local.staging_fqdn
          service  = "http://127.0.0.1:80"
        },
        {
          hostname = local.staging_supabase_fqdn
          service  = "http://127.0.0.1:80"
        }
      ],
      length(local.grafana_allowed_emails) > 0 ? [
        {
          hostname = local.grafana_fqdn
          service  = "http://127.0.0.1:3002"
        }
      ] : [],
      [
        {
          service = "http_status:404"
        }
      ]
    )
  }
}

# ==============================================================================
# DNS Records (Proxied CNAME -> Cloudflare Tunnel)
# ==============================================================================

locals {
  tunnel_dns_records = toset(concat(
    [
      var.prod_subdomain,
      var.prod_supabase_subdomain,
      var.staging_subdomain,
      var.staging_supabase_subdomain,
    ],
    length(local.grafana_allowed_emails) > 0 ? [var.grafana_subdomain] : []
  ))
}

resource "cloudflare_dns_record" "tunnel" {
  for_each = local.tunnel_dns_records

  zone_id = var.cloudflare_zone_id
  name    = each.value == "@" ? var.domain_name : "${each.value}.${var.domain_name}"
  type    = "CNAME"
  content = "${cloudflare_zero_trust_tunnel_cloudflared.lamarin.id}.cfargotunnel.com"
  proxied = true
  ttl     = 1
  comment = "Managed by Terraform: routes to OCI ARM VM via Cloudflare Tunnel"
}

# ==============================================================================
# Cloudflare Zero Trust Access (Staging Gate + Webhook/Revalidate Bypass)
# ==============================================================================

resource "cloudflare_zero_trust_access_application" "staging" {
  count = length(var.cloudflare_access_allowed_emails) > 0 ? 1 : 0

  account_id                = var.cloudflare_account_id
  name                      = "LamarIn Staging"
  domain                    = local.staging_fqdn
  type                      = "self_hosted"
  session_duration          = "24h"
  app_launcher_visible      = true
  auto_redirect_to_identity = length(var.cloudflare_access_allowed_idp_ids) == 1
  allowed_idps              = length(var.cloudflare_access_allowed_idp_ids) > 0 ? var.cloudflare_access_allowed_idp_ids : null

  policies = [
    {
      name       = "Allow Owner Emails"
      decision   = "allow"
      precedence = 1
      include = [
        for email in var.cloudflare_access_allowed_emails : {
          email = {
            email = email
          }
        }
      ]
    }
  ]
}

resource "cloudflare_zero_trust_access_application" "staging_bypass_midtrans" {
  count = length(var.cloudflare_access_allowed_emails) > 0 ? 1 : 0

  account_id       = var.cloudflare_account_id
  name             = "LamarIn Staging - Midtrans Webhook Bypass"
  domain           = "${local.staging_fqdn}/api/webhooks/midtrans"
  type             = "self_hosted"
  session_duration = "24h"

  policies = [
    {
      name       = "Bypass Midtrans Webhook (verified by signature)"
      decision   = "bypass"
      precedence = 1
      include    = [{ everyone = {} }]
    }
  ]
}

resource "cloudflare_zero_trust_access_application" "staging_bypass_revalidate" {
  count = length(var.cloudflare_access_allowed_emails) > 0 ? 1 : 0

  account_id       = var.cloudflare_account_id
  name             = "LamarIn Staging - Revalidate Webhook Bypass"
  domain           = "${local.staging_fqdn}/api/internal/revalidate"
  type             = "self_hosted"
  session_duration = "24h"

  policies = [
    {
      name       = "Bypass Internal Revalidate (verified by HMAC)"
      decision   = "bypass"
      precedence = 1
      include    = [{ everyone = {} }]
    }
  ]
}

resource "cloudflare_zero_trust_access_service_token" "grafana_mcp" {
  count = length(local.grafana_allowed_emails) > 0 ? 1 : 0

  account_id = var.cloudflare_account_id
  name       = "LamarIn Grafana MCP"
  duration   = "8760h"
}

resource "cloudflare_zero_trust_access_application" "grafana" {
  count = length(local.grafana_allowed_emails) > 0 ? 1 : 0

  account_id                = var.cloudflare_account_id
  name                      = "LamarIn Grafana"
  domain                    = local.grafana_fqdn
  type                      = "self_hosted"
  session_duration          = "24h"
  app_launcher_visible      = true
  auto_redirect_to_identity = length(var.cloudflare_access_allowed_idp_ids) == 1
  allowed_idps              = length(var.cloudflare_access_allowed_idp_ids) > 0 ? var.cloudflare_access_allowed_idp_ids : null

  policies = [
    {
      name       = "Allow Grafana Viewer/Admin Emails"
      decision   = "allow"
      precedence = 1
      include = [
        for email in local.grafana_allowed_emails : {
          email = {
            email = email
          }
        }
      ]
    },
    {
      name       = "Allow Grafana MCP Service Token"
      decision   = "non_identity"
      precedence = 2
      include = [
        {
          service_token = {
            token_id = cloudflare_zero_trust_access_service_token.grafana_mcp[0].id
          }
        }
      ]
    }
  ]
}
