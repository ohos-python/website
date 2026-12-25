<script setup vapor>
import { computed, onMounted, ref } from "vue";
import { t, theme } from "./preferences.mjs";
import { availableVariants } from "./install.mjs";
import { fallbackSnapshot, loadReleases } from "./releases.mjs";

const releases = ref(fallbackSnapshot.releases);
const featured = computed(() => releases.value[0]);
const otherReleases = computed(() => releases.value.slice(1));
const variants = computed(() =>
  availableVariants(featured.value).map((variant) => t(`download.${variant}`)),
);

onMounted(async () => {
  const snapshot = await loadReleases();
  releases.value = snapshot.releases;
});
</script>

<template>
  <main id="main" class="home-main">
    <section class="shell home-hero" aria-labelledby="home-title">
      <div class="hero-copy">
        <h1 id="home-title">
          {{ t("home.title") }}<br /><span>{{ t("home.titleAccent") }}</span>
        </h1>
        <p class="home-description">{{ t("home.description") }}</p>
        <div class="hero-actions">
          <a class="button primary" href="/download/"
            >{{ t("home.primary") }} <span aria-hidden="true">↓</span></a
          >
          <a class="button ghost" href="/ohos-pypi-ports/">{{ t("home.secondary") }}</a>
        </div>
      </div>
      <aside class="release-visual" :aria-label="t('home.releaseEyebrow')">
        <div class="release-card-top">
          <img
            :src="theme === 'dark' ? '/logo-dark.svg' : '/logo.svg'"
            width="52"
            height="52"
            alt=""
          />
          <span class="release-status"
            ><span aria-hidden="true"></span>{{ t("home.releaseStatus") }}</span
          >
        </div>
        <p class="release-kicker">{{ t("home.releaseEyebrow") }}</p>
        <h2>
          CPython <span>{{ featured.version }}</span>
        </h2>
        <p class="release-build">{{ t("home.releaseBuild", { tag: featured.tag }) }}</p>
        <dl class="release-facts">
          <div>
            <dt>{{ t("download.platform") }}</dt>
            <dd class="target-triple">aarch64-unknown-linux-ohos</dd>
          </div>
          <div>
            <dt>{{ t("download.variant") }}</dt>
            <dd>{{ variants.join("/") }}</dd>
          </div>
        </dl>
        <div class="release-versions">
          <span>{{ t("home.releaseVersions") }}</span>
          <ul>
            <li v-for="release in otherReleases" :key="release.version">{{ release.version }}</li>
          </ul>
        </div>
      </aside>
    </section>
  </main>
</template>
