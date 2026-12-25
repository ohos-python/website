import assert from "node:assert/strict";
import { test } from "vite-plus/test";
import { messages, normalizeLocale, translate } from "../src/i18n.mjs";

test("English and Chinese expose the same translation keys", () => {
  assert.deepEqual(Object.keys(messages.en).sort(), Object.keys(messages["zh-CN"]).sort());
  assert.equal(normalizeLocale("zh-Hans-CN"), "zh-CN");
  assert.equal(normalizeLocale("en-US"), "en");
  assert.equal(
    translate("zh-CN", "pypi.results", { shown: 2, total: 4 }),
    "共 4 个软件包，当前匹配 2 个",
  );
});
