import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
export const CNB_REGISTRY = "https://cnb.cool/OpenHarmonyPCDeveloper/pypi";
export const CNB_SIMPLE = "https://pypi.cnb.cool/OpenHarmonyPCDeveloper/pypi/-/packages/simple";
const FILE_PATH_PREFIX = "/OpenHarmonyPCDeveloper/pypi/-/packages/packages/";

export const normalizePackageName = (name) => name.toLowerCase().replace(/[-_.]+/g, "-");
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

function decodeHtml(text) {
  const entities = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", "#39": "'" };
  return String(text).replace(/&(#x[\da-f]+|#\d+|\w+);/gi, (match, entity) => {
    if (entity[0] === "#") {
      const radix = entity[1]?.toLowerCase() === "x" ? 16 : 10;
      const value = Number.parseInt(entity.slice(radix === 16 ? 2 : 1), radix);
      return Number.isSafeInteger(value) ? String.fromCodePoint(value) : match;
    }
    return entities[entity.toLowerCase()] ?? match;
  });
}

async function mapLimit(items, limit, worker) {
  const results = Array.from({ length: items.length });
  let cursor = 0;
  async function run() {
    while (cursor < items.length) {
      const index = cursor++;
      results[index] = await worker(items[index], index);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, run));
  return results;
}

async function request(fetcher, url, { json = false, allowNotFound = false, attempts = 4 } = {}) {
  let lastError;
  for (let attempt = 0; attempt < attempts; attempt++) {
    try {
      const response = await fetcher(url, {
        headers: {
          Accept: json ? "application/vnd.cnb.api+json" : "text/html",
          "User-Agent": "ohos-python-website/1.0",
        },
        signal: AbortSignal.timeout(30000),
      });
      if (allowNotFound && response.status === 404) return null;
      if (!response.ok) {
        const error = new Error(`CNB returned ${response.status}: ${url}`);
        error.retryable = [408, 429, 500, 502, 503, 504].includes(response.status);
        throw error;
      }
      return json
        ? { data: await response.json(), headers: response.headers }
        : await response.text();
    } catch (error) {
      lastError = error;
      if (error.retryable === false || attempt + 1 === attempts) break;
      await new Promise((resolveDelay) =>
        setTimeout(resolveDelay, Math.min(1000 * 2 ** attempt, 8000)),
      );
    }
  }
  throw lastError;
}

export async function fetchInventory({ fetcher = fetch, concurrency = 6 } = {}) {
  async function page(number) {
    const url = `${CNB_REGISTRY}/-/packages?type=pypi&page=${number}&page_size=100&ordering=name_ascend`;
    const { data, headers } = await request(fetcher, url, { json: true });
    const total = Number(headers.get("x-cnb-total"));
    const size = Number(headers.get("x-cnb-page-size"));
    const actual = Number(headers.get("x-cnb-page"));
    if (
      !Array.isArray(data) ||
      !Number.isInteger(total) ||
      total < 0 ||
      size <= 0 ||
      actual !== number
    ) {
      throw new Error(`Invalid CNB package page ${number}`);
    }
    return { data, total, size };
  }

  const first = await page(1);
  if (!first.total) throw new Error("CNB returned an empty package registry");
  const count = Math.ceil(first.total / first.size);
  const pages = await mapLimit(
    Array.from({ length: count - 1 }, (_, index) => index + 2),
    concurrency,
    page,
  );
  const emptyEnd = await page(count + 1);
  if (emptyEnd.data.length || emptyEnd.total !== first.total || emptyEnd.size !== first.size) {
    throw new Error("CNB package pagination did not terminate consistently");
  }
  const records = [first, ...pages].flatMap((item) => item.data);
  if (
    records.length !== first.total ||
    pages.some((item) => item.total !== first.total || item.size !== first.size)
  ) {
    throw new Error("CNB package inventory changed during pagination");
  }
  const packages = records
    .map((record) => {
      const name = String(record.name || "").trim();
      const normalized = normalizePackageName(name);
      if (!/^[a-z0-9][a-z0-9._-]*$/i.test(name) || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(normalized)) {
        throw new Error(`Unsafe Python package name: ${name}`);
      }
      const versions = Number(record.count);
      if (!Number.isInteger(versions) || versions < 0)
        throw new Error(`Invalid version count for ${name}`);
      return {
        name,
        normalized,
        description: String(record.description || ""),
        version: String(record.last_artifact_name || ""),
        versions,
        updatedAt: String(record.last_pusher?.push_at || ""),
      };
    })
    .sort((a, b) => a.normalized.localeCompare(b.normalized));
  if (new Set(packages.map((pkg) => pkg.normalized)).size !== packages.length) {
    throw new Error("CNB package names are not unique after PEP 503 normalization");
  }
  return packages;
}

function attribute(raw, name) {
  const match = raw.match(
    new RegExp(`(?:^|\\s)${name}(?:\\s*=\\s*(["'])([\\s\\S]*?)\\1)?(?=\\s|$)`, "i"),
  );
  if (!match) return null;
  return { present: true, value: match[2] === undefined ? null : decodeHtml(match[2]) };
}

export function parseProjectPage(html, { name, url }) {
  const files = [];
  for (const match of String(html).matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi)) {
    const rawAttributes = match[1];
    const href = attribute(rawAttributes, "href");
    if (!href?.value) throw new Error(`Package ${name} contains an anchor without href`);
    const target = new URL(href.value, url);
    if (
      target.protocol !== "https:" ||
      target.hostname !== "pypi.cnb.cool" ||
      !target.pathname.startsWith(FILE_PATH_PREFIX)
    ) {
      throw new Error(`Package ${name} contains an unexpected file URL: ${target.href}`);
    }
    const text = decodeHtml(match[2].replace(/<[^>]*>/g, "")).trim();
    if (!text) throw new Error(`Package ${name} contains an empty file name`);
    const file = { url: target.href, text, attributes: {} };
    for (const key of [
      "data-requires-python",
      "data-yanked",
      "data-dist-info-metadata",
      "data-core-metadata",
    ]) {
      const value = attribute(rawAttributes, key);
      if (value?.present) file.attributes[key] = value.value;
    }
    files.push(file);
  }
  return files;
}

export function pythonTagsFromFiles(files) {
  const tags = new Set();
  for (const file of files) {
    for (const match of file.text.matchAll(/-cp(\d{2,3})(t)?-/gi)) {
      tags.add(`cp${match[1]}${match[2] || ""}`.toLowerCase());
    }
  }
  return [...tags].sort(
    (a, b) => Number(a.slice(2, 5)) - Number(b.slice(2, 5)) || a.localeCompare(b),
  );
}

export function renderProjectPage(pkg, files) {
  const anchors = files
    .map((file) => {
      const attributes = Object.entries(file.attributes)
        .map(([key, value]) => (value === null ? ` ${key}` : ` ${key}="${escapeHtml(value)}"`))
        .join("");
      return `  <a href="${escapeHtml(file.url)}"${attributes}>${escapeHtml(file.text)}</a><br>`;
    })
    .join("\n");
  return `<!doctype html>\n<html lang="en">\n<head>\n  <meta charset="utf-8">\n  <meta name="pypi:repository-version" content="1.0">\n  <meta name="viewport" content="width=device-width, initial-scale=1">\n  <title>Links for ${escapeHtml(pkg.name)}</title>\n</head>\n<body>\n  <h1>Links for ${escapeHtml(pkg.name)}</h1>\n${anchors}${anchors ? "\n" : ""}</body>\n</html>\n`;
}

export function renderRootIndex(packages) {
  const anchors = packages
    .map((pkg) => `  <a href="/pypi/simple/${pkg.normalized}/">${escapeHtml(pkg.name)}</a><br>`)
    .join("\n");
  return `<!doctype html>\n<html lang="en">\n<head>\n  <meta charset="utf-8">\n  <meta name="pypi:repository-version" content="1.0">\n  <meta name="viewport" content="width=device-width, initial-scale=1">\n  <title>ohos-python package index</title>\n</head>\n<body>\n  <h1>ohos-python package index</h1>\n${anchors}\n</body>\n</html>\n`;
}

const fingerprint = (pkg) => `${pkg.updatedAt}|${pkg.version}|${pkg.versions}`;

export async function syncPypi({
  output = join(root, "public", "pypi"),
  cache = join(root, ".cache", "pypi"),
  fetcher = fetch,
  concurrency = 12,
  mode = "incremental",
  packages: providedPackages,
} = {}) {
  if (!["incremental", "full"].includes(mode)) throw new Error(`Unknown sync mode: ${mode}`);
  const packages =
    providedPackages || (await fetchInventory({ fetcher, concurrency: Math.min(concurrency, 6) }));
  const simpleOutput = join(output, "simple");
  const projectCache = join(cache, "projects");
  await rm(simpleOutput, { recursive: true, force: true });
  await mkdir(simpleOutput, { recursive: true });
  await mkdir(projectCache, { recursive: true });
  let downloaded = 0;
  let reused = 0;

  await mapLimit(packages, concurrency, async (pkg, index) => {
    const projectUrl = `${CNB_SIMPLE}/${encodeURIComponent(pkg.name)}/`;
    const cacheFile = join(projectCache, `${pkg.normalized}.json`);
    let html;
    if (mode === "incremental") {
      try {
        const cached = JSON.parse(await readFile(cacheFile, "utf8"));
        if (cached.fingerprint === fingerprint(pkg) && typeof cached.html === "string")
          html = cached.html;
      } catch {}
    }
    if (html === undefined) {
      html = await request(fetcher, projectUrl, { allowNotFound: pkg.versions === 0 });
      if (html === null) html = "";
      await writeFile(cacheFile, JSON.stringify({ fingerprint: fingerprint(pkg), html }));
      downloaded++;
    } else reused++;
    const files = parseProjectPage(html, { name: pkg.name, url: projectUrl });
    pkg.pythonTags = pythonTagsFromFiles(files);
    if (pkg.versions > 0 && !files.length)
      throw new Error(`CNB project ${pkg.name} has versions but no files`);
    const directory = join(simpleOutput, pkg.normalized);
    await mkdir(directory, { recursive: true });
    await writeFile(join(directory, "index.html"), renderProjectPage(pkg, files));
    if ((index + 1) % 250 === 0 || index + 1 === packages.length) {
      console.log(
        `PyPI projects ${index + 1}/${packages.length} (${downloaded} downloaded, ${reused} cached)`,
      );
    }
  });

  const snapshot = { generatedAt: new Date().toISOString(), source: CNB_REGISTRY, packages };
  await Promise.all([
    writeFile(join(simpleOutput, "index.html"), renderRootIndex(packages)),
    writeFile(join(output, "packages.json"), `${JSON.stringify(snapshot, null, 2)}\n`),
  ]);
  console.log(
    JSON.stringify({
      mode,
      packages: packages.length,
      downloaded,
      reused,
      generatedAt: snapshot.generatedAt,
    }),
  );
  return snapshot;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const index = process.argv.indexOf("--mode");
  await syncPypi({ mode: index === -1 ? "incremental" : process.argv[index + 1] });
}
