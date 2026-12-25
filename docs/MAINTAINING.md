<div align="center">
<p>English | <a href="MAINTAINING.zh-CN.md">简体中文</a></p>
</div>

# Maintenance guide

## Project structure

- `src/App.vue`: mounts the home page, download page, or PyPI ports catalog based on the current path.
- `src/HomePage.vue`: the home page, release summary, and links to downloads and ports.
- `src/DownloadPage.vue`: CPython binary and uv installation methods, release variants, and command copying.
- `src/PypiPage.vue`: snapshot catalog, package search, installation commands, and the pip/uv configuration guide.
- `src/releases.mjs`: reads the release snapshot deployed with the download page and falls back safely when it cannot be loaded.
- `src/install.mjs`: generates binary archive and uv installation commands with explicit archive filenames.
- `src/paths.mjs`: package index URLs, installation configuration, and project documentation links.
- `src/SiteHeader.vue` / `src/SiteFooter.vue`: shared branding, navigation, language, theme, and resource links.
- `src/i18n.mjs` / `src/preferences.mjs`: English and Simplified Chinese messages and persisted browser preferences.
- `scripts/sync-releases.mjs`: generates CPython and uv release snapshots from GitHub Releases.
- `scripts/sync-pypi.mjs`: generates the package snapshot and PEP 503 Simple indexes from the package registry.
- `scripts/static-pages.mjs`: generates readable static entry pages, canonical metadata, sitemap, and robots rules.
- `scripts/prepare-deploy.mjs` / `scripts/deploy-oss.sh`: content-hash deployment manifests, incremental uploads, and changed-URL refreshes.
- `scripts/acme-oss-hook.sh`: uploads and removes ACME HTTP-01 challenges during certificate issuance or renewal.

Top-level pages use static multi-page entry points with Vue interactions inside each page, not a top-level SPA. Static content remains readable without JavaScript; hydration adds search, selection, copying, themes, and localized navigation.

The interface defaults to English and automatically uses Simplified Chinese for Chinese browsers. Manual language and theme choices take precedence and are persisted. Brand resources come from `ohos-python/artwork`.

## Data and builds

### Release snapshots

`pnpm run sync-releases` reads CPython and uv release metadata from GitHub Releases and writes `public/download/releases.json`. The snapshot records the available archive filenames and download URLs; binaries are not stored in the website repository. The generated file is ignored rather than committed.

Run this command independently when only release metadata needs to be refreshed.

### Package snapshot and Simple index

`pnpm run sync-pypi` reads and validates the paginated registry inventory, then mirrors each project's Simple metadata. It preserves SHA-256 fragments and compatible package attributes while normalizing project paths according to PEP 503. Package payloads are linked directly from the generated project pages and are not uploaded with the website.

Unchanged project responses are cached under `.cache/pypi/`. Generated files under `public/pypi/` are ignored. Use `pnpm run sync-pypi -- --mode full` to fetch every project's metadata again instead of reusing unchanged responses.

The index is an additional source alongside PyPI or another primary mirror. Keep the primary index enabled so packages outside this collection remain available:

```sh
pip install --index-url https://pypi.org/simple \
    --extra-index-url https://ohos-python.com/pypi/simple \
    --prefer-binary <package>
```

### Static builds

The complete local setup is:

```sh
pnpm install --frozen-lockfile
pnpm run sync
pnpm run build
```

`pnpm run sync` updates release metadata before generating the package snapshot and Simple indexes. The build writes the complete site to `dist/`, ready for nginx or another static web server. Configure directory index resolution so `/pypi/simple/<project>/` resolves to the generated `index.html`; no server-side application is required.

## Verification

```sh
pnpm run check
pnpm test
pnpm run sync
pnpm run build
pnpm exec playwright install --with-deps --only-shell chromium
pnpm run test:e2e
```

Browser tests cover desktop and mobile layouts, language and theme preferences, downloads and clipboard actions, package search, configuration dialogs, Simple pages, and static reading without JavaScript. Against an existing preview server, set `PREVIEW_ORIGIN` before running `pnpm run test:e2e`.

## Deployment

- `.github/workflows/website-checks.yml` runs formatting and lint checks, unit tests, synchronization, a production build, and browser tests.
- `.github/workflows/deploy-oss.yml` publishes the `ohos-python` bucket in `cn-hongkong` after changes on `main`, hourly at minute 17 UTC, and during a full metadata synchronization at 03:47 UTC. Manual runs can force full metadata synchronization, reapply object headers, or disable entry-URL refreshes.
- Incremental runs restore project responses and deployment manifests from earlier `actions/cache` entries. A repository with no previous cache performs a full synchronization and upload before returning to incremental operation.
- `scripts/prepare-deploy.mjs` compares SHA-256 hashes and records changed and removed files. `scripts/deploy-oss.sh` uploads only those files in incremental mode and commits the new manifest only after upload and CDN refresh succeed. Hashed assets are never synchronized with `--delete`, and no deleting sync is run against the bucket root.
- Configure `OSS_ENDPOINT`, `OSS_AK`, and `OSS_SK` as repository secrets, and `OSS_REGION` and `OSS_BUCKET` as repository variables. `scripts/deploy-oss.sh` can also publish a verified local build with the same environment variables.
- `.github/workflows/refresh-cdn.yml` provides a separate, manually triggered `Directory` refresh for cache incidents. It is not part of routine deployment.

### Cache policy

| Scope                                      | TTL        |
| ------------------------------------------ | ---------- |
| Home, download, and catalog HTML           | 1 hour     |
| Stable root resources                      | 1 hour     |
| Release JSON, package JSON, Simple indexes | 10 minutes |
| Hashed assets                              | 1 year     |

Deployments use the CDN's `File` mode to refresh only core URLs whose content changed, including scheduled updates. Unchanged deployments do not refresh the CDN. Forced uploads can refresh all six core URLs to migrate cache headers. Other mutable resources update through natural cache expiration.

Manual `Directory` refreshes are reserved for cache configuration migrations, widespread incorrect content, or other cache incidents.
