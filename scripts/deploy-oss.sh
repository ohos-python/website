#!/usr/bin/env bash
set -euo pipefail

: "${OSS_ENDPOINT:?OSS_ENDPOINT is required}"
: "${OSS_REGION:?OSS_REGION is required}"
: "${OSS_AK:?OSS_AK is required}"
: "${OSS_SK:?OSS_SK is required}"

bucket="${OSS_BUCKET:-ohos-python}"
cache_mutable="public,max-age=600"
cache_stable="public,max-age=3600"
cache_immutable="public,max-age=31536000,immutable"
deployment_cache="${DEPLOY_CACHE:-.cache/deploy}"
oss_auth=(-e "$OSS_ENDPOINT" -i "$OSS_AK" -k "$OSS_SK" --region "$OSS_REGION")
sync_flags=(--job 16 --no-progress --content-disposition inline)
for command in ossutil aliyun; do
  command -v "$command" >/dev/null
done

node scripts/prepare-deploy.mjs dist "$deployment_cache"
strategy=$(<"$deployment_cache/strategy.txt")

upload_file() {
  local file="$1"
  local cache_control="$2"
  ossutil cp -f "dist/$file" "oss://$bucket/$file" \
    "${sync_flags[@]}" --cache-control "$cache_control" "${oss_auth[@]}"
}

if [[ "${FORCE_UPLOAD:-false}" == "true" || "$strategy" == "full" ]]; then
  upload_file index.html "$cache_stable"
  for file in robots.txt sitemap.xml logo.svg logo-dark.svg github-mark.svg github-mark-white.svg .nojekyll; do
    upload_file "$file" "$cache_stable"
  done
  for directory in download ohos-pypi-ports pypi; do
    ossutil sync "dist/$directory/" "oss://$bucket/$directory/" -f --delete \
      "${sync_flags[@]}" --cache-control "$cache_mutable" "${oss_auth[@]}"
  done
  upload_file download/index.html "$cache_stable"
  upload_file ohos-pypi-ports/index.html "$cache_stable"
  ossutil sync dist/assets/ "oss://$bucket/assets/" -f \
    "${sync_flags[@]}" --cache-control "$cache_immutable" "${oss_auth[@]}"
else
  while IFS= read -r file; do
    [[ -z "$file" ]] && continue
    cache_control="$cache_mutable"
    case "$file" in
      assets/*) cache_control="$cache_immutable" ;;
      index.html | download/index.html | ohos-pypi-ports/index.html | robots.txt | sitemap.xml | logo.svg | logo-dark.svg | github-mark.svg | github-mark-white.svg | .nojekyll)
        cache_control="$cache_stable"
        ;;
    esac
    upload_file "$file" "$cache_control"
  done <"$deployment_cache/upload.txt"
  while IFS= read -r file; do
    [[ -z "$file" || "$file" == assets/* ]] && continue
    ossutil rm "oss://$bucket/$file" -f "${oss_auth[@]}"
  done <"$deployment_cache/remove.txt"
fi

if [[ "${REFRESH_ENTRY_URLS:-false}" == "true" ]]; then
  if [[ "${FORCE_UPLOAD:-false}" == "true" ]]; then
    entry_urls=$'https://ohos-python.com/\nhttps://ohos-python.com/download/\nhttps://ohos-python.com/ohos-pypi-ports/\nhttps://ohos-python.com/pypi/simple/\nhttps://ohos-python.com/pypi/packages.json\nhttps://ohos-python.com/download/releases.json'
  else
    entry_urls=$(<"$deployment_cache/refresh.txt")
  fi
  if [[ -n "$entry_urls" ]]; then
    aliyun cdn RefreshObjectCaches --region "$OSS_REGION" \
      --access-key-id "$OSS_AK" --access-key-secret "$OSS_SK" \
      --ObjectPath "$entry_urls" --ObjectType File
  fi
fi

mv "$deployment_cache/manifest.next.json" "$deployment_cache/manifest.json"
