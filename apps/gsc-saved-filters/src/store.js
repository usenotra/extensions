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
    groupsKey,
    propertiesKey,
    propertiesLimit,
    collapsedKey,
    seoGroup,
    defaultGroup,
    brandGroup,
  } = globalThis.GSC_FILTERS;
  const api = globalThis.browser ?? globalThis.chrome;

  const sameFilter = (a, b) =>
    a.expression === b.expression &&
    a.dimension === b.dimension &&
    Boolean(a.negate) === Boolean(b.negate);

  const groupOf = (filter) =>
    (typeof filter.group === "string" && filter.group.trim()) ||
    (starterFilters.some((starter) => sameFilter(starter, filter)) ? seoGroup : defaultGroup);

  const normalize = (filter) => ({
    id: filter.id ?? crypto.randomUUID(),
    name: filter.name.trim(),
    dimension: filter.dimension || "any",
    negate: Boolean(filter.negate),
    expression: filter.expression,
    group: groupOf(filter),
    updatedAt: Date.now(),
  });

  const list = async () => {
    const all = await api.storage.sync.get(null);
    return Object.entries(all)
      .filter(([key]) => key.startsWith(storagePrefix))
      .map(([, value]) => ({ ...value, group: groupOf(value) }))
      .sort((a, b) => a.name.localeCompare(b.name));
  };

  const storedGroups = async () => (await api.storage.sync.get(groupsKey))[groupsKey] ?? [];

  const groups = async () => {
    const [stored, filters] = await Promise.all([storedGroups(), list()]);
    const derived = [...new Set(filters.map((filter) => filter.group))].filter(
      (name) => !stored.includes(name),
    );
    const rank = (name) => (name === defaultGroup ? 0 : name === seoGroup ? 2 : 1);
    derived.sort((a, b) => rank(a) - rank(b) || a.localeCompare(b));
    return [...stored, ...derived];
  };

  const createGroup = async (name) => {
    const clean = name.trim();
    const current = await groups();
    if (!clean || current.includes(clean)) {
      return false;
    }
    await api.storage.sync.set({ [groupsKey]: [clean, ...current] });
    return true;
  };

  const renameGroup = async (from, to) => {
    const clean = to.trim();
    const current = await groups();
    if (!clean || clean === from || current.includes(clean)) {
      return false;
    }
    const moved = (await list()).filter((filter) => filter.group === from);
    await api.storage.sync.set({
      [groupsKey]: current.map((name) => (name === from ? clean : name)),
      ...Object.fromEntries(
        moved.map((filter) => [storagePrefix + filter.id, { ...filter, group: clean }]),
      ),
    });
    const collapsed = await collapsedGroups();
    if (collapsed.includes(from)) {
      await setCollapsed(clean, true);
    }
    return true;
  };

  const deleteGroup = async (name) => {
    const doomed = (await list()).filter((filter) => filter.group === name);
    if (doomed.length) {
      await api.storage.sync.remove(doomed.map((filter) => storagePrefix + filter.id));
    }
    await api.storage.sync.set({
      [groupsKey]: (await storedGroups()).filter((item) => item !== name),
    });
    return doomed.length;
  };

  const collapsedGroups = async () =>
    (await api.storage.local.get(collapsedKey))[collapsedKey] ?? [];

  const setCollapsed = async (name, collapsed) => {
    const current = (await collapsedGroups()).filter((item) => item !== name);
    await api.storage.local.set({ [collapsedKey]: collapsed ? [...current, name] : current });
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
    const filters = (await list()).map(({ name, dimension, negate, expression, group }) => ({
      name,
      dimension,
      negate,
      expression,
      group,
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

  const sortKey = (property) => property.resourceId.replace(/^(sc-domain:|https?:\/\/)/, "");

  const properties = async () => (await api.storage.local.get(propertiesKey))[propertiesKey] ?? [];

  const rememberProperty = async (context) => {
    if (!context) {
      return;
    }
    const value = { account: context.account, resourceId: context.resourceId };
    const same = (item) => item.account === value.account && item.resourceId === value.resourceId;
    const known = await properties();
    const next = known.some(same)
      ? known
      : [...known, value].sort((a, b) => sortKey(a).localeCompare(sortKey(b)));
    const current = await lastProperty();
    const patch = {};
    if (!current || !same(current)) {
      patch[contextKey] = value;
    }
    if (next !== known) {
      patch[propertiesKey] = next.slice(-propertiesLimit);
    }
    if (Object.keys(patch).length) {
      await api.storage.local.set(patch);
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
    const unseen = starterFilters.filter((item) => (item.since ?? 1) > seen);
    return (await importFilters(withSeoGroup(unseen), { replace: false })).added;
  };

  const withSeoGroup = (filters) => filters.map((filter) => ({ ...filter, group: seoGroup }));

  const restoreStarters = () => importFilters(withSeoGroup(starterFilters), { replace: false });

  const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

  const addBrandFilters = (terms) => {
    const expression = terms.map(escapeRegex).join("|");
    return importFilters(
      [
        { name: "Brand", dimension: "query", negate: false, expression, group: brandGroup },
        { name: "Non-brand", dimension: "query", negate: true, expression, group: brandGroup },
      ],
      { replace: false },
    );
  };

  const onChange = (callback) => api.storage.onChanged.addListener(callback);

  const openSettings = () => api.runtime.openOptionsPage();

  return {
    list,
    groups,
    createGroup,
    renameGroup,
    deleteGroup,
    collapsedGroups,
    setCollapsed,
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
    properties,
    rememberProperty,
    activeTab,
    openUrl,
    sameFilter,
  };
})();
