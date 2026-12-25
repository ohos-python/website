import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "vite-plus/test";
import {
  packageInstallCommand,
  pipConfig,
  pipInstallCommand,
  uvInstallCommand,
  uvProjectConfig,
} from "../src/paths.mjs";
import {
  fetchInventory,
  normalizePackageName,
  parseProjectPage,
  pythonTagsFromFiles,
  renderRootIndex,
  syncPypi,
} from "../scripts/sync-pypi.mjs";

const projectUrl = "https://pypi.cnb.cool/OpenHarmonyPCDeveloper/pypi/-/packages/simple/Demo_Pkg/";
const projectHtml = `<!doctype html><html><body>
<a href="../../packages/ab/cd/demo-1.0.0-py3-none-any.whl#sha256=abc123" data-requires-python="&gt;=3.12">demo-1.0.0-py3-none-any.whl</a><br>
<a href="../../packages/ab/cd/demo-0.9.0.tar.gz#sha256=def456" data-yanked="bad &amp; broken">demo-0.9.0.tar.gz</a>
</body></html>`;

test("package commands keep PyPI as the main index and add ohos-python as an extra index", () => {
  const command = pipInstallCommand("numpy");
  assert.match(command, /--index-url https:\/\/pypi\.org\/simple/);
  assert.match(command, /--extra-index-url https:\/\/ohos-python\.com\/pypi\/simple(?:\s|$)/);
  assert.match(command, /--prefer-binary numpy/);
  assert.match(packageInstallCommand({ name: "numpy", version: "2.0.0" }), /"numpy==2\.0\.0"/);
  assert.match(pipConfig, /extra-index-url = https:\/\/ohos-python\.com\/pypi\/simple\n/);
  assert.match(uvInstallCommand, /uv pip install --default-index https:\/\/pypi\.org\/simple/);
  assert.match(
    uvInstallCommand,
    /--extra-index-url https:\/\/ohos-python\.com\/pypi\/simple <package>/,
  );
  assert.match(
    uvProjectConfig,
    /\[\[tool\.uv\.index\]\]\nurl = "https:\/\/ohos-python\.com\/pypi\/simple"/,
  );
});

test("wheel filenames produce sorted unique CPython tags without inventing compatibility", () => {
  const files = [
    { text: "demo-1.0-cp315-cp315-ohos_aarch64.whl" },
    { text: "demo-1.0-cp312-cp312-ohos_aarch64.whl" },
    { text: "demo-1.0-cp313t-cp313t-ohos_aarch64.whl" },
    { text: "demo-1.0-cp312-cp312-ohos_aarch64.whl" },
    { text: "demo-1.0.tar.gz" },
  ];
  assert.deepEqual(pythonTagsFromFiles(files), ["cp312", "cp313t", "cp315"]);
  assert.deepEqual(pythonTagsFromFiles([{ text: "demo-1.0-py3-none-any.whl" }]), []);
});

test("PEP 503 names normalize case and punctuation", () => {
  assert.equal(normalizePackageName("PyMuPDF"), "pymupdf");
  assert.equal(normalizePackageName("zope.interface"), "zope-interface");
  assert.equal(normalizePackageName("a_b--c.d"), "a-b-c-d");
});

test("project pages preserve hashes and PEP 503 metadata with absolute CNB URLs", () => {
  const files = parseProjectPage(projectHtml, { name: "Demo_Pkg", url: projectUrl });
  assert.equal(files.length, 2);
  assert.equal(
    files[0].url,
    "https://pypi.cnb.cool/OpenHarmonyPCDeveloper/pypi/-/packages/packages/ab/cd/demo-1.0.0-py3-none-any.whl#sha256=abc123",
  );
  assert.deepEqual(files[0].attributes, { "data-requires-python": ">=3.12" });
  assert.deepEqual(files[1].attributes, { "data-yanked": "bad & broken" });
  assert.throws(
    () =>
      parseProjectPage('<a href="https://example.org/demo.whl">demo.whl</a>', {
        name: "demo",
        url: projectUrl,
      }),
    /unexpected file URL/,
  );
});

test("root index uses normalized local project paths", () => {
  const html = renderRootIndex([{ name: "PyMuPDF", normalized: "pymupdf" }]);
  assert.match(html, /href="\/pypi\/simple\/pymupdf\/">PyMuPDF<\/a>/);
  assert.match(html, /pypi:repository-version/);
});

test("sync writes project pages, reuses incremental cache, and refreshes full metadata", async () => {
  const directory = await mkdtemp(join(tmpdir(), "ohos-pypi-sync-"));
  const output = join(directory, "public");
  const cache = join(directory, "cache");
  const packages = [
    {
      name: "Demo_Pkg",
      normalized: "demo-pkg",
      description: "Demo",
      version: "1.0.0",
      versions: 1,
      updatedAt: "2026-01-01",
    },
  ];
  try {
    let requests = 0;
    const fetcher = async () => {
      requests++;
      return new Response(projectHtml);
    };
    await syncPypi({ output, cache, packages, fetcher });
    const html = await readFile(join(output, "simple", "demo-pkg", "index.html"), "utf8");
    assert.match(html, /data-requires-python="&gt;=3.12"/);
    assert.match(html, /https:\/\/pypi\.cnb\.cool\/.*#sha256=abc123/);
    await syncPypi({
      output,
      cache,
      packages,
      fetcher: async () => {
        throw new Error("cache miss");
      },
    });
    assert.equal(requests, 1);
    await syncPypi({ output, cache, packages, fetcher, mode: "full" });
    assert.equal(requests, 2);
    const snapshot = JSON.parse(await readFile(join(output, "packages.json"), "utf8"));
    assert.equal(snapshot.packages[0].normalized, "demo-pkg");
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test("inventory validates pagination, totals, and the empty end page", async () => {
  const records = [
    { name: "z-last", count: 1, last_artifact_name: "1" },
    { name: "Demo_Pkg", count: 2, last_artifact_name: "2" },
    { name: "a-first", count: 1, last_artifact_name: "3" },
  ];
  const pages = [];
  const packages = await fetchInventory({
    concurrency: 2,
    fetcher: async (url) => {
      const page = Number(new URL(url).searchParams.get("page"));
      pages.push(page);
      const data = page === 1 ? records.slice(0, 2) : page === 2 ? records.slice(2) : [];
      return new Response(JSON.stringify(data), {
        headers: { "x-cnb-page": String(page), "x-cnb-page-size": "2", "x-cnb-total": "3" },
      });
    },
  });
  assert.deepEqual(pages.sort(), [1, 2, 3]);
  assert.deepEqual(
    packages.map((pkg) => pkg.normalized),
    ["a-first", "demo-pkg", "z-last"],
  );
});
