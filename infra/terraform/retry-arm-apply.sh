#!/usr/bin/env bash
# Retry provisioning OCI Always Free compute instances:
# Phase A: Provision ARM VM (arm_main) + ARM alarms first (never blocked by AMD Micro capacity).
# Phase B: Provision AMD Micro monitoring node (amd_monitor[0]) + remaining resources.
set -euo pipefail

SLEEP_SECONDS="${SLEEP_SECONDS:-90}"
MAX_ROUNDS="${MAX_ROUNDS:-0}" # 0 = infinite until Ctrl+C or success
ROUND=0

if [ ! -f "terraform.tfvars" ]; then
  echo "Error: terraform.tfvars not found in $(pwd)" >&2
  exit 1
fi

if ! terraform state list 2>/dev/null | grep -q '^oci_core_subnet\.public$'; then
  echo "Step 1: Ensuring base network, storage, and Cloudflare resources exist..."
  terraform apply \
    -target=oci_core_vcn.lamarin \
    -target=oci_core_internet_gateway.lamarin \
    -target=oci_core_route_table.public \
    -target=oci_core_security_list.lamarin \
    -target=oci_core_subnet.public \
    -target=oci_objectstorage_bucket.prod_files \
    -target=oci_objectstorage_bucket.staging_files \
    -target=oci_ons_notification_topic.alerts \
    -target=oci_monitoring_alarm.object_storage_capacity \
    -target=cloudflare_zone_setting.ssl_strict \
    -target=cloudflare_zone_setting.min_tls_version \
    -target=cloudflare_zone_setting.always_use_https \
    -target=cloudflare_zero_trust_tunnel_cloudflared.lamarin \
    -target=cloudflare_zero_trust_tunnel_cloudflared_config.lamarin \
    -target=cloudflare_dns_record.tunnel \
    -target=cloudflare_zero_trust_access_application.staging \
    -target=cloudflare_zero_trust_access_application.staging_bypass_midtrans \
    -target=cloudflare_zero_trust_access_application.staging_bypass_revalidate \
    -target=cloudflare_zero_trust_access_service_token.grafana_mcp \
    -target=cloudflare_zero_trust_access_application.grafana \
    -auto-approve
else
  echo "Step 1: Base network/storage/Cloudflare already in state; skipping targeted apply."
fi

AD_COUNT=$(terraform state show data.oci_identity_availability_domains.ads 2>/dev/null | grep -cE '^\s*name\s*=' || true)
if [ -z "$AD_COUNT" ] || [ "$AD_COUNT" -lt 1 ]; then
  AD_COUNT=1
fi
echo "Detected $AD_COUNT Availability Domain(s) in current OCI region."

echo "Step 2: Provisioning ARM VM (arm_main) first..."
while ! terraform state list 2>/dev/null | grep -q '^oci_core_instance\.arm_main$'; do
  ROUND=$((ROUND + 1))
  for ((AD_IDX = 0; AD_IDX < AD_COUNT; AD_IDX++)); do
    echo "[$(date -Iseconds)] ARM Round $ROUND - trying AD index $AD_IDX..."
    set +e
    OUTPUT=$(terraform apply \
      -refresh=false \
      -target=oci_core_instance.arm_main \
      -target=oci_monitoring_alarm.arm_high_cpu \
      -target=oci_monitoring_alarm.arm_instance_absent \
      -var="arm_availability_domain_index=$AD_IDX" \
      -auto-approve 2>&1)
    STATUS=$?
    set -e
    echo "$OUTPUT"

    if [ "$STATUS" -eq 0 ]; then
      echo "ARM VM + alarms provisioned successfully!"
      break 2
    fi

    if echo "$OUTPUT" | grep -qiE "Out of host capacity|Out of capacity|TooManyRequests|InternalError|LimitExceeded"; then
      echo "ARM capacity/transient error on AD index $AD_IDX; continuing..."
    else
      echo "Non-capacity error encountered on ARM VM. Stopping." >&2
      exit "$STATUS"
    fi
  done

  if [ "$MAX_ROUNDS" -gt 0 ] && [ "$ROUND" -ge "$MAX_ROUNDS" ]; then
    echo "Reached MAX_ROUNDS=$MAX_ROUNDS without ARM capacity." >&2
    exit 1
  fi

  echo "Sleeping ${SLEEP_SECONDS}s before next ARM attempt..."
  sleep "$SLEEP_SECONDS"
done

echo "Step 3: Provisioning AMD Monitor (amd_monitor[0]) and syncing full state..."
while true; do
  ROUND=$((ROUND + 1))
  for ((AD_IDX = 0; AD_IDX < AD_COUNT; AD_IDX++)); do
    echo "[$(date -Iseconds)] Full Apply Round $ROUND - trying AD index $AD_IDX..."
    set +e
    OUTPUT=$(terraform apply \
      -var="amd_availability_domain_index=$AD_IDX" \
      -auto-approve 2>&1)
    STATUS=$?
    set -e
    echo "$OUTPUT"

    if [ "$STATUS" -eq 0 ]; then
      echo "All OCI resources (ARM + AMD Monitor + Alarms) provisioned successfully!"
      exit 0
    fi

    if echo "$OUTPUT" | grep -qiE "Out of host capacity|Out of capacity|TooManyRequests|InternalError|LimitExceeded"; then
      echo "AMD Micro capacity error on AD index $AD_IDX; continuing..."
    else
      echo "Non-capacity error encountered. Stopping." >&2
      exit "$STATUS"
    fi
  done

  if [ "$MAX_ROUNDS" -gt 0 ] && [ "$ROUND" -ge "$MAX_ROUNDS" ]; then
    echo "ARM VM is UP, but AMD Micro hit MAX_ROUNDS=$MAX_ROUNDS (Out of host capacity)." >&2
    exit 2
  fi

  echo "Sleeping ${SLEEP_SECONDS}s before next AMD Micro attempt..."
  sleep "$SLEEP_SECONDS"
done
