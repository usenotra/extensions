import type { Level } from "../types/crawler.ts";

/** Pass at full marks, fail at none, a warning in between. */
export const scoreLevel = (score: number, max: number): Level =>
  score >= max ? "ok" : score <= 0 ? "block" : "warn";
