import { ref, watch } from "vue";
import { normalizeLocale, supportedLocales, translate } from "./i18n.mjs";

function initialLocale() {
  try {
    const saved = localStorage.getItem("ohos-python-locale");
    if (supportedLocales.includes(saved)) return saved;
  } catch {}
  const languages = navigator.languages?.length ? navigator.languages : [navigator.language];
  return languages.some((language) => normalizeLocale(language) === "zh-CN") ? "zh-CN" : "en";
}

function initialTheme() {
  try {
    const saved = localStorage.getItem("theme");
    if (["light", "dark"].includes(saved)) return saved;
  } catch {}
  return globalThis.matchMedia?.("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

export const locale = ref(initialLocale());
export const theme = ref(initialTheme());
export const t = (key, params) => translate(locale.value, key, params);

export function toggleTheme() {
  theme.value = theme.value === "dark" ? "light" : "dark";
}

watch(
  locale,
  (value) => {
    document.documentElement.lang = value;
    try {
      localStorage.setItem("ohos-python-locale", value);
    } catch {}
  },
  { immediate: true },
);

watch(
  theme,
  (value) => {
    document.documentElement.dataset.theme = value;
    if (document.body) document.body.dataset.theme = value;
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute("content", value === "dark" ? "#0E1917" : "#F6F8F7");
    try {
      localStorage.setItem("theme", value);
    } catch {}
  },
  { immediate: true },
);
