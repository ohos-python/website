export const siteOrigin = "https://ohos-python.com";
export const simpleIndexUrl = `${siteOrigin}/pypi/simple`;
export const primaryIndexUrl = "https://pypi.org/simple";
export const pythonProjectUrl = "https://github.com/ohos-python/ohos-python";
export const uvProjectUrl = "https://github.com/ohos-python/ohos-uv";
export const portsRepositoryUrl = "https://github.com/ohos-python/ohos-pypi-ports";

export function projectDoc(locale, project = "ohos-python") {
  const file = locale === "zh-CN" ? "README.zh-CN.md" : "README.md";
  return `https://github.com/ohos-python/${project}/blob/main/${file}`;
}

export function pipInstallCommand(requirement = "<package>") {
  return `pip install --index-url ${primaryIndexUrl} \\\n    --extra-index-url ${simpleIndexUrl} \\\n    --prefer-binary ${requirement}`;
}

export const pipConfig = `[global]\nindex-url = ${primaryIndexUrl}\nextra-index-url = ${simpleIndexUrl}\nprefer-binary = true`;
export const uvInstallCommand = `uv pip install --default-index ${primaryIndexUrl} \\\n    --extra-index-url ${simpleIndexUrl} <package>`;
export const uvProjectConfig = `[[tool.uv.index]]\nurl = "${simpleIndexUrl}"`;

export function packageInstallCommand(pkg) {
  const requirement = pkg.version ? `${pkg.name}==${pkg.version}` : pkg.name;
  return pipInstallCommand(`"${requirement}"`);
}
