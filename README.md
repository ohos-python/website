<div align="center">
<p>English | <a href="README.zh-CN.md">简体中文</a></p>
</div>

# ohos-python.com website

The ohos-python home page, CPython downloads, package catalog, and PEP 503 Simple index are built with Vue Vapor and Vite+.

## Pages

- [Home](https://ohos-python.com/)
- [Download Python](https://ohos-python.com/download/)
- [Package catalog](https://ohos-python.com/ohos-pypi-ports/)
- [Simple index](https://ohos-python.com/pypi/simple/)

The interface supports English and Simplified Chinese, light and dark themes, static reading without JavaScript, and interactive search and installation commands after hydration. Brand resources come from [ohos-python/artwork](https://github.com/ohos-python/artwork).

## Python package index

The index follows [PEP 503](https://peps.python.org/pep-0503/). Its root lists every project in the [CNB registry](https://cnb.cool/OpenHarmonyPCDeveloper/pypi). Each normalized project URL, such as `/pypi/simple/unicodedata2/`, lists the available files with their SHA-256 fragments and compatible metadata. File URLs point directly to CNB, so pip does not download package payloads through the website.

Use this index as an extra source alongside PyPI or your preferred mirror. Keep the main index enabled so packages outside this collection remain available.

```sh
pip install --index-url https://pypi.org/simple \
    --extra-index-url https://ohos-python.com/pypi/simple \
    --prefer-binary <package>
```

The CNB API does not expose a Simple root listing. `scripts/sync-pypi.mjs` therefore reads and validates its paginated inventory, then mirrors each project's Simple metadata. Unchanged project responses are cached under `.cache/pypi/`; generated files under `public/pypi/` are ignored.

## Local development

Node.js 24 and the pnpm version in `package.json` are required.

```sh
pnpm install --frozen-lockfile
pnpm run sync
pnpm run dev
```

`pnpm run sync` downloads CPython and uv release metadata from GitHub, followed by the CNB package inventory and Simple pages. Run `pnpm run sync-releases` or `pnpm run sync-pypi` independently when needed.

## Verification

```sh
pnpm run check
pnpm test
pnpm run build
pnpm exec playwright install --with-deps --only-shell chromium
pnpm run test:e2e
```

The build writes the complete site to `dist/`, ready for nginx or another static web server. Configure directory index resolution so `/pypi/simple/<project>/` resolves to each generated `index.html`; no server-side application is required.

## OSS deployment

`.github/workflows/deploy-oss.yml` publishes the site to the `ohos-python` bucket in `cn-hongkong` after changes on `main`, hourly at minute 17 UTC, and during a full metadata sync at 03:47 UTC. Incremental runs reuse the cached project responses from earlier workflow runs; the daily run fetches every project's metadata again. Manual runs can also force a full sync or reapply object headers.

Core HTML pages and stable root resources use `Cache-Control: public,max-age=3600`; JSON and Simple indexes use `public,max-age=600`; hashed assets use a one-year immutable cache. Uploads compare content checksums to skip unchanged objects. Deployments use the CDN's `File` mode to refresh only core URLs whose content changed, including scheduled updates; unchanged deployments do not refresh the CDN. Forced uploads can refresh all six core URLs to migrate cache headers. `.github/workflows/refresh-cdn.yml` provides a manually triggered `Directory` refresh for cache incidents. Configure `OSS_ENDPOINT`, `OSS_AK`, and `OSS_SK` as repository secrets, and `OSS_REGION` and `OSS_BUCKET` as repository variables. `scripts/deploy-oss.sh` performs the same upload for a verified local build.
