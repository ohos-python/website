#!/usr/bin/env bash
set -euo pipefail

: "${OSS_ENDPOINT:?OSS_ENDPOINT is required}"
: "${OSS_REGION:?OSS_REGION is required}"
: "${OSS_AK:?OSS_AK is required}"
: "${OSS_SK:?OSS_SK is required}"
: "${CERTBOT_TOKEN:?CERTBOT_TOKEN is required}"

bucket="${OSS_BUCKET:-ohos-python}"
action="${1:?Usage: acme-oss-hook.sh auth|cleanup}"
challenge_root="/var/www/ohos-python-website/.well-known/acme-challenge"
challenge_file="$challenge_root/$CERTBOT_TOKEN"
object="oss://$bucket/.well-known/acme-challenge/$CERTBOT_TOKEN"

if [[ "$action" == "auth" ]]; then
  : "${CERTBOT_VALIDATION:?CERTBOT_VALIDATION is required}"
  mkdir -p "$challenge_root"
  printf '%s' "$CERTBOT_VALIDATION" > "$challenge_file"
  ossutil cp -f "$challenge_file" "$object" \
    --content-type text/plain --content-disposition inline --cache-control no-cache \
    -e "$OSS_ENDPOINT" -i "$OSS_AK" -k "$OSS_SK" --region "$OSS_REGION"
elif [[ "$action" == "cleanup" ]]; then
  ossutil rm -f "$object" \
    -e "$OSS_ENDPOINT" -i "$OSS_AK" -k "$OSS_SK" --region "$OSS_REGION" || true
  rm -f "$challenge_file"
else
  echo "Unknown action: $action" >&2
  exit 1
fi
