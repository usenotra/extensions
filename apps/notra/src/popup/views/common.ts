import type { Level } from "../../types/crawler.ts";
import type { Verdict } from "../../types/report.ts";
import { el, type Child } from "../dom.ts";

export const levelOrder: Record<Level, number> = { block: 0, warn: 1, ok: 2 };

/** Status badge: crawler verdicts, file states and group counts all use it. */
export const pill = (level: Level | "muted", label: string, title?: string) =>
  el("span", { className: `pill ${level === "ok" ? "" : level}`, title }, label);

export const meterLevel = (ratio: number): Level =>
  ratio >= 0.8 ? "ok" : ratio >= 0.4 ? "warn" : "block";

export const statTile = (label: string, allowed: number, total: number, note: string) => {
  const ratio = total ? allowed / total : 0;
  const level = ratio === 1 ? "ok" : ratio >= 0.5 ? "warn" : "block";
  return el(
    "div",
    { className: "stat" },
    el("div", { className: "stat-label" }, label),
    el("div", { className: "stat-value" }, String(allowed), el("small", {}, ` / ${total} ${note}`)),
    el(
      "div",
      { className: `meter ${level}` },
      el("span", { style: `width:${Math.round(ratio * 100)}%` }),
    ),
  );
};

export const fact = (key: string, value: Child, sub?: Child) =>
  el(
    "tr",
    {},
    el("td", { className: "key" }, key),
    el(
      "td",
      { className: "value" },
      value || el("span", { className: "sub" }, "None"),
      sub ? el("div", { className: "sub" }, sub) : null,
    ),
  );

export const codeList = (lines: readonly string[]) =>
  lines.map((line) => el("div", {}, el("code", {}, line)));

export const countReachable = (verdicts: readonly Verdict[]) =>
  verdicts.filter((verdict) => verdict.level !== "block").length;
