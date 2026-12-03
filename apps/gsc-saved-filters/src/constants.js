globalThis.GSC_FILTERS = {
  storagePrefix: "filter:",
  recentKey: "recent",
  settingsKey: "settings",
  contextKey: "lastProperty",
  recentLimit: 8,
  maxExpressionLength: 4096,
  defaultSettings: {
    clickAction: "apply",
    showRecent: true,
  },
  labels: {
    customRegex: "Custom (regex)",
    matchesRegex: "Matches regex",
    notMatchesRegex: "Doesn't match regex",
    apply: "Apply",
  },
  dimensions: [
    { value: "any", label: "Any dimension" },
    { value: "query", label: "Query" },
    { value: "page", label: "Page" },
  ],
};
