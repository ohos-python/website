<script setup vapor>
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from "vue";
import { t } from "./preferences.mjs";
import { availableVariants, createInstallCommand, installMethods } from "./install.mjs";
import { fallbackSnapshot, loadReleases } from "./releases.mjs";
import { copyText } from "./clipboard.mjs";
import { highlightShell } from "./shell-highlight.mjs";

const method = ref("archive");
const snapshot = ref(structuredClone(fallbackSnapshot));
const selectedVersion = ref(fallbackSnapshot.releases[0].version);
const variant = ref("regular");
const toast = ref("");
let timer;

const release = computed(
  () =>
    snapshot.value.releases.find((item) => item.version === selectedVersion.value) ||
    snapshot.value.releases[0],
);
const variants = computed(() => availableVariants(release.value));
const command = computed(() =>
  createInstallCommand({ method: method.value, release: release.value, variant: variant.value }),
);
const highlightedCommand = computed(() => highlightShell(command.value));
const variantLabel = computed(() => t(`download.${variant.value}`));

watch(
  release,
  (value) => {
    if (!variants.value.includes(variant.value)) variant.value = variants.value[0] || "regular";
    if (value && selectedVersion.value !== value.version) selectedVersion.value = value.version;
  },
  { immediate: true },
);

function onMethodKeydown(event) {
  if (!["ArrowRight", "ArrowLeft", "Home", "End"].includes(event.key)) return;
  event.preventDefault();
  const index =
    event.key === "Home"
      ? 0
      : event.key === "End"
        ? installMethods.length - 1
        : (installMethods.indexOf(method.value) +
            (event.key === "ArrowRight" ? 1 : -1) +
            installMethods.length) %
          installMethods.length;
  method.value = installMethods[index];
  void nextTick(() => document.getElementById(`method-${method.value}`)?.focus());
}
async function copyCommand() {
  clearTimeout(timer);
  try {
    await copyText(command.value);
    toast.value = t("action.copied");
  } catch {
    toast.value = t("action.copyFailed");
  }
  timer = setTimeout(() => {
    toast.value = "";
  }, 3500);
}
onMounted(async () => {
  const loaded = await loadReleases();
  snapshot.value = loaded;
  if (!loaded.releases.some((item) => item.version === selectedVersion.value))
    selectedVersion.value = loaded.releases[0].version;
});
onUnmounted(() => clearTimeout(timer));
</script>

<template>
  <main id="main" class="shell download-main">
    <section class="download-intro">
      <h1>{{ t("download.title") }}</h1>
      <p>{{ t("download.description") }}</p>
    </section>

    <section class="download-picker" :aria-label="t('download.method')">
      <div
        class="method-tabs"
        role="tablist"
        :aria-label="t('download.method')"
        @keydown="onMethodKeydown"
      >
        <button
          v-for="item in installMethods"
          :key="item"
          :id="`method-${item}`"
          role="tab"
          :aria-selected="method === item"
          aria-controls="download-panel"
          :tabindex="method === item ? 0 : -1"
          @click="method = item"
        >
          {{ t(`download.${item}Tab`) }}
        </button>
      </div>
      <div class="release-selectors">
        <label for="python-version"
          ><span>{{ t("download.version") }}</span
          ><select id="python-version" v-model="selectedVersion">
            <option v-for="item in snapshot.releases" :key="item.version" :value="item.version">
              {{ item.version }}
            </option>
          </select></label
        >
        <label for="python-variant"
          ><span>{{ t("download.variant") }}</span
          ><select id="python-variant" v-model="variant">
            <option v-for="item in variants" :key="item" :value="item">
              {{ t(`download.${item}`) }}
            </option>
          </select></label
        >
      </div>
    </section>

    <section
      id="download-panel"
      class="download-panel"
      role="tabpanel"
      :aria-labelledby="`method-${method}`"
    >
      <div class="download-panel-copy">
        <h2>{{ t(`download.${method}Title`) }}</h2>
        <p>{{ t(`download.${method}Description`) }}</p>
        <p class="selected-release">
          {{ t("download.selected", { version: release.version, variant: variantLabel }) }}
        </p>
        <a
          class="text-link"
          :href="
            method === 'uv'
              ? 'https://github.com/ohos-python/ohos-uv'
              : 'https://github.com/ohos-python/ohos-python/releases'
          "
          >{{ t(method === "uv" ? "download.uvLink" : "download.releaseLink") }} ↗</a
        >
      </div>
      <div class="download-command">
        <div class="command-heading">
          <span>{{ t("download.command") }}</span
          ><button id="copy-command" @click="copyCommand">{{ t("action.copy") }}</button>
        </div>
        <pre
          id="install-command"
          tabindex="0"
        ><code><template v-for="(line, lineIndex) in highlightedCommand" :key="lineIndex"><span class="code-line"><span v-for="(token, tokenIndex) in line" :key="tokenIndex" :class="`token-${token.className}`">{{ token.text }}</span></span>{{ lineIndex < highlightedCommand.length - 1 ? "\n" : "" }}</template></code></pre>
      </div>
    </section>
  </main>
  <div role="status" class="toast" :hidden="!toast">{{ toast }}</div>
</template>
