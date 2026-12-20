import { Schema } from "effect";

/** A saved user agent as storage.sync holds it. */
export const SavedUserAgent = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  ua: Schema.String,
  updatedAt: Schema.Number,
});

/** The user agent a tab is switched to, as session storage holds it. */
export const ActiveUserAgent = Schema.Struct({
  ruleId: Schema.Number,
  name: Schema.String,
  ua: Schema.String,
  origin: Schema.String,
  at: Schema.Number,
});
