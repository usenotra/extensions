globalThis.GscStore = (() => {
  const {
    storagePrefix,
    recentKey,
    settingsKey,
    contextKey,
    starterKey,
    starterVersion,
    starterFilters,
    recentLimit,
    defaultSettings,
  } = globalThis.GSC_FILTERS;
  const api = globalThis.browser ?? globalThis.chrome;

  const sameFilter = (a, b) =>
    a.expression === b.expression &&
    a.dimension === b.dimension &&
    Boolean(a.negate) === Boolean(b.negate);

  const normalize = (filter) => ({
    id: filter.id ?? crypto.randomUUID(),
    name: filter.name.trim(),
    dimension: filter.dimension || "any",
    negate: Boolean(filter.negate),
    expression: filter.expression,
    updatedAt: Date.now(),
  });

  const list = async () => {
    const all = await api.storage.sync.get(null);
    return Object.entries(all)
      .filter(([key]) => key.startsWith(storagePrefix))
      .map(([, value]) => value)
      .sort((a, b) => a.name.localeCompare(b.name));
  };

  const save = async (filter) => {
    const value = normalize(filter);
    await api.storage.sync.set({ [storagePrefix + value.id]: value });
    return value;
  };

  const remove = (id) => api.storage.sync.remove(storagePrefix + id);

  const parseExport = (text) => {
    const parsed = JSON.parse(text);
    const incoming = Array.isArray(parsed) ? parsed : parsed?.filters;
    if (!Array.isArray(incoming)) {
      throw new TypeError("No filters in file");
    }
    return incoming.filter(
      (item) =>
        typeof item?.name === "string" &&
        item.name.trim() &&
        typeof item?.expression === "string" &&
        item.expression,
    );
  };

  const importFilters = async (filters, { replace }) => {
    const existing = await list();
    if (replace && existing.length) {
      await api.storage.sync.remove(existing.map((item) => storagePrefix + item.id));
    }
    const kept = replace ? [] : existing;
    const fresh = filters.filter(
      (item, index) =>
        !kept.some((other) => sameFilter(other, item)) &&
        filters.findIndex((other) => sameFilter(other, item)) === index,
    );
    const values = fresh.map((item) => normalize({ ...item, id: undefined }));
    if (values.length) {
      await api.storage.sync.set(
        Object.fromEntries(values.map((value) => [storagePrefix + value.id, value])),
      );
    }
    return { added: values.length, total: filters.length, removed: replace ? existing.length : 0 };
  };

  const exportJson = async () => {
    const filters = (await list()).map(({ name, dimension, negate, expression }) => ({
      name,
      dimension,
      negate,
      expression,
    }));
    return JSON.stringify({ version: 1, exportedAt: new Date().toISOString(), filters }, null, 2);
  };

  const recent = async () => {
    const stored = await api.storage.local.get(recentKey);
    return stored[recentKey] ?? [];
  };

  const pushRecent = async (entry) => {
    if (!entry.expression) {
      return;
    }
    const current = await recent();
    const next = [entry, ...current.filter((item) => !sameFilter(item, entry))].slice(
      0,
      recentLimit,
    );
    await api.storage.local.set({ [recentKey]: next });
  };

  const clearRecent = () => api.storage.local.remove(recentKey);

  const settings = async () => {
    const stored = await api.storage.sync.get(settingsKey);
    return { ...defaultSettings, ...stored[settingsKey] };
  };

  const saveSettings = async (patch) => {
    const next = { ...(await settings()), ...patch };
    await api.storage.sync.set({ [settingsKey]: next });
    return next;
  };

  const lastProperty = async () => (await api.storage.local.get(contextKey))[contextKey] ?? null;

  const rememberProperty = async (context) => {
    if (!context) {
      return;
    }
    const value = { account: context.account, resourceId: context.resourceId };
    const current = await lastProperty();
    if (current?.account !== value.account || current?.resourceId !== value.resourceId) {
      await api.storage.local.set({ [contextKey]: value });
    }
  };

  const activeTab = async () => (await api.tabs.query({ active: true, currentWindow: true }))[0];

  const openUrl = (url, tabId) =>
    tabId ? api.tabs.update(tabId, { url }) : api.tabs.create({ url });

  const ensureStarters = async () => {
    const seen = (await api.storage.sync.get(starterKey))[starterKey] ?? 0;
    if (seen >= starterVersion) {
      return 0;
    }
    await api.storage.sync.set({ [starterKey]: starterVersion });
    return (await importFilters(starterFilters, { replace: false })).added;
  };

  const restoreStarters = () => importFilters(starterFilters, { replace: false });

  const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

  const addBrandFilters = (terms) => {
    const expression = terms.map(escapeRegex).join("|");
    return importFilters(
      [
        { name: "Brand", dimension: "query", negate: false, expression },
        { name: "Non-brand", dimension: "query", negate: true, expression },
      ],
      { replace: false },
    );
  };

  const onChange = (callback) => api.storage.onChanged.addListener(callback);

  const openSettings = () => api.runtime.openOptionsPage();

  return {
    list,
    save,
    remove,
    parseExport,
    importFilters,
    exportJson,
    recent,
    pushRecent,
    clearRecent,
    settings,
    saveSettings,
    onChange,
    openSettings,
    ensureStarters,
    restoreStarters,
    addBrandFilters,
    lastProperty,
    rememberProperty,
    activeTab,
    openUrl,
    sameFilter,
  };
})();
