import { views } from "../constants/views.ts";
import type { View } from "../types/popup.ts";

export const isView = (value: unknown): value is View => views.some((view) => view === value);
