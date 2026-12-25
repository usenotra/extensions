import {
  AiBookIcon,
  AlertCircleIcon,
  BrowserIcon,
  LockIcon,
  RefreshIcon,
  UserSwitchIcon,
  McpServerIcon,
  ArrowRight01Icon,
  Copy01Icon,
  File02Icon,
  FlashIcon,
  Globe02Icon,
  InformationCircleIcon,
  Radar01Icon,
  Robot01Icon,
  TextIcon,
} from "@hugeicons/core-free-icons";
import { hugeicon } from "../utils/icon.ts";

/** UI icons, from Hugeicons as the Notra design system asks. Brand marks live in logos.ts. */
export const icons = {
  globe: hugeicon(Globe02Icon),
  chevron: hugeicon(ArrowRight01Icon),
  flash: hugeicon(FlashIcon),
  copy: hugeicon(Copy01Icon),
  info: hugeicon(InformationCircleIcon),
  crawlers: hugeicon(Robot01Icon),
  content: hugeicon(TextIcon),
  signals: hugeicon(Radar01Icon),
  markdown: hugeicon(File02Icon),
  llms: hugeicon(AiBookIcon),
  tools: hugeicon(McpServerIcon),
  userAgent: hugeicon(UserSwitchIcon),
  browser: hugeicon(BrowserIcon),
  lock: hugeicon(LockIcon),
  alert: hugeicon(AlertCircleIcon),
  refresh: hugeicon(RefreshIcon),
} as const;
