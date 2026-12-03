globalThis.GscStore = (() => {
  const { storagePrefix, recentKey, recentLimit } = globalThis.GSC_FILTERS;
  const api = globalThis.browser ?? globalThis.chrome;

  const sameFilter = (a, b) =>
    a.expression === b.expression &&
    a.dimension === b.dimension &&
    Boolean(a.negate) === Boolean(b.negate);

  const list = async () => {
    const all = await api.storage.sync.get(null);
    return Object.entries(all)
      .filter(([key]) => key.startsWith(storagePrefix))
      .map(([, value]) => value)
      .sort((a, b) => a.name.localeCompare(b.name));
  };

  const save = async (filter) => {
    const id = filter.id ?? crypto.randomUUID();
    const value = {
      id,
      name: filter.name.trim(),
      dimension: filter.dimension || "any",
      negate: Boolean(filter.negate),
      expression: filter.expression,
      updatedAt: Date.now(),
    };
    await api.storage.sync.set({ [storagePrefix + id]: value });
    return value;
  };

  const remove = (id) => api.storage.sync.remove(storagePrefix + id);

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

  const onChange = (callback) => api.storage.onChanged.addListener(callback);

  return { list, save, remove, recent, pushRecent, clearRecent, onChange, sameFilter };
})();
