import { Schema } from "effect";

const OptionalText = Schema.optional(Schema.NullOr(Schema.String));

/** A tool from `document.modelContext.getTools()`, after the page script made it plain data. */
export const ModelContextTool = Schema.Struct({
  name: Schema.String,
  title: OptionalText,
  description: OptionalText,
  inputSchema: Schema.optional(Schema.Unknown),
  annotations: Schema.optional(
    Schema.NullOr(Schema.Struct({ readOnlyHint: Schema.optional(Schema.NullOr(Schema.Boolean)) })),
  ),
});

/** The object a tool's JSON Schema input describes. Properties are decoded one at a time. */
export const ToolInputSchema = Schema.Struct({
  properties: Schema.optional(Schema.Record(Schema.String, Schema.Unknown)),
  required: Schema.optional(Schema.Array(Schema.String)),
});

/** One property of a tool's input schema. */
export const ToolInputProperty = Schema.Struct({
  type: Schema.optional(Schema.Union([Schema.String, Schema.Array(Schema.String)])),
  description: Schema.optional(Schema.String),
  enum: Schema.optional(Schema.Array(Schema.Unknown)),
});
