import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "vite-plus/test";
import { generateStatic, renderCatalog, renderHome } from "../scripts/static-pages.mjs";
import { fallbackRelease } from "../src/releases.mjs";

const template =
  '<html><head><title>placeholder</title><meta name="description" content="placeholder"></head><body><div id="app"></div><noscript>fallback</noscript></body></html>';

test("static home uses Python content and links only to available projects", () => {
  const html = renderHome();
  assert.match(html, /Python for/);
  assert.match(html, /CPython <span>3\.15\.3<\/span>/);
  assert.match(html, /aarch64-unknown-linux-ohos/);
  assert.match(html, /hero-actions/);
  assert.doesNotMatch(html, /project-grid|project-card/);
  assert.doesNotMatch(html, /ohos-node|ohos-npm-ports/);
});

test("static catalog links to normalized Simple project pages", () => {
  const html = renderCatalog([
    { name: "PyMuPDF", normalized: "pymupdf", version: "1.2.3", description: "PDF" },
  ]);
  assert.match(html, /href="\/pypi\/simple\/pymupdf\/">PyMuPDF/);
  assert.match(html, /https:\/\/github\.com\/ohos-python\/ohos-pypi-ports/);
  assert.match(html, /--extra-index-url https:\/\/ohos-python\.com\/pypi\/simple(?:\s|$)/);
  assert.match(html, /\[\[tool\.uv\.index\]\]/);
  assert.match(html, /<details class="static-source-guide"><summary>/);
});

test("all entry pages receive static content and canonical metadata", async () => {
  const output = await mkdtemp(join(tmpdir(), "ohos-python-static-"));
  try {
    await mkdir(join(output, "download"), { recursive: true });
    await mkdir(join(output, "ohos-pypi-ports"), { recursive: true });
    await Promise.all(
      ["index.html", "download/index.html", "ohos-pypi-ports/index.html"].map((file) =>
        writeFile(join(output, file), template),
      ),
    );
    await generateStatic({ outDir: output, releases: [fallbackRelease], packages: [] });
    const home = await readFile(join(output, "index.html"), "utf8");
    const download = await readFile(join(output, "download", "index.html"), "utf8");
    const pypi = await readFile(join(output, "ohos-pypi-ports", "index.html"), "utf8");
    assert.match(home, /rel="canonical" href="https:\/\/ohos-python\.com\/"/);
    assert.match(download, /uv python install 3\.15\.3/);
    assert.match(download, /curl -fL/);
    assert.match(
      download,
      /-o &quot;cpython-3\.15\.3\+20261218-aarch64-unknown-linux-ohos-install_only\.tar\.gz&quot;/,
    );
    assert.match(pypi, />PyPI ports<\/h1>/);
    assert.doesNotMatch(home, /<noscript/);
    const sitemap = await readFile(join(output, "sitemap.xml"), "utf8");
    assert.match(sitemap, /https:\/\/ohos-python\.com\/ohos-pypi-ports\//);
  } finally {
    await rm(output, { recursive: true, force: true });
  }
});
