import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { translate } from "../src/i18n.mjs";
import { availableVariants, createInstallCommand } from "../src/install.mjs";
import { fallbackRelease } from "../src/releases.mjs";
import {
  iconSvg,
  languageIconPaths,
  menuIconPaths,
  questionIconPaths,
  sunIconPaths,
} from "../src/icons.mjs";
import {
  pipConfig,
  pipInstallCommand,
  portsRepositoryUrl,
  projectDoc,
  uvInstallCommand,
  uvProjectConfig,
} from "../src/paths.mjs";

export const escapeHtml = (text) =>
  String(text ?? "").replace(
    /[&<>"']/g,
    (character) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      })[character],
  );

function metadata({ title, description, path = "/" }, siteOrigin) {
  const canonical = new URL(path, siteOrigin).href;
  return `<title>${escapeHtml(title)}</title><meta name="description" content="${escapeHtml(description)}"><link rel="canonical" href="${escapeHtml(canonical)}"><meta property="og:title" content="${escapeHtml(title)}"><meta property="og:description" content="${escapeHtml(description)}"><meta property="og:url" content="${escapeHtml(canonical)}"><meta property="og:type" content="website"><meta name="twitter:card" content="summary">`;
}

function localeText(key) {
  return `<span class="static-locale-en">${translate("en", key)}</span><span class="static-locale-zh">${translate("zh-CN", key)}</span>`;
}

function header(current) {
  const link = (name, href, key) =>
    `<a${current === name ? ' class="nav-current"' : ""} href="${href}">${localeText(key)}</a>`;
  return `<header class="site-header"><div class="shell header-inner"><a class="brand" href="/" aria-label="ohos-python home"><img class="theme-light-only" src="/logo.svg" width="42" height="42" alt=""><img class="theme-dark-only" src="/logo-dark.svg" width="42" height="42" alt=""><span>ohos-python</span></a><button class="mobile-menu icon-button" aria-label="${translate("en", "nav.open")}" aria-expanded="false">${iconSvg(menuIconPaths)}</button><nav class="main-nav" aria-label="${translate("en", "nav.main")}"><div class="nav-links">${link("home", "/", "nav.home")}${link("download", "/download/", "nav.download")}${link("pypi", "/ohos-pypi-ports/", "nav.pypi")}</div><div class="nav-controls"><div class="language-select"><button id="language" class="icon-button" aria-label="${translate("en", "action.language")}">${iconSvg(languageIconPaths, "language-icon")}</button></div><button id="theme" class="icon-button" aria-label="${translate("en", "action.theme")}">${iconSvg(sunIconPaths)}</button><a class="icon-button nav-github" href="https://github.com/ohos-python" aria-label="GitHub"><img class="theme-light-only" src="/github-mark.svg" width="22" height="22" alt=""><img class="theme-dark-only" src="/github-mark-white.svg" width="22" height="22" alt=""></a></div></nav></div></header>`;
}

function footer() {
  return `<footer class="site-footer"><div class="shell footer"><nav class="footer-links" aria-label="${translate("en", "footer.resources")}"><a href="${projectDoc("en")}">${translate("en", "footer.python")} ↗</a><a href="${projectDoc("en", "ohos-uv")}">${translate("en", "footer.uv")} ↗</a><a href="${portsRepositoryUrl}">${translate("en", "pypi.repositoryLink")} ↗</a></nav></div></footer>`;
}

export function renderHome(release = fallbackRelease, releases = [release]) {
  const text = (key, params) => translate("en", key, params);
  const variants = availableVariants(release)
    .map((variant) => translate("en", `download.${variant}`))
    .join("/");
  return `<main id="main" class="home-main"><section class="shell home-hero" aria-labelledby="home-title"><div class="hero-copy"><h1 id="home-title">${text("home.title")}<br><span>${text("home.titleAccent")}</span></h1><p class="home-description">${text("home.description")}</p><div class="hero-actions"><a class="button primary" href="/download/">${text("home.primary")} <span aria-hidden="true">↓</span></a><a class="button ghost" href="/ohos-pypi-ports/">${text("home.secondary")}</a></div></div><aside class="release-visual" aria-label="${text("home.releaseEyebrow")}"><div class="release-card-top"><img class="theme-light-only" src="/logo.svg" width="52" height="52" alt=""><img class="theme-dark-only" src="/logo-dark.svg" width="52" height="52" alt=""><span class="release-status"><span aria-hidden="true"></span>${text("home.releaseStatus")}</span></div><p class="release-kicker">${text("home.releaseEyebrow")}</p><h2>CPython <span>${escapeHtml(release.version)}</span></h2><p class="release-build">${text("home.releaseBuild", { tag: escapeHtml(release.tag) })}</p><dl class="release-facts"><div><dt>${translate("en", "download.platform")}</dt><dd class="target-triple">aarch64-unknown-linux-ohos</dd></div><div><dt>${translate("en", "download.variant")}</dt><dd>${variants}</dd></div></dl><div class="release-versions"><span>${text("home.releaseVersions")}</span><ul>${releases
    .slice(1)
    .map((item) => `<li>${escapeHtml(item.version)}</li>`)
    .join("")}</ul></div></aside></section></main>`;
}

export function renderDownload(release) {
  const text = (key) => translate("en", key);
  const method = (name) =>
    `<section class="static-download-command"><h2>${text(`download.${name}Title`)}</h2><pre id="static-${name}-command">${escapeHtml(createInstallCommand({ method: name, release }))}</pre><p>${text(`download.${name}Description`)}</p></section>`;
  return `<main id="main" class="shell download-main"><section class="download-intro"><h1>${text("download.title")}</h1><p>${text("download.description")}</p></section>${method("archive")}${method("uv")}</main>`;
}

export function renderCatalog(packages) {
  const text = (key) => translate("en", key);
  return `<main id="main" class="shell static-content"><h1>${text("pypi.staticTitle")}</h1><p>${text("pypi.staticDescription")}</p><p><a href="/pypi/simple/">${text("pypi.simpleLink")}</a> · <a href="${portsRepositoryUrl}">${text("pypi.repositoryLink")} ↗</a></p><details class="static-source-guide"><summary>${text("pypi.sourceToggle")}${iconSvg(questionIconPaths, "summary-help-icon")}</summary><h2>${text("pypi.sourceTitle")}</h2><p>${text("pypi.sourceDescription")}</p><div class="static-source-columns"><section><h3>pip · ${text("pypi.sourceOneOff")}</h3><pre>${escapeHtml(pipInstallCommand())}</pre><h3>pip · ${text("pypi.sourcePersistent")}</h3><p>~/.config/pip/pip.conf</p><pre>${escapeHtml(pipConfig)}</pre></section><section><h3>uv · ${text("pypi.sourceOneOff")}</h3><pre>${escapeHtml(uvInstallCommand)}</pre><h3>uv · ${text("pypi.sourcePersistent")}</h3><p>pyproject.toml</p><pre>${escapeHtml(uvProjectConfig)}</pre></section></div><p>${text("pypi.sourceExtraNote")}</p><p>${text("pypi.sourceBinaryNote")}</p></details><ul class="static-package-list">${packages
    .slice(0, 24)
    .map(
      (pkg) =>
        `<li><a href="/pypi/simple/${pkg.normalized}/">${escapeHtml(pkg.name)}</a> · ${escapeHtml(pkg.version)}<p>${escapeHtml(pkg.description)}</p></li>`,
    )
    .join("")}</ul></main>`;
}

function inject(template, content, meta, siteOrigin, current) {
  return template
    .replace(/<title>[\s\S]*?<\/title>/, "")
    .replace(/<meta\s+name="description"[\s\S]*?>/, "")
    .replace("</head>", `${metadata(meta, siteOrigin)}</head>`)
    .replace(
      '<div id="app"></div>',
      `<div id="app">${header(current)}${content}${current === "home" ? footer() : ""}</div>`,
    )
    .replace(/<noscript[\s\S]*?<\/noscript>/, "");
}

export async function generateStatic({
  outDir,
  siteOrigin = "https://ohos-python.com",
  releases,
  packages,
}) {
  const releaseSnapshot =
    releases || JSON.parse(await readFile(join(outDir, "download", "releases.json"), "utf8"));
  const packageSnapshot =
    packages || JSON.parse(await readFile(join(outDir, "pypi", "packages.json"), "utf8"));
  const releaseList = releaseSnapshot.releases || releaseSnapshot;
  const packageList = packageSnapshot.packages || packageSnapshot;
  const pages = [
    {
      file: "index.html",
      path: "/",
      current: "home",
      content: renderHome(releaseList[0], releaseList),
      title: "ohos-python · Python for OpenHarmony",
      description: translate("en", "home.description"),
    },
    {
      file: join("download", "index.html"),
      path: "/download/",
      current: "download",
      content: renderDownload(releaseList[0]),
      title: translate("en", "download.pageTitle"),
      description: translate("en", "download.description"),
    },
    {
      file: join("ohos-pypi-ports", "index.html"),
      path: "/ohos-pypi-ports/",
      current: "pypi",
      content: renderCatalog(packageList),
      title: translate("en", "pypi.pageTitle"),
      description: translate("en", "pypi.description"),
    },
  ];
  for (const page of pages) {
    const template = await readFile(join(outDir, page.file), "utf8");
    await writeFile(
      join(outDir, page.file),
      inject(template, page.content, page, siteOrigin, page.current),
    );
  }
  const sitemap = `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${pages.map((page) => `<url><loc>${new URL(page.path, siteOrigin).href}</loc></url>`).join("")}</urlset>`;
  await writeFile(join(outDir, "sitemap.xml"), sitemap);
  await writeFile(
    join(outDir, "robots.txt"),
    `User-agent: *\nAllow: /\nSitemap: ${new URL("/sitemap.xml", siteOrigin).href}\n`,
  );
}
