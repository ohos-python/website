<div align="center">
<p><a href="MAINTAINING.md">English</a> | 简体中文</p>
</div>

# 维护指南

## 工程结构

- `src/App.vue`：根据当前路径挂载首页、下载页或 PyPI 移植包目录。
- `src/HomePage.vue`：主站、版本摘要以及下载和移植包入口。
- `src/DownloadPage.vue`：CPython 二进制包和 uv 安装方式、构建变体与命令复制。
- `src/PypiPage.vue`：快照目录、三方库搜索、安装命令和 pip/uv 配置指南。
- `src/releases.mjs`：读取随下载页部署的版本快照，加载失败时安全回退。
- `src/install.mjs`：生成二进制包和 uv 安装命令，并显式保留压缩包文件名。
- `src/paths.mjs`：软件包索引地址、安装配置和项目文档链接。
- `src/SiteHeader.vue` / `src/SiteFooter.vue`：共享品牌、导航、语言、主题和资源链接。
- `src/i18n.mjs` / `src/preferences.mjs`：英文与简体中文文案及浏览器偏好持久化。
- `scripts/sync-releases.mjs`：从 GitHub Releases 生成 CPython 和 uv 版本快照。
- `scripts/sync-pypi.mjs`：从软件包仓库生成包快照和 PEP 503 Simple 索引。
- `scripts/static-pages.mjs`：生成可静态阅读的入口页面、规范链接元数据、sitemap 和 robots 规则。
- `scripts/prepare-deploy.mjs` / `scripts/deploy-oss.sh`：内容哈希部署清单、增量上传和变化 URL 刷新。
- `scripts/acme-oss-hook.sh`：证书签发或续期时上传并清理 ACME HTTP-01 验证文件。

顶层页面采用静态多页入口和页面内 Vue 交互，不使用顶层 SPA。无 JavaScript 时仍可阅读静态内容，页面挂载后提供搜索、选择、复制、主题和本地化导航。

界面默认使用英语，中文浏览器自动显示简体中文。手动选择的语言和主题优先并持久化。品牌资源来自 `ohos-python/artwork`。

## 数据与构建

### 版本快照

`pnpm run sync-releases` 从 GitHub Releases 读取 CPython 和 uv 发布信息，生成 `public/download/releases.json`。快照记录可用的压缩包文件名和下载地址，二进制文件不存放在网站仓库。生成物忽略跟踪、不提交。

只需更新版本元数据时，可独立执行该命令。

### 软件包快照与 Simple 索引

`pnpm run sync-pypi` 读取并校验分页软件包清单，再同步各项目的 Simple 元数据。它按照 PEP 503 归一化项目路径，并保留 SHA-256 片段和兼容性属性。软件包文件由生成的项目页面直接链接，不随网站上传。

未变化的项目响应缓存在 `.cache/pypi/`；`public/pypi/` 下的生成文件忽略跟踪。执行 `pnpm run sync-pypi -- --mode full` 可重新读取全部项目元数据，不复用未变化响应。

本索引是 PyPI 或其他主镜像的附加源。请保留主源，确保未收录的软件包仍可安装：

```sh
pip install --index-url https://pypi.org/simple \
    --extra-index-url https://ohos-python.com/pypi/simple \
    --prefer-binary <软件包名>
```

### 静态构建

完整的本地准备与构建流程：

```sh
pnpm install --frozen-lockfile
pnpm run sync
pnpm run build
```

`pnpm run sync` 先更新版本元数据，再生成软件包快照和 Simple 索引。构建结果位于 `dist/`，可交给 nginx 或其他静态 Web 服务器托管。请配置目录索引解析，使 `/pypi/simple/<项目名>/` 指向生成的 `index.html`；不需要服务端应用。

## 验证

```sh
pnpm run check
pnpm test
pnpm run sync
pnpm run build
pnpm exec playwright install --with-deps --only-shell chromium
pnpm run test:e2e
```

浏览器测试覆盖桌面和手机布局、语言和主题偏好、下载与复制、三方库搜索、配置弹窗、Simple 页面及无 JavaScript 静态阅读。对已运行的预览服务，可设置 `PREVIEW_ORIGIN` 后执行 `pnpm run test:e2e`。

## 部署

- `.github/workflows/website-checks.yml` 执行格式和 lint 检查、单元测试、数据同步、生产构建和浏览器测试。
- `.github/workflows/deploy-oss.yml` 在 `main` 更新、每小时第 17 分钟（UTC）以及每天 03:47（UTC）全量同步时，将网站发布到香港（`cn-hongkong`）的 `ohos-python` 桶。手动运行可强制全量元数据同步、重新应用对象缓存头或关闭核心 URL 刷新。
- 增量任务通过 `actions/cache` 恢复之前的项目响应和部署清单。没有缓存的新仓库会先执行全量同步和上传，随后恢复增量部署。
- `scripts/prepare-deploy.mjs` 比较 SHA-256，记录变化和删除的文件。`scripts/deploy-oss.sh` 在增量模式下只上传这些文件，并且仅在上传与 CDN 刷新成功后提交新清单。哈希资源不使用 `--delete`，也不要对 OSS 桶根目录执行删除同步。
- 将 `OSS_ENDPOINT`、`OSS_AK`、`OSS_SK` 配置为仓库密钥，将 `OSS_REGION`、`OSS_BUCKET` 配置为仓库变量。`scripts/deploy-oss.sh` 也可使用相同环境变量发布已验证的本地构建。
- `.github/workflows/refresh-cdn.yml` 提供独立的手动 `Directory` 全站刷新，用于处理缓存异常，不属于常规部署。

### 缓存策略

| 范围                                | TTL     |
| ----------------------------------- | ------- |
| 首页、下载页和目录页 HTML           | 1 小时  |
| 稳定的根目录资源                    | 1 小时  |
| 版本 JSON、软件包 JSON、Simple 索引 | 10 分钟 |
| 哈希静态资源                        | 1 年    |

部署使用 CDN `File` 模式，仅刷新内容发生变化的核心 URL，包括定时同步产生的变化；完全未变化的部署不刷新 CDN。强制上传可以刷新全部 6 个核心 URL，用于迁移缓存头。其他可变资源通过自然过期更新。

手动 `Directory` 全站刷新仅用于缓存配置迁移、错误内容大范围扩散或其他缓存异常。
