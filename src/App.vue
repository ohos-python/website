<script setup vapor>
import { watch } from "vue";
import HomePage from "./HomePage.vue";
import DownloadPage from "./DownloadPage.vue";
import PypiPage from "./PypiPage.vue";
import SiteFooter from "./SiteFooter.vue";
import SiteHeader from "./SiteHeader.vue";
import { locale, t } from "./preferences.mjs";

const page = location.pathname.startsWith("/download/")
  ? "download"
  : location.pathname.startsWith("/ohos-pypi-ports/")
    ? "pypi"
    : "home";

watch(
  locale,
  () => {
    document.title =
      page === "download"
        ? t("download.pageTitle")
        : page === "pypi"
          ? t("pypi.pageTitle")
          : "ohos-python · Python for OpenHarmony";
    document
      .querySelector('meta[name="description"]')
      ?.setAttribute(
        "content",
        page === "download"
          ? t("download.description")
          : page === "pypi"
            ? t("pypi.description")
            : t("home.description"),
      );
  },
  { immediate: true },
);
</script>

<template>
  <a class="skip" href="#main">{{ t("action.skip") }}</a>
  <SiteHeader :current="page" />
  <HomePage v-if="page === 'home'" />
  <DownloadPage v-else-if="page === 'download'" />
  <PypiPage v-else />
  <SiteFooter v-if="page === 'home'" />
</template>
