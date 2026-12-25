<div align="center">
<p><a href="README.md">English</a> | 简体中文</p>
</div>

# ohos-python.com 网站

`ohos-python.com` 的主站、CPython 下载页、PyPI 移植包目录和 PEP 503 Simple 索引，由同一个 Vue Vapor + Vite+ 工程构建。

## 页面

- [首页](https://ohos-python.com/)
- [下载 Python](https://ohos-python.com/download/)
- [PyPI 移植包](https://ohos-python.com/ohos-pypi-ports/)
- [Simple 索引](https://ohos-python.com/pypi/simple/)

顶层页面采用静态多页入口和页面内 Vue 交互，不使用顶层 SPA。版本与包目录数据在构建时生成快照，浏览器只读取站内数据。软件包文件由生成的 Simple 页面直接链接，不存放在本仓库。

界面默认使用英语，中文浏览器自动显示简体中文，也可手动切换语言与深浅主题。品牌资源来自 [ohos-python/artwork](https://github.com/ohos-python/artwork)。

## 本地开发

需要 Node.js 24 和 `package.json` 指定的 pnpm。启动开发服务器前，先安装依赖并生成版本与软件包快照：

```sh
pnpm install --frozen-lockfile
pnpm run sync
pnpm run dev
```

生成的快照和软件包索引均忽略跟踪、不提交。各同步命令与缓存行为见维护指南。

## 验证

```sh
pnpm run check
pnpm test
pnpm run build
pnpm run test:e2e
```

首次运行浏览器测试前，先执行：

```sh
pnpm exec playwright install --with-deps --only-shell chromium
```

## 文档

- [维护指南](docs/MAINTAINING.zh-CN.md)：工程结构、数据同步、构建、完整验证、部署工作流及 CDN 策略。
