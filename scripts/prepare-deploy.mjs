import { createHash } from "node:crypto";
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const entryPaths = new Map([
  ["index.html", "/"],
  ["download/index.html", "/download/"],
  ["ohos-pypi-ports/index.html", "/ohos-pypi-ports/"],
  ["pypi/simple/index.html", "/pypi/simple/"],
  ["pypi/packages.json", "/pypi/packages.json"],
  ["download/releases.json", "/download/releases.json"],
]);

async function listFiles(directory, base = directory) {
  const files = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) files.push(...(await listFiles(path, base)));
    else if (entry.isFile()) files.push(relative(base, path).split(sep).join("/"));
    else throw new Error(`Unsupported deployment file: ${path}`);
  }
  return files;
}

export async function deploymentManifest(directory) {
  const files = (await listFiles(directory)).sort();
  const entries = [];
  for (const file of files) {
    entries.push([
      file,
      createHash("sha256")
        .update(await readFile(join(directory, file)))
        .digest("hex"),
    ]);
  }
  return Object.fromEntries(entries);
}

export function deploymentChanges(previous, current) {
  return {
    upload: Object.keys(current)
      .filter((file) => previous?.[file] !== current[file])
      .sort(),
    remove: Object.keys(previous || {})
      .filter((file) => !(file in current))
      .sort(),
  };
}

async function readPrevious(directory) {
  try {
    const state = JSON.parse(await readFile(join(directory, "manifest.json"), "utf8"));
    if (
      state.version !== 1 ||
      !state.files ||
      typeof state.files !== "object" ||
      Object.values(state.files).some((hash) => typeof hash !== "string")
    ) {
      throw new Error("Invalid deployment manifest");
    }
    return state.files;
  } catch (error) {
    if (error.code === "ENOENT") return null;
    throw error;
  }
}

export async function prepareDeploy({
  dist = join(root, "dist"),
  output = join(root, ".cache", "deploy"),
} = {}) {
  const [previous, current] = await Promise.all([readPrevious(output), deploymentManifest(dist)]);
  if (!Object.keys(current).length) throw new Error("Refusing to deploy an empty site");
  const changes = deploymentChanges(previous, current);
  const refresh = [
    ...new Set(
      [...changes.upload, ...changes.remove]
        .map((file) => entryPaths.get(file))
        .filter(Boolean)
        .map((path) => new URL(path, "https://ohos-python.com").href),
    ),
  ];
  await mkdir(output, { recursive: true });
  await Promise.all([
    writeFile(join(output, "upload.txt"), changes.upload.map((file) => `${file}\n`).join("")),
    writeFile(join(output, "remove.txt"), changes.remove.map((file) => `${file}\n`).join("")),
    writeFile(join(output, "refresh.txt"), refresh.map((url) => `${url}\n`).join("")),
    writeFile(
      join(output, "manifest.next.json"),
      `${JSON.stringify({ version: 1, files: current }, null, 2)}\n`,
    ),
    writeFile(join(output, "strategy.txt"), previous ? "incremental\n" : "full\n"),
  ]);
  const result = {
    strategy: previous ? "incremental" : "full",
    files: Object.keys(current).length,
    upload: changes.upload.length,
    remove: changes.remove.length,
    refresh: refresh.length,
  };
  console.log(JSON.stringify(result));
  return result;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await prepareDeploy({ dist: process.argv[2], output: process.argv[3] });
}
