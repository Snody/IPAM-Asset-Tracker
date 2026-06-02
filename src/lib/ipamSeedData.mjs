export const RAPTOR_IPAM_SCHEMA = "raptor-ipam-prototype-v1";
export const RAPTOR_IPAM_STORAGE_KEY = "raptor-ipam-prototype-state-v1";

const IPAM_DATA_ROOT = "data/ipam";
const FALLBACK_SEED_PATH = "data/raptor-ipam-data.json";
const BASE_STATE_KEYS = ["sites", "tenants", "rbac"];
const SITE_STATE_KEYS = ["sites", "tenants", "assetTemplates", "deviceTemplates", "firmwareTargets", "reservations", "rbac"];
const FULL_STATE_KEYS = [
  "sites",
  "tenants",
  "vrfs",
  "networks",
  "assets",
  "assetTemplates",
  "deviceTemplates",
  "firmwareTargets",
  "reservations",
  "changeLog",
  "rbac"
];

function defaultBaseUrl() {
  const viteBaseUrl = import.meta.env?.BASE_URL;
  if (viteBaseUrl) return viteBaseUrl;
  const modulePath = new URL(import.meta.url).pathname;
  const sourceRootIndex = modulePath.lastIndexOf("/src/lib/");
  if (sourceRootIndex >= 0) return modulePath.slice(0, sourceRootIndex + 1);
  return "/";
}

function normaliseBaseUrl(baseUrl = defaultBaseUrl()) {
  const value = String(baseUrl || "/").trim() || "/";
  return value.endsWith("/") ? value : `${value}/`;
}

function withCacheBust(url, cacheBust = false, now = Date.now) {
  if (!cacheBust) return url;
  const separator = url.includes("?") ? "&" : "?";
  return `${url}${separator}v=${encodeURIComponent(String(now()))}`;
}

function nowMs() {
  return typeof performance !== "undefined" && typeof performance.now === "function" ? performance.now() : Date.now();
}

async function timedSeedLoad(label, options = {}, loader) {
  const start = nowMs();
  try {
    return await loader();
  } finally {
    if (options.debugTiming !== false && typeof console !== "undefined" && typeof console.debug === "function") {
      console.debug(`[RAPTOR seed] ${label} loaded in ${Math.round(nowMs() - start)}ms`);
    }
  }
}

function joinUrl(baseUrl, relativePath) {
  const cleanPath = String(relativePath || "").replace(/^\/+/, "");
  return `${normaliseBaseUrl(baseUrl)}${cleanPath}`;
}

export function getDataUrl(relativePath, cacheBust = false, options = {}) {
  return withCacheBust(joinUrl(options.baseUrl || defaultBaseUrl(), relativePath), cacheBust, options.now || Date.now);
}

async function fetchJsonCandidate(relativePath, cacheBust = false, options = {}) {
  const fetchImpl = options.fetchImpl || globalThis.fetch;
  if (typeof fetchImpl !== "function") {
    throw new Error("Could not load RAPTOR IPAM data. Fetch is unavailable.");
  }
  const url = getDataUrl(relativePath, cacheBust, options);
  let response;
  try {
    response = await fetchImpl(url, cacheBust ? { cache: "no-store" } : undefined);
  } catch (error) {
    throw new Error(`Could not load ${relativePath}. ${error?.message || "Network request failed."}`);
  }
  if (!response?.ok) {
    throw new Error(`Could not load ${relativePath}. HTTP ${response?.status || "error"}.`);
  }
  try {
    return await response.json();
  } catch {
    throw new Error(`Could not load ${relativePath}. JSON is malformed.`);
  }
}

export async function fetchJson(relativePath, cacheBust = false, options = {}) {
  return fetchJsonCandidate(relativePath, cacheBust, options);
}

function validateManifest(manifest) {
  if (!manifest || typeof manifest !== "object") {
    throw new Error("RAPTOR IPAM manifest is malformed.");
  }
  if (manifest.schema !== RAPTOR_IPAM_SCHEMA) {
    throw new Error(`RAPTOR IPAM manifest schema mismatch: expected ${RAPTOR_IPAM_SCHEMA}, received ${manifest.schema || "missing"}.`);
  }
  if (!manifest.files || typeof manifest.files !== "object") {
    throw new Error("RAPTOR IPAM manifest is missing file mappings.");
  }
  if (!manifest.deviceFilesBySite || typeof manifest.deviceFilesBySite !== "object") {
    throw new Error("RAPTOR IPAM manifest is missing device file mappings.");
  }
  if (manifest.assetFilesBySite && typeof manifest.assetFilesBySite !== "object") {
    throw new Error("RAPTOR IPAM manifest asset file mappings are malformed.");
  }
  if (manifest.networkFilesBySite && typeof manifest.networkFilesBySite !== "object") {
    throw new Error("RAPTOR IPAM manifest network file mappings are malformed.");
  }
  return manifest;
}

function validateRepositoryPayload(payload) {
  if (!payload || typeof payload !== "object") {
    throw new Error("Could not load RAPTOR IPAM data from repository. JSON is malformed.");
  }
  if (payload.schema !== RAPTOR_IPAM_SCHEMA) {
    throw new Error(`RAPTOR IPAM data schema mismatch: expected ${RAPTOR_IPAM_SCHEMA}, received ${payload.schema || "missing"}.`);
  }
  if (!payload.state || typeof payload.state !== "object" || Array.isArray(payload.state)) {
    throw new Error("RAPTOR IPAM data is malformed: missing state object.");
  }
  return payload.state;
}

function emptyState() {
  return {
    sites: [],
    tenants: [],
    vrfs: [],
    networks: [],
    assets: [],
    assetTemplates: [],
    devices: [],
    deviceTemplates: [],
    firmwareTargets: [],
    reservations: [],
    changeLog: [],
    rbac: {},
    repositorySummary: null
  };
}

async function fetchFallbackState(cacheBust = false, options = {}) {
  const payload = await fetchJsonCandidate(FALLBACK_SEED_PATH, cacheBust, options);
  return validateRepositoryPayload(payload);
}

async function fetchManifestOrFallback(cacheBust = false, options = {}) {
  try {
    const manifest = await fetchJsonCandidate(`${IPAM_DATA_ROOT}/manifest.json`, cacheBust, options);
    return { manifest: validateManifest(manifest), fallbackState: null };
  } catch (error) {
    if (options.allowFallback === false) throw error;
    const message = error?.message || "";
    const canUseFallback = message.includes("HTTP 404") || message.includes("HTTP error") || message.includes("Network request failed");
    if (!canUseFallback) throw error;
    const fallbackState = await fetchFallbackState(cacheBust, options);
    return { manifest: null, fallbackState };
  }
}

function filePathFromManifest(manifest, key) {
  const fileName = manifest.files?.[key];
  if (!fileName) throw new Error(`RAPTOR IPAM manifest is missing a file mapping for ${key}.`);
  return `${IPAM_DATA_ROOT}/${fileName}`;
}

async function loadCollection(manifest, key, cacheBust = false, options = {}) {
  return fetchJsonCandidate(filePathFromManifest(manifest, key), cacheBust, options);
}

async function loadMappedSiteCollection(manifest, collectionKey, mapKey, siteName, cacheBust = false, options = {}) {
  const fileName = manifest[mapKey]?.[siteName];
  if (fileName) {
    const records = await fetchJsonCandidate(`${IPAM_DATA_ROOT}/${fileName}`, cacheBust, options);
    return Array.isArray(records) ? records : [];
  }
  const records = await loadCollection(manifest, collectionKey, cacheBust, options);
  return filterSiteRecords(Array.isArray(records) ? records : [], siteName);
}

function filterSiteRecords(records = [], siteName = "") {
  if (!siteName || siteName === "All Sites") return records;
  return records.filter((record) => record?.site === siteName);
}

function filterChangeLog(records = [], siteName = "") {
  if (!siteName || siteName === "All Sites") return records;
  return records.filter((record) => !record?.site || record.site === siteName || record.site === "All Sites");
}

async function loadStateKeys(manifest, keys, cacheBust = false, options = {}) {
  const state = emptyState();
  await Promise.all(keys.map(async (key) => {
    state[key] = await loadCollection(manifest, key, cacheBust, options);
  }));
  return state;
}

export async function loadIpamManifest(cacheBust = false, options = {}) {
  const manifest = await fetchJsonCandidate(`${IPAM_DATA_ROOT}/manifest.json`, cacheBust, { ...options, allowFallback: false });
  return validateManifest(manifest);
}

export async function loadBaseIpamState(cacheBust = false, options = {}) {
  return timedSeedLoad("base", options, async () => {
    const { manifest, fallbackState } = await fetchManifestOrFallback(cacheBust, options);
    if (fallbackState) {
      return {
        ...emptyState(),
        sites: Array.isArray(fallbackState.sites) ? fallbackState.sites : [],
        tenants: Array.isArray(fallbackState.tenants) ? fallbackState.tenants : [],
        rbac: fallbackState.rbac || {},
        repositorySummary: fallbackState.repositorySummary || null
      };
    }
    return {
      ...(await loadStateKeys(manifest, BASE_STATE_KEYS, cacheBust, options)),
      repositorySummary: manifest.summary || null
    };
  });
}

export async function loadDevicesForSite(siteName, cacheBust = false, options = {}) {
  return timedSeedLoad(`devices:${siteName || "all"}`, options, async () => {
    const { manifest, fallbackState } = await fetchManifestOrFallback(cacheBust, options);
    if (fallbackState) return filterSiteRecords(Array.isArray(fallbackState.devices) ? fallbackState.devices : [], siteName);
    return loadDevicesForSiteFromManifest(manifest, siteName, cacheBust, options);
  });
}

async function loadDevicesForSiteFromManifest(manifest, siteName, cacheBust = false, options = {}) {
  const fileName = manifest.deviceFilesBySite?.[siteName];
  if (!fileName) return [];
  const devices = await fetchJsonCandidate(`${IPAM_DATA_ROOT}/${fileName}`, cacheBust, options);
  return Array.isArray(devices) ? devices : [];
}

export async function loadAllDevices(cacheBust = false, options = {}) {
  return timedSeedLoad("devices:all", options, async () => {
    const { manifest, fallbackState } = await fetchManifestOrFallback(cacheBust, options);
    if (fallbackState) return Array.isArray(fallbackState.devices) ? fallbackState.devices : [];
    return loadAllDevicesFromManifest(manifest, cacheBust, options);
  });
}

async function loadAllDevicesFromManifest(manifest, cacheBust = false, options = {}) {
  const deviceFiles = [...new Set(Object.values(manifest.deviceFilesBySite || {}))];
  const deviceGroups = await Promise.all(deviceFiles.map((fileName) => fetchJsonCandidate(`${IPAM_DATA_ROOT}/${fileName}`, cacheBust, options)));
  return deviceGroups.flatMap((devices) => Array.isArray(devices) ? devices : []);
}

export async function loadSiteIpamState(siteName, cacheBust = false, options = {}) {
  return timedSeedLoad(`site:${siteName || "none"}`, options, async () => {
    const { manifest, fallbackState } = await fetchManifestOrFallback(cacheBust, options);
    if (fallbackState) {
      return {
        ...emptyState(),
        ...fallbackState,
        networks: filterSiteRecords(Array.isArray(fallbackState.networks) ? fallbackState.networks : [], siteName),
        assets: filterSiteRecords(Array.isArray(fallbackState.assets) ? fallbackState.assets : [], siteName),
        devices: filterSiteRecords(Array.isArray(fallbackState.devices) ? fallbackState.devices : [], siteName),
        vrfs: filterSiteRecords(Array.isArray(fallbackState.vrfs) ? fallbackState.vrfs : [], siteName),
        changeLog: filterChangeLog(Array.isArray(fallbackState.changeLog) ? fallbackState.changeLog : [], siteName),
        repositorySummary: fallbackState.repositorySummary || null
      };
    }

    const [state, networks, assets, vrfs, changeLog, devices] = await Promise.all([
      loadStateKeys(manifest, SITE_STATE_KEYS, cacheBust, options),
      loadMappedSiteCollection(manifest, "networks", "networkFilesBySite", siteName, cacheBust, options),
      loadMappedSiteCollection(manifest, "assets", "assetFilesBySite", siteName, cacheBust, options),
      loadCollection(manifest, "vrfs", cacheBust, options).then((records) => filterSiteRecords(records, siteName)),
      loadCollection(manifest, "changeLog", cacheBust, options).then((records) => filterChangeLog(records, siteName)),
      loadDevicesForSiteFromManifest(manifest, siteName, cacheBust, options)
    ]);
    return {
      ...state,
      networks,
      assets,
      vrfs,
      changeLog,
      devices,
      repositorySummary: manifest.summary || null
    };
  });
}

export async function loadFullIpamState(cacheBust = false, options = {}) {
  return timedSeedLoad("full", options, async () => {
    const { manifest, fallbackState } = await fetchManifestOrFallback(cacheBust, options);
    if (fallbackState) return fallbackState;
    const state = await loadStateKeys(manifest, FULL_STATE_KEYS, cacheBust, options);
    state.devices = await loadAllDevicesFromManifest(manifest, cacheBust, options);
    state.repositorySummary = manifest.summary || null;
    return state;
  });
}

export function getSeedDataUrl({ forceReload = false, baseUrl = defaultBaseUrl(), now = Date.now } = {}) {
  return getDataUrl(FALLBACK_SEED_PATH, forceReload, { baseUrl, now });
}

export async function fetchRepositoryIpamSeed(options = {}) {
  return fetchFallbackState(Boolean(options.forceReload), options);
}

export async function loadRepositoryIpamState(options = {}) {
  return loadFullIpamState(Boolean(options.forceReload), options);
}
