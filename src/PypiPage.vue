<script setup vapor>
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from "vue";
import { locale, t } from "./preferences.mjs";
import {
  packageInstallCommand,
  pipConfig,
  pipInstallCommand,
  portsRepositoryUrl,
  uvInstallCommand,
  uvProjectConfig,
} from "./paths.mjs";
import { copyText } from "./clipboard.mjs";
import { questionIconPaths } from "./icons.mjs";

const PAGE_SIZE = 24;
const params = new URLSearchParams(location.search);
const packages = ref([]);
const query = ref(params.get("q") || "");
const page = ref(Math.max(1, Number.parseInt(params.get("page"), 10) || 1));
const generatedAt = ref("");
const loading = ref(true);
const error = ref(false);
const guideDialog = ref(null);
const toast = ref("");
let timer;

const filtered = computed(() => {
  const needle = query.value.trim().toLowerCase();
  if (!needle) return packages.value;
  return packages.value
    .filter((pkg) =>
      `${pkg.name} ${pkg.normalized} ${pkg.description}`.toLowerCase().includes(needle),
    )
    .sort((a, b) => packageSearchRank(a, needle) - packageSearchRank(b, needle));
});
function packageSearchRank(pkg, query) {
  const name = pkg.name.toLowerCase();
  const normalized = pkg.normalized.toLowerCase();
  if (name === query || normalized === query) return 0;
  if (name.startsWith(query) || normalized.startsWith(query)) return 1;
  if (name.includes(query) || normalized.includes(query)) return 2;
  return 3;
}
const pageCount = computed(() => Math.max(1, Math.ceil(filtered.value.length / PAGE_SIZE)));
const visiblePackages = computed(() =>
  filtered.value.slice((page.value - 1) * PAGE_SIZE, page.value * PAGE_SIZE),
);
const managers = ["pip", "uv"];
const manager = ref("pip");
const guideOpen = ref(false);
const sourceCommand = computed(() =>
  manager.value === "pip" ? pipInstallCommand() : uvInstallCommand,
);
const sourceConfig = computed(() => (manager.value === "pip" ? pipConfig : uvProjectConfig));
const sourceConfigFile = computed(() =>
  manager.value === "pip" ? "~/.config/pip/pip.conf" : "pyproject.toml",
);

watch(query, () => {
  page.value = 1;
});
watch(pageCount, (count) => {
  if (page.value > count) page.value = count;
});
watch([query, page], () => {
  const next = new URL(location.href);
  if (query.value) next.searchParams.set("q", query.value);
  else next.searchParams.delete("q");
  if (page.value > 1) next.searchParams.set("page", String(page.value));
  else next.searchParams.delete("page");
  history.replaceState(history.state, "", next);
});
watch(locale, () => {
  toast.value = "";
});

function openGuide() {
  guideOpen.value = true;
  guideDialog.value?.showModal();
}
function closeGuide() {
  if (guideDialog.value?.open) guideDialog.value.close();
}
function onDialogClick(event) {
  if (event.target !== guideDialog.value) return;
  const rect = guideDialog.value.getBoundingClientRect();
  if (
    event.clientX < rect.left ||
    event.clientX > rect.right ||
    event.clientY < rect.top ||
    event.clientY > rect.bottom
  )
    closeGuide();
}
function onManagerKeydown(event) {
  if (!["ArrowRight", "ArrowLeft", "Home", "End"].includes(event.key)) return;
  event.preventDefault();
  const index =
    event.key === "Home"
      ? 0
      : event.key === "End"
        ? managers.length - 1
        : (managers.indexOf(manager.value) +
            (event.key === "ArrowRight" ? 1 : -1) +
            managers.length) %
          managers.length;
  manager.value = managers[index];
  void nextTick(() => document.getElementById(`source-tab-${manager.value}`)?.focus());
}
function formatDate(value) {
  return value
    ? new Date(value).toLocaleDateString(locale.value, {
        year: "numeric",
        month: "short",
        day: "numeric",
      })
    : "—";
}
async function load() {
  loading.value = true;
  error.value = false;
  try {
    const response = await fetch("/pypi/packages.json", {
      cache: "no-cache",
      signal: AbortSignal.timeout(15000),
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = await response.json();
    if (!Array.isArray(data.packages)) throw new Error("Invalid package snapshot");
    packages.value = data.packages;
    generatedAt.value = data.generatedAt;
  } catch {
    error.value = true;
  } finally {
    loading.value = false;
  }
}
async function copy(text) {
  clearTimeout(timer);
  try {
    await copyText(text);
    toast.value = t("action.copied");
  } catch {
    toast.value = t("action.copyFailed");
  }
  timer = setTimeout(() => {
    toast.value = "";
  }, 3500);
}
onMounted(() => {
  void load();
});
onUnmounted(() => clearTimeout(timer));
</script>

<template>
  <main id="main" class="pypi-main">
    <section class="pypi-masthead">
      <div class="shell pypi-masthead-inner">
        <div>
          <h1>{{ t("pypi.title") }}</h1>
          <p>{{ t("pypi.description") }}</p>
        </div>
        <div class="pypi-masthead-links">
          <button
            id="source-toggle"
            class="source-toggle"
            :aria-expanded="guideOpen"
            aria-haspopup="dialog"
            aria-controls="source-guide-dialog"
            @click="openGuide"
          >
            {{ t("pypi.sourceToggle") }}
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path v-for="path in questionIconPaths" :key="path.d" v-bind="path" />
            </svg>
          </button>
          <a :href="portsRepositoryUrl"
            >{{ t("pypi.repositoryLink") }} <span aria-hidden="true">↗</span></a
          >
        </div>
      </div>
    </section>

    <section class="shell catalog-section">
      <div class="catalog-toolbar">
        <label class="package-search">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-4-4" />
          </svg>
          <input
            id="package-search"
            v-model="query"
            type="search"
            :placeholder="t('pypi.searchPlaceholder')"
            :aria-label="t('pypi.search')"
          />
        </label>
        <div class="catalog-snapshot">
          <strong id="package-total">{{ loading ? "—" : packages.length }}</strong
          ><span>{{ t("pypi.packages") }}</span
          ><small
            >{{ t("pypi.updated") }} ·
            <time :datetime="generatedAt">{{ formatDate(generatedAt) }}</time></small
          >
        </div>
      </div>
      <dialog
        ref="guideDialog"
        id="source-guide-dialog"
        class="source-guide-dialog"
        aria-labelledby="source-title"
        @close="guideOpen = false"
        @cancel.prevent="closeGuide"
        @click="onDialogClick"
      >
        <button class="source-dialog-close" :aria-label="t('action.close')" @click="closeGuide">
          ×
        </button>
        <section class="source-guide">
          <div class="source-guide-heading">
            <h2 id="source-title">{{ t("pypi.sourceTitle") }}</h2>
            <p>{{ t("pypi.sourceDescription") }}</p>
          </div>
          <div
            class="source-tabs"
            role="tablist"
            :aria-label="t('pypi.sourceMethods')"
            @keydown="onManagerKeydown"
          >
            <button
              v-for="item in managers"
              :key="item"
              :id="`source-tab-${item}`"
              role="tab"
              :aria-selected="manager === item"
              aria-controls="source-panels"
              :tabindex="manager === item ? 0 : -1"
              @click="manager = item"
            >
              {{ item }}
            </button>
          </div>
          <div
            id="source-panels"
            class="source-panels"
            role="tabpanel"
            :aria-labelledby="`source-tab-${manager}`"
          >
            <article class="source-panel">
              <div class="source-panel-heading">
                <div>
                  <h3>{{ t("pypi.sourceOneOff") }}</h3>
                  <span>{{ t("download.command") }}</span>
                </div>
                <button id="copy-source-command" @click="copy(sourceCommand)">
                  {{ t("action.copy") }}
                </button>
              </div>
              <pre id="source-command" tabindex="0">{{ sourceCommand }}</pre>
            </article>
            <article class="source-panel">
              <div class="source-panel-heading">
                <div>
                  <h3>{{ t("pypi.sourcePersistent") }}</h3>
                  <span>{{ sourceConfigFile }}</span>
                </div>
                <button id="copy-source-config" @click="copy(sourceConfig)">
                  {{ t("action.copy") }}
                </button>
              </div>
              <pre id="source-config" tabindex="0">{{ sourceConfig }}</pre>
            </article>
          </div>
          <div class="source-notes">
            <p>{{ t("pypi.sourceExtraNote") }}</p>
            <p v-if="manager === 'pip'">{{ t("pypi.sourceBinaryNote") }}</p>
          </div>
        </section>
      </dialog>
      <div class="results-line">
        <p id="result-count" role="status">
          {{
            loading
              ? t("pypi.loading")
              : t("pypi.results", { shown: filtered.length, total: packages.length })
          }}
        </p>
      </div>

      <div v-if="loading" class="catalog-message">{{ t("pypi.loading") }}</div>
      <div v-else-if="error" class="catalog-message error-message">
        <h2>{{ t("pypi.errorTitle") }}</h2>
        <p>{{ t("pypi.errorText") }}</p>
        <button class="button" @click="load">{{ t("pypi.retry") }}</button>
      </div>
      <div v-else-if="!filtered.length" class="catalog-message">
        <h2>{{ t("pypi.emptyTitle") }}</h2>
        <p>{{ t("pypi.emptyText") }}</p>
        <button class="button" @click="query = ''">{{ t("pypi.clear") }}</button>
      </div>
      <div v-else id="package-grid" class="package-grid">
        <div class="package-list-header" aria-hidden="true">
          <span>{{ t("pypi.listPackage") }}</span>
          <span>{{ t("pypi.listVersion") }}</span>
          <span>ABI</span>
          <span>{{ t("pypi.listInstall") }}</span>
        </div>
        <article
          v-for="pkg in visiblePackages"
          :key="pkg.normalized"
          class="package-card"
          :data-name="pkg.normalized"
        >
          <div class="package-main">
            <div class="package-info">
              <h2>
                <a :href="`/pypi/simple/${pkg.normalized}/`">{{ pkg.name }}</a>
              </h2>
              <p class="package-description">{{ pkg.description || "—" }}</p>
            </div>
          </div>
          <div class="package-release">
            <strong class="package-version">{{ pkg.version || "—" }}</strong>
          </div>
          <div class="package-tags" :aria-label="t('pypi.pythonTags')">
            <span v-for="tag in pkg.pythonTags || []" :key="tag" class="package-tag">{{
              tag
            }}</span>
          </div>
          <button
            class="package-copy"
            :aria-label="t('pypi.copyPackage', { name: pkg.name })"
            @click="copy(packageInstallCommand(pkg))"
          >
            <span aria-hidden="true">⧉</span>{{ t("action.copy") }}
          </button>
        </article>
      </div>

      <nav
        v-if="!loading && !error && filtered.length"
        class="pagination"
        :aria-label="t('pagination.label')"
      >
        <button id="page-prev" :disabled="page === 1" @click="page--">
          ← {{ t("pypi.previous") }}
        </button>
        <span>{{ t("pypi.page", { page, count: pageCount }) }}</span>
        <button id="page-next" :disabled="page === pageCount" @click="page++">
          {{ t("pypi.next") }} →
        </button>
      </nav>
    </section>
  </main>
  <div role="status" class="toast" :hidden="!toast">{{ toast }}</div>
</template>
