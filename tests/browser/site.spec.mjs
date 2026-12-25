import { test, expect } from "@playwright/test";

test("home uses the Python visual identity and preserves language and theme", async ({
  browser,
  baseURL,
}) => {
  const context = await browser.newContext({ locale: "en-US", colorScheme: "light" });
  try {
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto(baseURL);
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(page.locator("h1")).toContainText("Python for");
    await expect(page.locator("body")).toHaveCSS("background-color", "rgb(246, 248, 247)");
    await expect(page.locator(".release-visual")).toHaveCSS(
      "background-color",
      "rgb(255, 255, 255)",
    );
    await expect(page.locator(".release-visual h2")).toContainText("3.15.3");
    await expect(page.locator(".release-facts .target-triple")).toHaveText(
      "aarch64-unknown-linux-ohos",
    );
    await expect(page.locator(".release-facts dt").first()).toHaveText("Target platform");
    await expect(page.locator(".release-facts")).toContainText("Default/Free-threaded");
    await expect(page.locator(".release-facts dd").nth(1)).toHaveCSS("font-weight", "400");
    await expect(page.locator(".release-versions li")).toHaveText([
      "3.14.11",
      "3.13.18",
      "3.12.16",
      "3.16.0a2",
    ]);
    await expect(page.getByRole("link", { name: "Download Python" })).toHaveAttribute(
      "href",
      "/download/",
    );
    await expect(page.getByRole("link", { name: "Explore PyPI ports" })).toHaveAttribute(
      "href",
      "/ohos-pypi-ports/",
    );
    await expect(page.locator(".release-visual a")).toHaveCount(0);
    await expect(page.locator(".hero-actions")).toHaveCount(1);
    await expect(page.locator(".project-grid")).toHaveCount(0);
    await expect(page.locator(".hero-actions .ghost")).not.toContainText("↗");
    await expect(page.locator(".site-footer .brand, .footer-intro")).toHaveCount(0);
    await expect(page.locator(".footer-links a")).toHaveCount(3);
    await expect(page.locator(".footer-links a").nth(2)).toHaveAttribute(
      "href",
      "https://github.com/ohos-python/ohos-pypi-ports",
    );
    await expect(page.locator(".footer-links a").nth(2)).toContainText("Port third-party packages");
    expect(
      await page
        .locator(".home-main a")
        .evaluateAll(
          (links) => links.filter((link) => link.getAttribute("href") === "/download/").length,
        ),
    ).toBe(1);
    await page.getByLabel("Toggle color theme").click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await page.locator("#language").click();
    await page.getByRole("menuitemradio", { name: "简体中文", exact: true }).click();
    await expect(page.locator("h1")).toHaveText("Python forOpenHarmony");
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("lang", "zh-CN");
    await expect(page.locator(".release-facts dt").first()).toHaveText("目标平台");
    await expect(page.locator(".release-facts")).toContainText("默认构建/自由线程");
    expect(errors).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
  } finally {
    await context.close();
  }
});

test("download methods, versions, variants, and clipboard work", async ({ browser, baseURL }) => {
  const context = await browser.newContext({
    locale: "en-US",
    permissions: ["clipboard-read", "clipboard-write"],
  });
  try {
    const page = await context.newPage();
    await page.goto(new URL("/download/", baseURL).href);
    await expect(page.locator(".site-footer")).toHaveCount(0);
    await expect(page.locator("h1")).toHaveText("Download Python");
    await expect(page.locator(".download-panel-copy > .release-kicker")).toHaveCount(0);
    await expect(page.getByRole("tab", { name: "Binary", exact: true })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await expect(page.locator("#install-command")).toContainText("curl -fL");
    await expect(page.locator("#install-command")).toContainText(
      '-o "cpython-3.15.3+20261218-aarch64-unknown-linux-ohos-install_only.tar.gz"',
    );
    await expect(page.locator("#python-variant option")).toHaveText(["Default", "Free-threaded"]);
    await page.locator("#python-variant").selectOption("freethreaded");
    await expect(page.locator("#install-command")).toContainText(
      "freethreaded-install_only.tar.gz",
    );
    await page.getByRole("tab", { name: "uv", exact: true }).click();
    await expect(page.locator("#install-command")).toHaveText(
      "uv python install 3.15.3+freethreaded",
    );
    await page.locator("#copy-command").click();
    await expect
      .poll(() => page.evaluate(() => navigator.clipboard.readText()))
      .toBe("uv python install 3.15.3+freethreaded");
    await page.locator("#method-uv").focus();
    await page.keyboard.press("ArrowRight");
    await expect(page.locator("#method-archive")).toBeFocused();
    await page.locator("#language").click();
    await page.getByRole("menuitemradio", { name: "简体中文", exact: true }).click();
    await expect(page.locator("#python-variant option")).toHaveText(["默认构建", "自由线程"]);
  } finally {
    await context.close();
  }
});

test("catalog prioritizes package name matches over description matches", async ({
  page,
  baseURL,
}) => {
  const makePackage = (name, description = "") => ({
    name,
    normalized: name,
    description,
    version: "1.0.0",
    pythonTags: [],
  });
  await page.route("**/pypi/packages.json", (route) =>
    route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({
        generatedAt: "2026-12-24T00:00:00.000Z",
        packages: [
          makePackage("adrt", "Fast approximate discrete Radon transform for NumPy arrays"),
          makePackage("fasttext-numpy2"),
          makePackage("numpy"),
          makePackage("numpy-allocator"),
          makePackage("numpyx"),
          makePackage("six"),
        ],
      }),
    }),
  );
  await page.goto(new URL("/ohos-pypi-ports/", baseURL).href);
  await expect(page.locator("#package-total")).toHaveText("6");
  await page.getByLabel("搜索软件包", { exact: true }).fill("numpy");
  await expect(page.locator(".package-card h2")).toHaveText([
    "numpy",
    "numpy-allocator",
    "numpyx",
    "fasttext-numpy2",
    "adrt",
  ]);
});

test("catalog searches real snapshot data and Simple pages contain only package metadata", async ({
  page,
  baseURL,
}, testInfo) => {
  await page.goto(new URL("/ohos-pypi-ports/", baseURL).href);
  await expect(page.locator(".site-footer")).toHaveCount(0);
  await expect(page.locator(".pypi-masthead-links button")).toHaveCount(1);
  await expect(page.locator(".pypi-masthead-links a")).toHaveAttribute(
    "href",
    "https://github.com/ohos-python/ohos-pypi-ports",
  );
  await expect(page.locator("#source-toggle")).toContainText("如何使用");
  await expect(page.locator(".pypi-masthead-links a")).toContainText("参与三方库移植");
  await expect(page.locator("h1")).toHaveText("PyPI 移植包");
  await expect(page.locator("#package-total")).not.toHaveText("—");
  const packageCount = Number(await page.locator("#package-total").innerText());
  expect(packageCount).toBeGreaterThan(0);
  await expect(page.locator("#source-guide-dialog")).not.toBeVisible();
  await expect(page.locator("#source-toggle")).toHaveAttribute("aria-expanded", "false");
  await expect(page.locator("#source-toggle")).toHaveAttribute("aria-haspopup", "dialog");
  await expect(page.locator("#source-toggle svg")).toHaveCount(1);
  expect(
    await page
      .locator("#source-toggle")
      .evaluate((button) => button.lastElementChild?.tagName.toLowerCase()),
  ).toBe("svg");
  await page.locator("#source-toggle").click();
  await expect(page.locator("#source-toggle")).toHaveAttribute("aria-expanded", "true");
  await expect(page.locator("#source-guide-dialog")).toBeVisible();
  await expect(page.locator(".source-kicker, .source-index-link")).toHaveCount(0);
  await expect(page.locator("#source-title")).toHaveText("OpenHarmony PyPI 附加源");
  await expect(page.locator("#source-command")).toContainText(
    "--index-url https://pypi.org/simple",
  );
  await expect(page.locator("#source-command")).toContainText(
    "--extra-index-url https://ohos-python.com/pypi/simple",
  );
  await expect(page.locator("#source-command")).toContainText("--prefer-binary <package>");
  await expect(page.locator("#source-config")).toContainText(
    "extra-index-url = https://ohos-python.com/pypi/simple",
  );
  await expect(page.getByRole("tab", { name: "pip", exact: true })).toHaveCSS("min-height", "40px");
  await page.getByRole("tab", { name: "uv", exact: true }).click();
  await expect(page.locator("#source-command")).toContainText(
    "uv pip install --default-index https://pypi.org/simple",
  );
  await expect(page.locator("#source-config")).toContainText("[[tool.uv.index]]");
  await expect(page.locator("#source-config")).toContainText(
    'url = "https://ohos-python.com/pypi/simple"',
  );
  await page.keyboard.press("Escape");
  await expect(page.locator("#source-guide-dialog")).not.toBeVisible();
  await expect(page.locator("#source-toggle")).toHaveAttribute("aria-expanded", "false");
  await page.getByLabel("搜索软件包", { exact: true }).fill("unicodedata2");
  await expect(page.locator(".package-card")).toHaveCount(1);
  await expect(page.locator(".package-card h2")).toHaveText("unicodedata2");
  await expect(page.locator(".package-list-header span")).toHaveText([
    "三方库",
    "版本",
    "ABI",
    "安装命令",
  ]);
  await expect(page.locator(".package-card .package-tag")).toHaveText([
    "cp312",
    "cp313",
    "cp314",
    "cp315",
  ]);
  await expect(page.locator(".package-card .package-release a")).toHaveCount(0);
  if (testInfo.project.name === "desktop") {
    expect(
      await page.locator(".package-card").evaluate((card) => {
        const versionY = card.querySelector(".package-version").getBoundingClientRect().y;
        const tagY = card.querySelector(".package-tag").getBoundingClientRect().y;
        return Math.abs(versionY - tagY);
      }),
    ).toBeLessThan(0.5);
  }
  await expect(page.locator(".package-card .package-copy")).toHaveText("⧉复制");
  await expect(page.locator(".package-card .package-copy")).toHaveCSS(
    "grid-column-start",
    testInfo.project.name === "desktop" ? "4" : "2",
  );
  await expect(page).toHaveURL(/q=unicodedata2/);
  await page.locator(".package-card h2 a").click();
  await expect(page).toHaveURL(/\/pypi\/simple\/unicodedata2\/$/);
  await expect(page.locator("script")).toHaveCount(0);
  await expect(page.locator("#app")).toHaveCount(0);
  const links = page.locator("body > a");
  await expect(links).not.toHaveCount(0);
  for (const link of await links.all()) {
    const href = await link.getAttribute("href");
    expect(href.startsWith("https://pypi.cnb.cool/")).toBe(true);
    expect(href).toContain("#sha256=");
  }
  await page.goto(new URL("/pypi/simple/", baseURL).href);
  await expect(page.locator("body > a")).toHaveCount(packageCount);
  await expect(page.locator('a[href="/pypi/simple/pymupdf/"]')).toHaveText("PyMuPDF");
});

test("static pages remain readable without JavaScript", async ({ browser, baseURL }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  try {
    const page = await context.newPage();
    await page.goto(baseURL);
    await expect(page.locator("h1")).toContainText("Python for");
    await expect(page.locator(".footer-links a")).toHaveCount(3);
    await page.goto(new URL("/download/", baseURL).href);
    await expect(page.locator(".site-footer")).toHaveCount(0);
    await expect(page.locator("#static-uv-command")).toHaveText("uv python install 3.15.3");
    await expect(page.locator("#static-archive-command")).toContainText("curl -fL");
    await page.goto(new URL("/ohos-pypi-ports/", baseURL).href);
    await expect(page.locator(".site-footer")).toHaveCount(0);
    await expect(page.locator("h1")).toHaveText("PyPI ports");
    await expect(page.locator(".static-source-guide")).not.toHaveAttribute("open", "");
    await expect(page.locator(".static-package-list li")).toHaveCount(24);
  } finally {
    await context.close();
  }
});

test("home, download, and catalog fit a 320px viewport", async ({ page, baseURL }) => {
  await page.setViewportSize({ width: 320, height: 844 });
  for (const path of ["/", "/download/", "/ohos-pypi-ports/"]) {
    await page.goto(new URL(path, baseURL).href);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
  }
});
