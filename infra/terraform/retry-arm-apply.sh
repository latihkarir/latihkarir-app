#!/usr/bin/env bash
# Retry provisioning OCI Always Free compute instances:
# Phase A: Provision ARM VM (arm_main) + ARM alarms first (never blocked by AMD Micro capacity).
# Phase B: Provision AMD Micro monitoring node (amd_monitor[0]) + remaining resources.
#
# Modes:
#   SINGLE_SHOT=0 (default): interactive loop sleeping SLEEP_SECONDS between rounds.
#   SINGLE_SHOT=1 (cron):    run 1 round across all ADs, log 1 concise line per capacity error,
#                            create .provisioned on success or .paused-error on non-capacity error.
set -euo pipefail

export PATH="${HOME}/.local/bin:/usr/local/bin:/usr/bin:/bin:${PATH}"

SLEEP_SECONDS="${SLEEP_SECONDS:-90}"
MAX_ROUNDS="${MAX_ROUNDS:-0}" # 0 = infinite until Ctrl+C or success
SINGLE_SHOT="${SINGLE_SHOT:-0}"
ROUND=0

if [ "$SINGLE_SHOT" = "1" ]; then
  MAX_ROUNDS=1
fi

if [ ! -f "terraform.tfvars" ]; then
  echo "Error: terraform.tfvars not found in $(pwd)" >&2
  exit 1
fi

if [ -f ".provisioned" ]; then
  exit 0
fi

if [ "$SINGLE_SHOT" = "1" ] && [ -f ".paused-error" ]; then
  exit 0
fi

notify_optional() {
  local message="$1"
  if [ -n "${TELEGRAM_BOT_TOKEN:-}" ] && [ -n "${TELEGRAM_CHAT_ID:-}" ]; then
    curl -fsS -m 10 \
      -X POST "https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage" \
      -d "chat_id=${TELEGRAM_CHAT_ID}" \
      --data-urlencode "text=${message}" >/dev/null 2>&1 || true
  fi
}

# Avoids echo | grep -q under set -o pipefail (which can SIGPIPE on large Terraform output).
is_capacity_error() {
  local text="$1"
  grep -iE "Out of host capacity|Out of capacity|TooManyRequests|InternalError|LimitExceeded|502 Bad Gateway|503 Service Unavailable|504 Gateway Timeout" >/dev/null <<<"$text"
}

extract_error_summary() {
  local text="$1"
  local line
  line=$(grep -m 1 -E "Error:" <<<"$text" | tr '\r\n' ' ' | sed -E 's/^[[:space:]│]+//; s/[[:space:]]+$//' || true)
  if [ -z "$line" ]; then
    line="unknown error (see last-error.log)"
  fi
  printf '%s' "${line:0:220}"
}

state_has() {
  local addr="$1"
  grep -xF "$addr" >/dev/null <<<"$STATE_LIST"
}

STATE_LIST="$(terraform state list 2>/dev/null || true)"

if ! state_has "oci_core_subnet.public"; then
  echo "[$(date -Iseconds)] Step 1: Ensuring base network, storage, and Cloudflare resources exist..."
  terraform apply -input=false -no-color \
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
    -target=cloudflare_zero_trust_access_application.grafana \
    -auto-approve
  STATE_LIST="$(terraform state list 2>/dev/null || true)"
elif [ "$SINGLE_SHOT" != "1" ]; then
  echo "Step 1: Base network/storage/Cloudflare already in state; skipping targeted apply."
fi

ADS_SHOW="$(terraform state show -no-color data.oci_identity_availability_domains.ads 2>/dev/null || true)"
AD_COUNT="$(grep -cE '^\s*name\s*=' <<<"$ADS_SHOW" || true)"
if [ -z "$AD_COUNT" ] || [ "$AD_COUNT" -lt 1 ]; then
  AD_COUNT=1
fi

if [ "$SINGLE_SHOT" != "1" ]; then
  echo "Detected $AD_COUNT Availability Domain(s) in current OCI region."
  echo "Step 2: Provisioning ARM VM (arm_main) first..."
fi

while ! state_has "oci_core_instance.arm_main"; do
  ROUND=$((ROUND + 1))
  for ((AD_IDX = 0; AD_IDX < AD_COUNT; AD_IDX++)); do
    [ "$SINGLE_SHOT" != "1" ] && echo "[$(date -Iseconds)] ARM Round $ROUND - trying AD index $AD_IDX..."
    set +e
    OUTPUT="$(terraform apply \
      -input=false \
      -no-color \
      -refresh=false \
      -target=oci_core_instance.arm_main \
      -target=oci_monitoring_alarm.arm_high_cpu \
      -target=oci_monitoring_alarm.arm_instance_absent \
      -var="arm_availability_domain_index=$AD_IDX" \
      -auto-approve 2>&1)"
    STATUS=$?
    set -e

    if [ "$STATUS" -eq 0 ]; then
      printf '%s\n' "$OUTPUT" >> provisioned.log
      echo "[$(date -Iseconds)] ARM VM (arm_main) + alarms provisioned successfully!"
      notify_optional "[OCI] ARM VM (arm_main) berhasil dibuat di AD index ${AD_IDX}!"
      STATE_LIST="$(terraform state list 2>/dev/null || true)"
      break 2
    fi

    if is_capacity_error "$OUTPUT"; then
      SUMMARY="$(extract_error_summary "$OUTPUT")"
      echo "[$(date -Iseconds)] ARM AD=${AD_IDX} capacity/transient: ${SUMMARY}"
      if [ "$SINGLE_SHOT" != "1" ]; then
        printf '%s\n' "$OUTPUT"
      fi
    else
      SUMMARY="$(extract_error_summary "$OUTPUT")"
      printf '[%s] ARM AD=%d non-capacity error (exit=%d):\n%s\n' "$(date -Iseconds)" "$AD_IDX" "$STATUS" "$OUTPUT" > last-error.log
      echo "[$(date -Iseconds)] ARM AD=${AD_IDX} NON-CAPACITY ERROR (exit=${STATUS}): ${SUMMARY}" >&2
      if [ "$SINGLE_SHOT" = "1" ]; then
        touch .paused-error
      fi
      notify_optional "[OCI] Retry ARM VM berhenti karena error non-kapasitas: ${SUMMARY}"
      exit "$STATUS"
    fi
  done

  if [ "$MAX_ROUNDS" -gt 0 ] && [ "$ROUND" -ge "$MAX_ROUNDS" ]; then
    if [ "$SINGLE_SHOT" = "1" ]; then
      exit 0
    fi
    echo "Reached MAX_ROUNDS=$MAX_ROUNDS without ARM capacity." >&2
    exit 1
  fi

  echo "Sleeping ${SLEEP_SECONDS}s before next ARM attempt..."
  sleep "$SLEEP_SECONDS"
done

[ "$SINGLE_SHOT" != "1" ] && echo "Step 3: Provisioning AMD Monitor (amd_monitor[0]) and syncing full state..."
ROUND=0
while true; do
  ROUND=$((ROUND + 1))
  for ((AD_IDX = 0; AD_IDX < AD_COUNT; AD_IDX++)); do
    [ "$SINGLE_SHOT" != "1" ] && echo "[$(date -Iseconds)] Full Apply Round $ROUND - trying AD index $AD_IDX..."
    set +e
    OUTPUT="$(terraform apply \
      -input=false \
      -no-color \
      -var="amd_availability_domain_index=$AD_IDX" \
      -auto-approve 2>&1)"
    STATUS=$?
    set -e

    if [ "$STATUS" -eq 0 ]; then
      printf '%s\n' "$OUTPUT" >> provisioned.log
      date -Iseconds > .provisioned
      echo "[$(date -Iseconds)] All OCI resources (ARM + AMD Monitor + Alarms) provisioned successfully!"
      notify_optional "[OCI] Semua resource OCI (ARM + AMD Monitor + Alarms) sudah berhasil dibuat! Cron otomatis berhenti."
      exit 0
    fi

    if is_capacity_error "$OUTPUT"; then
      SUMMARY="$(extract_error_summary "$OUTPUT")"
      echo "[$(date -Iseconds)] FULL AD=${AD_IDX} capacity/transient: ${SUMMARY}"
      if [ "$SINGLE_SHOT" != "1" ]; then
        printf '%s\n' "$OUTPUT"
      fi
    else
      SUMMARY="$(extract_error_summary "$OUTPUT")"
      printf '[%s] FULL AD=%d non-capacity error (exit=%d):\n%s\n' "$(date -Iseconds)" "$AD_IDX" "$STATUS" "$OUTPUT" > last-error.log
      echo "[$(date -Iseconds)] FULL AD=${AD_IDX} NON-CAPACITY ERROR (exit=${STATUS}): ${SUMMARY}" >&2
      if [ "$SINGLE_SHOT" = "1" ]; then
        touch .paused-error
      fi
      notify_optional "[OCI] Retry AMD/Full apply berhenti karena error non-kapasitas: ${SUMMARY}"
      exit "$STATUS"
    fi
  done

  if [ "$MAX_ROUNDS" -gt 0 ] && [ "$ROUND" -ge "$MAX_ROUNDS" ]; then
    if [ "$SINGLE_SHOT" = "1" ]; then
      exit 0
    fi
    echo "ARM VM is UP, but AMD Micro hit MAX_ROUNDS=$MAX_ROUNDS (Out of host capacity)." >&2
    exit 2
  fi

  echo "Sleeping ${SLEEP_SECONDS}s before next AMD Micro attempt..."
  sleep "$SLEEP_SECONDS"
done
