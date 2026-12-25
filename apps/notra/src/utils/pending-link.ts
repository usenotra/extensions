import { Predicate } from "effect";
import { pendingLinkMaxAge } from "../constants/menu.ts";
import type { PendingLink } from "../types/popup.ts";

/** A link the context menu stored for the popup, if it's well formed and recent. */
export const isFreshPendingLink = (value: unknown, now: number): value is PendingLink =>
  Predicate.isObject(value) &&
  "url" in value &&
  "at" in value &&
  typeof value.url === "string" &&
  typeof value.at === "number" &&
  now - value.at < pendingLinkMaxAge;
