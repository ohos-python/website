<div align="center">
<p><a href="README.md">English</a> | 简体中文</p>
</div>

# ohos-python.com 网站

ohos-python 首页、CPython 下载、软件包目录和 PEP 503 Simple 索引使用 Vue Vapor 与 Vite+ 构建。

## 页面

- [首页](https://ohos-python.com/)
- [下载 Python](https://ohos-python.com/download/)
- [软件包目录](https://ohos-python.com/ohos-pypi-ports/)
- [Simple 索引](https://ohos-python.com/pypi/simple/)

网站支持英文、简体中文、深浅主题、无 JavaScript 静态阅读，以及页面加载后的交互搜索和安装命令复制。品牌资源来自 [ohos-python/artwork](https://github.com/ohos-python/artwork)。

## Python 包索引

索引遵循 [PEP 503](https://peps.python.org/pep-0503/)。根页面列出 [CNB 制品仓库](https://cnb.cool/OpenHarmonyPCDeveloper/pypi)中的全部项目；每个归一化项目地址（例如 `/pypi/simple/unicodedata2/`）列出可用文件，并保留 SHA-256 片段和兼容性元数据。文件 URL 直接指向 CNB，pip 不经过本站下载软件包内容。

请将 PyPI 或常用镜像保留为主源，本站作为附加源使用，避免漏掉未收录的软件包。

```sh
pip install --index-url https://pypi.org/simple \
    --extra-index-url https://ohos-python.com/pypi/simple \
    --prefer-binary <软件包名>
```

CNB API 没有提供 Simple 根目录，因此 `scripts/sync-pypi.mjs` 会读取并校验分页清单，再同步各项目的 Simple 元数据。未变化的项目响应缓存在 `.cache/pypi/`；`public/pypi/` 下的生成文件不提交到仓库。

## 本地开发

需要 Node.js 24 和 `package.json` 中指定的 pnpm 版本。

```sh
pnpm install --frozen-lockfile
pnpm run sync
pnpm run dev
```

`pnpm run sync` 先从 GitHub 同步 CPython 与 uv 发布信息，再同步 CNB 软件包清单和 Simple 页面。也可以分别执行 `pnpm run sync-releases` 或 `pnpm run sync-pypi`。

## 验证

```sh
pnpm run check
pnpm test
pnpm run build
pnpm exec playwright install --with-deps --only-shell chromium
pnpm run test:e2e
```

构建结果位于 `dist/`，可交给 nginx 或其他静态 Web 服务器托管。请配置目录索引解析，使 `/pypi/simple/<项目名>/` 指向生成的 `index.html`；不需要服务端应用。

## OSS 部署

`.github/workflows/deploy-oss.yml` 在 `main` 更新、每小时第 17 分钟（UTC）以及每天 03:47（UTC）全量同步时，将网站发布到香港（`cn-hongkong`）的 `ohos-python` 桶。增量任务复用之前工作流保存的项目响应缓存，每日任务重新读取所有项目元数据；手动运行也可以强制全量同步或重新应用对象缓存头。

核心 HTML 页面和稳定的根目录资源使用 `Cache-Control: public,max-age=3600`，JSON 和 Simple 索引缓存 10 分钟，带哈希的静态资源缓存一年并标记为不可变。上传通过内容校验和跳过未变化对象。部署使用 CDN `File` 模式，仅刷新内容发生变化的核心 URL，包括定时同步产生的变化；完全未变化的部署不刷新 CDN。强制上传可以刷新全部 6 个核心 URL，用于迁移缓存头。`.github/workflows/refresh-cdn.yml` 提供手动触发的 `Directory` 全站刷新，仅供缓存异常时使用。请将 `OSS_ENDPOINT`、`OSS_AK`、`OSS_SK` 配置为仓库密钥，将 `OSS_REGION`、`OSS_BUCKET` 配置为仓库变量。`scripts/deploy-oss.sh` 可用于对本地已验证的构建执行相同上传。
