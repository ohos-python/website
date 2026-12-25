import assert from "node:assert/strict";
import { test } from "vite-plus/test";
import { parsePythonRelease, parseUvRelease } from "../scripts/sync-releases.mjs";
import { availableVariants, createInstallCommand } from "../src/install.mjs";
import {
  fallbackRelease,
  fallbackSnapshot,
  loadReleases,
  usableSnapshot,
} from "../src/releases.mjs";

const asset = (name) => ({
  name,
  browser_download_url: `https://github.com/ohos-python/ohos-python/releases/download/20261218/${name}`,
});

test("release parsing keeps regular and free-threaded builds and stable versions first", () => {
  const releases = parsePythonRelease({
    tag_name: "20261218",
    assets: [
      asset("cpython-3.16.0a2+20261218-aarch64-unknown-linux-ohos-install_only.tar.gz"),
      asset("cpython-3.15.3+20261218-aarch64-unknown-linux-ohos-install_only.tar.gz"),
      asset("cpython-3.15.3+20261218-aarch64-unknown-linux-ohos-freethreaded-install_only.tar.gz"),
      asset("SHA256SUMS"),
    ],
  });
  assert.deepEqual(
    releases.map((release) => release.version),
    ["3.15.3", "3.16.0a2"],
  );
  assert.deepEqual(availableVariants(releases[0]), ["regular", "freethreaded"]);
  assert.match(createInstallCommand({ release: releases[0] }), /curl -fL .* -o /);
  assert.equal(
    createInstallCommand({ method: "uv", release: releases[0], variant: "freethreaded" }),
    "uv python install 3.15.3+freethreaded",
  );
  assert.match(
    createInstallCommand({ method: "archive", release: releases[0] }),
    /curl -fL [\s\S]*-o [\s\S]*tar -zxf[\s\S]*python3 --version/,
  );
  const fallbackAsset = fallbackRelease.variants.regular;
  assert.equal(
    createInstallCommand({ release: fallbackRelease }).split("\n")[0],
    `curl -fL "${fallbackAsset.url}" -o "${fallbackAsset.filename}"`,
  );
});

test("uv release parsing requires an OpenHarmony archive", () => {
  const uv = parseUvRelease({
    tag_name: "v1",
    assets: [
      {
        name: "uv-1-aarch64-unknown-linux-ohos.tar.gz",
        browser_download_url: "https://github.com/uv.tar.gz",
      },
    ],
  });
  assert.equal(uv.tag, "v1");
  assert.throws(() => parseUvRelease({ tag_name: "v1", assets: [] }), /no OpenHarmony archive/);
});

test("release loader accepts complete snapshots and falls back on failures", async () => {
  assert.equal(usableSnapshot(fallbackSnapshot), true);
  const loaded = await loadReleases({
    fetcher: async () => new Response(JSON.stringify(fallbackSnapshot), { status: 200 }),
  });
  assert.equal(loaded.releases[0].version, fallbackRelease.version);
  const fallback = await loadReleases({
    fetcher: async () => {
      throw new Error("offline");
    },
  });
  assert.equal(fallback.releases[0].version, fallbackRelease.version);
});
