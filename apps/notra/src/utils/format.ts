export const formatBytes = (bytes: number): string => {
  if (!Number.isFinite(bytes)) {
    return "?";
  }
  if (bytes < 1024) {
    return `${bytes} B`;
  }
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(bytes < 10240 ? 1 : 0)} KB`;
  }
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
};

export const plural = (count: number, word: string): string =>
  `${count} ${word}${count === 1 ? "" : "s"}`;

/**
 * `text` as a Markdown code span. The fence is one backtick longer than any run inside it, so a
 * site's own backticks (a robots.txt path, say) can't close it early.
 */
export const codeSpan = (text: string): string => {
  const longest = Math.max(0, ...(text.match(/`+/g) ?? []).map((run) => run.length));
  const fence = "`".repeat(longest + 1);
  const pad = text.startsWith("`") || text.endsWith("`") ? " " : "";
  return `${fence}${pad}${text}${pad}${fence}`;
};

/** Page-supplied text for inline Markdown, so it can't add links, emphasis or new lines. */
export const markdownText = (text: string): string =>
  text.replace(/\s+/g, " ").replace(/[\\`*_[\]<>|#!]/g, "\\$&");
