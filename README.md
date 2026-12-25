<div align="center">
<p>English | <a href="README.zh-CN.md">简体中文</a></p>
</div>

# ohos-python.com website

The ohos-python.com home page, CPython downloads, PyPI ports catalog, and PEP 503 Simple index are built with a single Vue Vapor + Vite+ project.

## Pages

- [Home](https://ohos-python.com/)
- [Download Python](https://ohos-python.com/download/)
- [PyPI ports](https://ohos-python.com/ohos-pypi-ports/)
- [Simple index](https://ohos-python.com/pypi/simple/)

Top-level pages use static multi-page entry points with Vue interactions inside each page, rather than a top-level SPA. Release and package data are generated as snapshots at build time, so browsers only read same-origin data. Package payloads are linked from the generated Simple pages and are not stored in this repository.

The interface defaults to English and automatically uses Simplified Chinese for Chinese browsers. Language and light/dark theme can also be selected manually. Brand resources come from [ohos-python/artwork](https://github.com/ohos-python/artwork).

## Local development

Node.js 24 and the pnpm version specified in `package.json` are required. Install dependencies and generate the release and package snapshots before starting the development server:

```sh
pnpm install --frozen-lockfile
pnpm run sync
pnpm run dev
```

Generated snapshots and package indexes are ignored and must not be committed. See the maintenance guide for individual synchronization commands and cache behavior.

## Verification

```sh
pnpm run check
pnpm test
pnpm run build
pnpm run test:e2e
```

Before running browser tests for the first time, install Chromium:

```sh
pnpm exec playwright install --with-deps --only-shell chromium
```

## Documentation

- [Maintenance guide](docs/MAINTAINING.md): project structure, data synchronization, builds, complete verification, deployment workflows, and CDN policies.
