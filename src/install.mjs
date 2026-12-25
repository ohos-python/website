export const installMethods = ["archive", "uv"];
export const buildVariants = ["regular", "freethreaded"];

export function availableVariants(release) {
  return buildVariants.filter((variant) => release?.variants?.[variant]);
}

export function createInstallCommand({ method = "archive", release, variant = "regular" }) {
  if (!release) return "";
  const selectedVariant = release.variants?.[variant] ? variant : "regular";
  if (method === "uv") {
    const suffix = selectedVariant === "freethreaded" ? "+freethreaded" : "";
    return `uv python install ${release.version}${suffix}`;
  }
  const asset = release.variants[selectedVariant];
  return [
    `curl -fL "${asset.url}" -o "${asset.filename}"`,
    `tar -zxf "${asset.filename}" -C "$HOME"`,
    'export PATH="$HOME/python/bin:$PATH"',
    "python3 --version",
  ].join("\n");
}
