export const fallbackRelease = {
  version: "3.15.3",
  tag: "20261218",
  variants: {
    regular: {
      filename: "cpython-3.15.3+20261218-aarch64-unknown-linux-ohos-install_only.tar.gz",
      url: "https://github.com/ohos-python/ohos-python/releases/download/20261218/cpython-3.15.3%2B20261218-aarch64-unknown-linux-ohos-install_only.tar.gz",
    },
    freethreaded: {
      filename:
        "cpython-3.15.3+20261218-aarch64-unknown-linux-ohos-freethreaded-install_only.tar.gz",
      url: "https://github.com/ohos-python/ohos-python/releases/download/20261218/cpython-3.15.3%2B20261218-aarch64-unknown-linux-ohos-freethreaded-install_only.tar.gz",
    },
  },
};

export const fallbackSnapshot = {
  generatedAt: "2026-12-18T14:42:33Z",
  releases: [fallbackRelease],
  uv: {
    tag: "v0.13.9-6",
    filename: "uv-0.13.9-6-aarch64-unknown-linux-ohos.tar.gz",
    url: "https://github.com/ohos-python/ohos-uv/releases/download/v0.13.9-6/uv-0.13.9-6-aarch64-unknown-linux-ohos.tar.gz",
  },
};

function usableAsset(asset) {
  return asset && typeof asset.filename === "string" && (asset.url || "").startsWith("https://");
}

export function usableSnapshot(data) {
  return (
    data &&
    Array.isArray(data.releases) &&
    data.releases.length > 0 &&
    data.releases.every(
      (release) =>
        typeof release.version === "string" &&
        typeof release.tag === "string" &&
        usableAsset(release.variants?.regular),
    ) &&
    usableAsset(data.uv)
  );
}

export async function loadReleases({ fetcher = fetch } = {}) {
  try {
    const response = await fetcher("/download/releases.json", {
      cache: "no-cache",
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) throw new Error(`Release snapshot returned ${response.status}`);
    const data = await response.json();
    if (!usableSnapshot(data)) throw new Error("Release snapshot is incomplete");
    return data;
  } catch {
    return structuredClone(fallbackSnapshot);
  }
}
