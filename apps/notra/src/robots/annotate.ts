import { icons } from "../constants/icons.ts";
import { operatorLogos } from "../constants/logos.ts";
import { el, svg } from "../popup/dom.ts";
import type { KnownBot } from "../types/bots.ts";
import { findBot } from "../utils/bots.ts";
import { robotsNames } from "../utils/robots-names.ts";
import { botDetails } from "./details.ts";

const gap = 6;
const tooltipId = "nr-tooltip";

/** The operator's logo, or its first letter from CSS, so copying the file leaves the letter out. */
const logo = ({ operator }: KnownBot, className: string) => {
  const markup = operatorLogos[operator];
  return el(
    "span",
    { className, "aria-hidden": "true", "data-letter": markup ? null : operator.slice(0, 1) },
    markup ? svg(markup) : null,
  );
};

/**
 * The robots.txt text with a logo beside each bot name, and the tooltip that explains the name
 * under the pointer or keyboard focus. The text itself stays exactly as it was.
 */
export const annotateRobots = (text: string) => {
  const tooltip = el("div", { id: tooltipId, role: "tooltip", hidden: true });
  const hide = () => {
    tooltip.hidden = true;
  };
  const show = (name: HTMLElement, value: string) => {
    const bot = findBot(value);
    const { by, about } = botDetails(value, bot);
    tooltip.replaceChildren(
      bot
        ? logo(bot, "nr-tile")
        : el("span", { className: "nr-tile", "aria-hidden": "true" }, svg(icons.globe)),
      el("div", {}, el("strong", {}, by), el("p", {}, about)),
    );
    tooltip.hidden = false;
    const anchor = name.getBoundingClientRect();
    const { offsetWidth: width, offsetHeight: height } = tooltip;
    const { clientWidth } = document.documentElement;
    // Beside the name, so the next lines stay readable; under it where there's no room.
    const beside = anchor.right + gap * 2;
    const fits = beside + width + gap <= clientWidth;
    const left = fits ? beside : Math.min(anchor.left, clientWidth - width - gap);
    const top = fits ? anchor.top - gap : anchor.bottom + gap;
    tooltip.style.left = `${Math.max(left, gap)}px`;
    tooltip.style.top = `${Math.max(Math.min(top, innerHeight - height - gap), gap)}px`;
  };
  const content = robotsNames(text).map((part) => {
    if (!part.isName) {
      return part.text;
    }
    const bot = findBot(part.text);
    const open = () => show(name, part.text);
    const name = el(
      "span",
      {
        className: "nr-name",
        tabindex: "0",
        "aria-describedby": tooltipId,
        onmouseenter: open,
        onmouseleave: hide,
        onfocus: open,
        onblur: hide,
      },
      bot ? logo(bot, "nr-logo") : null,
      part.text,
    );
    return name;
  });
  return { content, tooltip, hide };
};
