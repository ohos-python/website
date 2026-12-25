import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
  chmod,
  copyFile,
  mkdir,
  mkdtemp,
  readFile,
  rm,
  symlink,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { test } from "vite-plus/test";

const script = resolve(import.meta.dirname, "../scripts/deploy-oss.sh");

async function runDeploy({
  entry = false,
  forceUpload = false,
  incremental = false,
  unchanged = false,
} = {}) {
  const directory = await mkdtemp(join(tmpdir(), "ohos-python-deploy-"));
  const bin = join(directory, "bin");
  const log = join(directory, "calls.jsonl");
  try {
    await mkdir(bin);
    await mkdir(join(directory, "scripts"));
    await mkdir(join(directory, "dist", "assets"), { recursive: true });
    await mkdir(join(directory, "dist", "download"), { recursive: true });
    await mkdir(join(directory, "dist", "ohos-pypi-ports"), { recursive: true });
    await mkdir(join(directory, "dist", "pypi", "simple"), { recursive: true });
    await copyFile(
      resolve(import.meta.dirname, "../scripts/prepare-deploy.mjs"),
      join(directory, "scripts", "prepare-deploy.mjs"),
    );
    await Promise.all([
      writeFile(log, ""),
      writeFile(join(directory, "dist", "index.html"), "home"),
      writeFile(join(directory, "dist", "download", "index.html"), "download"),
      writeFile(join(directory, "dist", "download", "releases.json"), "releases"),
      writeFile(join(directory, "dist", "ohos-pypi-ports", "index.html"), "catalog"),
      writeFile(join(directory, "dist", "pypi", "simple", "index.html"), "simple"),
      writeFile(join(directory, "dist", "logo.svg"), "logo"),
      writeFile(join(directory, "dist", "assets", "main.js"), "main"),
      writeFile(join(directory, "dist", "assets", "old.js"), "old"),
      writeFile(join(directory, "dist", "pypi", "packages.json"), "packages"),
      writeFile(join(directory, "dist", "pypi", "old.html"), "old"),
    ]);
    const executable = join(bin, "ossutil");
    await writeFile(
      executable,
      '#!/usr/bin/env node\nconst { appendFileSync } = require("node:fs");\nappendFileSync(process.env.CALL_LOG, `${JSON.stringify({ command: process.argv[1], args: process.argv.slice(2) })}\\n`);\n',
    );
    await chmod(executable, 0o755);
    await symlink(executable, join(bin, "aliyun"));
    const run = () =>
      execFileSync("bash", [script], {
        cwd: directory,
        env: {
          ...process.env,
          PATH: `${bin}:${process.env.PATH}`,
          CALL_LOG: log,
          OSS_ENDPOINT: "https://oss.example.test",
          OSS_REGION: "cn-test",
          OSS_AK: "test-ak",
          OSS_SK: "test-sk",
          FORCE_UPLOAD: String(forceUpload),
          REFRESH_ENTRY_URLS: String(entry),
        },
        stdio: "pipe",
      });
    run();
    if (incremental || unchanged) {
      await writeFile(log, "");
      if (!unchanged) {
        await writeFile(join(directory, "dist", "index.html"), "main");
        await rm(join(directory, "dist", "pypi", "old.html"));
        await rm(join(directory, "dist", "assets", "old.js"));
      }
      run();
    }
    return (await readFile(log, "utf8"))
      .split("\n")
      .filter(Boolean)
      .map((line) => JSON.parse(line));
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}

function option(call, name) {
  return call?.args[call.args.indexOf(name) + 1];
}

test("full deploy applies tiered cache policies and refreshes core URLs", async () => {
  const calls = await runDeploy({ entry: true });
  const home = calls.find((call) => call.args.includes("dist/index.html"));
  const download = calls.find((call) => call.args.includes("dist/download/index.html"));
  const catalog = calls.find((call) => call.args.includes("dist/ohos-pypi-ports/index.html"));
  const logo = calls.find((call) => call.args.includes("dist/logo.svg"));
  const pypi = calls.find((call) => call.args.includes("dist/pypi/"));
  const assets = calls.find((call) => call.args.includes("dist/assets/"));
  assert.equal(option(home, "--cache-control"), "public,max-age=3600");
  assert.equal(option(download, "--cache-control"), "public,max-age=3600");
  assert.equal(option(catalog, "--cache-control"), "public,max-age=3600");
  assert.equal(option(logo, "--cache-control"), "public,max-age=3600");
  assert.equal(option(pypi, "--cache-control"), "public,max-age=600");
  assert.equal(option(assets, "--cache-control"), "public,max-age=31536000,immutable");
  assert.ok(pypi.args.includes("--delete"));
  assert.ok(!assets.args.includes("--delete"));
  const refresh = calls.filter((call) => call.command.endsWith("aliyun"));
  assert.equal(refresh.length, 1);
  assert.equal(option(refresh[0], "--ObjectType"), "File");
  const urls = option(refresh[0], "--ObjectPath").split("\n");
  assert.deepEqual(
    urls.sort(),
    [
      "https://ohos-python.com/",
      "https://ohos-python.com/download/",
      "https://ohos-python.com/download/releases.json",
      "https://ohos-python.com/ohos-pypi-ports/",
      "https://ohos-python.com/pypi/packages.json",
      "https://ohos-python.com/pypi/simple/",
    ].sort(),
  );
});

test("scheduled and forced deployments can disable CDN refreshes", async () => {
  const scheduled = await runDeploy();
  assert.ok(!scheduled.some((call) => call.command.endsWith("aliyun")));
  const forced = await runDeploy({ forceUpload: true });
  assert.ok(forced.some((call) => call.args[0] === "sync"));
  assert.ok(!forced.some((call) => call.command.endsWith("aliyun")));
});

test("incremental deploy uploads same-size changes and refreshes only the changed URL", async () => {
  const calls = await runDeploy({ incremental: true, entry: true });
  const uploads = calls.filter((call) => call.args[0] === "cp");
  assert.equal(uploads.length, 1);
  assert.ok(uploads[0].args.includes("dist/index.html"));
  assert.equal(option(uploads[0], "--cache-control"), "public,max-age=3600");
  assert.ok(!calls.some((call) => call.args[0] === "sync"));
  const removals = calls.filter((call) => call.args[0] === "rm");
  assert.equal(removals.length, 1);
  assert.ok(removals[0].args.includes("oss://ohos-python/pypi/old.html"));
  assert.ok(!calls.some((call) => call.args.includes("oss://ohos-python/assets/old.js")));
  const refresh = calls.filter((call) => call.command.endsWith("aliyun"));
  assert.equal(refresh.length, 1);
  assert.equal(option(refresh[0], "--ObjectType"), "File");
  assert.equal(option(refresh[0], "--ObjectPath"), "https://ohos-python.com/");
});

test("unchanged incremental deployment skips uploads and CDN refreshes", async () => {
  const calls = await runDeploy({ unchanged: true, entry: true });
  assert.deepEqual(calls, []);
});
