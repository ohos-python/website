<script setup vapor>
import { locale, t } from "./preferences.mjs";
import { portsRepositoryUrl, projectDoc } from "./paths.mjs";
</script>

<template>
  <footer class="site-footer">
    <div class="shell footer">
      <nav class="footer-links" :aria-label="t('footer.resources')">
        <a :href="projectDoc(locale)">{{ t("footer.python") }} ↗</a>
        <a :href="projectDoc(locale, 'ohos-uv')">{{ t("footer.uv") }} ↗</a>
        <a :href="portsRepositoryUrl"
          >{{ t("pypi.repositoryLink") }} <span aria-hidden="true">↗</span></a
        >
      </nav>
    </div>
  </footer>
</template>
