globalThis.GSC_FILTERS = {
  storagePrefix: "filter:",
  recentKey: "recent",
  settingsKey: "settings",
  contextKey: "lastProperty",
  starterKey: "starterVersion",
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
  starterVersion: 1,
  starterFilters: [
    {
      name: "Questions",
      dimension: "query",
      negate: false,
      expression: "^(who|what|when|where|why|how|which|is|are|can|does|do|should|will)\\b",
    },
    {
      name: "How-to and guides",
      dimension: "query",
      negate: false,
      expression: "\\b(how to|guide|tutorial|tips|examples?|step by step|ideas|template)\\b",
    },
    {
      name: "Long-tail (5+ words)",
      dimension: "query",
      negate: false,
      expression: "^(\\S+\\s+){4,}\\S+$",
    },
    {
      name: "AI-style prompts (10+ words)",
      dimension: "query",
      negate: false,
      expression: "^(\\S+\\s+){9,}\\S+$",
    },
    {
      name: "Prompt phrasing",
      dimension: "query",
      negate: false,
      expression:
        "^(i want|i need|i'm|im|help me|give me|write|create|make|list|explain|tell me|show me|generate|find me)\\b",
    },
    {
      name: "Head terms (1-2 words)",
      dimension: "query",
      negate: false,
      expression: "^\\S+(\\s+\\S+)?$",
    },
    {
      name: "Comparisons and alternatives",
      dimension: "query",
      negate: false,
      expression:
        "\\b(vs|versus|alternatives?|compare|comparison|competitors?|better than|instead of|similar to)\\b|\\b(sites|apps|tools|software) like\\b",
    },
    {
      name: "Commercial intent",
      dimension: "query",
      negate: false,
      expression:
        "\\b(best|top|review|reviews|pricing|price|cost|cheap|buy|discount|deal|coupon|trial)\\b",
    },
    { name: "Free", dimension: "query", negate: false, expression: "\\bfree\\b" },
    { name: "Year in query", dimension: "query", negate: false, expression: "\\b20[0-9]{2}\\b" },
    {
      name: "Local intent",
      dimension: "query",
      negate: false,
      expression: "near me|nearby|open now",
    },
    { name: "Homepage", dimension: "page", negate: false, expression: "^https?://[^/]+/?$" },
    {
      name: "Everything but the homepage",
      dimension: "page",
      negate: true,
      expression: "^https?://[^/]+/?$",
    },
    {
      name: "Blog and articles",
      dimension: "page",
      negate: false,
      expression: "/(blog|articles?|news|posts?|guides?|resources)/",
    },
    {
      name: "Docs and help",
      dimension: "page",
      negate: false,
      expression: "/(docs|help|support|faq|kb|learn)/",
    },
    { name: "URLs with parameters", dimension: "page", negate: false, expression: "\\?" },
    {
      name: "Deep pages (3+ folders)",
      dimension: "page",
      negate: false,
      expression: "^https?://[^/]+(/[^/?#]+){3,}",
    },
    {
      name: "Pagination and archives",
      dimension: "page",
      negate: false,
      expression: "/page/[0-9]+|[?&]p(age)?=[0-9]+|/(tag|tags|category|author)/",
    },
    {
      name: "Uppercase in URL",
      dimension: "page",
      negate: false,
      expression: "(?-i)^https?://[^/]+/[^?#]*[A-Z]",
    },
  ],
  dimensions: [
    { value: "any", label: "Any dimension" },
    { value: "query", label: "Query" },
    { value: "page", label: "Page" },
  ],
};
