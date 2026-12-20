import { ArrowRight01Icon, Copy01Icon, FlashIcon, Globe02Icon } from "@hugeicons/core-free-icons";
import { hugeicon } from "../utils/icon.ts";

/** UI icons, from Hugeicons as the Notra design system asks. Brand marks live in logos.ts. */
export const icons = {
  globe: hugeicon(Globe02Icon),
  chevron: hugeicon(ArrowRight01Icon),
  flash: hugeicon(FlashIcon),
  copy: hugeicon(Copy01Icon),
} as const;
