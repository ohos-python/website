import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const PYTHON_API = "https://api.github.com/repos/ohos-python/ohos-python/releases/latest";
const UV_API = "https://api.github.com/repos/ohos-python/ohos-uv/releases/latest";

async function fetchJson(fetcher, url) {
  let lastError;
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      const headers = {
        Accept: "application/vnd.github+json",
        "User-Agent": "ohos-python-website/1.0",
      };
      const token = process.env.GITHUB_TOKEN || process.env.GH_TOKEN;
      if (token) headers.Authorization = `Bearer ${token}`;
      const response = await fetcher(url, {
        headers,
        signal: AbortSignal.timeout(15000),
      });
      if (!response.ok) {
        const error = new Error(`GitHub returned ${response.status}: ${url}`);
        error.retryable = [408, 429, 500, 502, 503, 504].includes(response.status);
        throw error;
      }
      return await response.json();
    } catch (error) {
      lastError = error;
      if (error.retryable === false || attempt === 3) break;
      await new Promise((resolveDelay) => setTimeout(resolveDelay, 1000 * 2 ** attempt));
    }
  }
  throw lastError;
}

function assetData(asset) {
  if (!asset || !(asset.browser_download_url || "").startsWith("https://"))
    throw new Error("Release asset has no valid download URL");
  return { filename: asset.name, url: asset.browser_download_url };
}

export function parsePythonRelease(release) {
  const pattern =
    /^cpython-(\d+\.\d+\.\d+(?:(?:a|b|rc)\d+)?)\+\d+-aarch64-unknown-linux-ohos-(freethreaded-)?install_only\.tar\.gz$/;
  const versions = new Map();
  for (const asset of release.assets || []) {
    const match = asset.name.match(pattern);
    if (!match) continue;
    const [, version, freeThreaded] = match;
    const record = versions.get(version) || { version, tag: release.tag_name, variants: {} };
    record.variants[freeThreaded ? "freethreaded" : "regular"] = assetData(asset);
    versions.set(version, record);
  }
  const releases = [...versions.values()]
    .filter((releaseItem) => releaseItem.variants.regular)
    .sort((a, b) => {
      const aPre = /(?:a|b|rc)\d+$/.test(a.version);
      const bPre = /(?:a|b|rc)\d+$/.test(b.version);
      if (aPre !== bPre) return aPre ? 1 : -1;
      const aParts = a.version.match(/\d+/g).map(Number);
      const bParts = b.version.match(/\d+/g).map(Number);
      for (let index = 0; index < Math.max(aParts.length, bParts.length); index++) {
        const difference = (bParts[index] || 0) - (aParts[index] || 0);
        if (difference) return difference;
      }
      return 0;
    });
  if (!releases.length)
    throw new Error("Latest CPython release contains no OpenHarmony install archives");
  return releases;
}

export function parseUvRelease(release) {
  const asset = (release.assets || []).find((item) =>
    /^uv-.+-aarch64-unknown-linux-ohos\.tar\.gz$/.test(item.name),
  );
  if (!asset) throw new Error("Latest uv release contains no OpenHarmony archive");
  return { tag: release.tag_name, ...assetData(asset) };
}

export async function fetchReleaseMetadata({ fetcher = fetch } = {}) {
  const [python, uv] = await Promise.all([
    fetchJson(fetcher, PYTHON_API),
    fetchJson(fetcher, UV_API),
  ]);
  return { releases: parsePythonRelease(python), uv: parseUvRelease(uv) };
}

export async function syncReleases({
  output = join(root, "public", "download"),
  fetcher = fetch,
  now = Date.now,
} = {}) {
  const metadata = await fetchReleaseMetadata({ fetcher });
  const snapshot = { generatedAt: new Date(now()).toISOString(), ...metadata };
  await mkdir(output, { recursive: true });
  await writeFile(join(output, "releases.json"), `${JSON.stringify(snapshot, null, 2)}\n`);
  console.log(
    JSON.stringify({
      releases: snapshot.releases.length,
      uv: snapshot.uv.tag,
      generatedAt: snapshot.generatedAt,
    }),
  );
  return snapshot;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await syncReleases();
}
