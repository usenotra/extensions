import { icons } from "../constants/icons.ts";
import { operatorLogos } from "../constants/logos.ts";
import { el, svg } from "../popup/dom.ts";
import { findBot } from "../utils/bots.ts";
import { robotsNames } from "../utils/robots-names.ts";
import { botDetails } from "./details.ts";

const gap = 6;

/** The bot's logo at text size. A letter comes from CSS, so copying the file leaves it out. */
const inlineLogo = (operator: string) => {
  const markup = operatorLogos[operator];
  return el(
    "span",
    {
      className: "nr-inline-logo",
      "aria-hidden": "true",
      "data-letter": markup ? null : operator.slice(0, 1),
    },
    markup ? svg(markup) : null,
  );
};

/**
 * Adds a logo beside each bot name in the browser's own plain-text page, and returns the tooltip
 * that explains the hovered name. The file's text stays exactly as it was.
 */
export const annotateRaw = (file: HTMLElement): HTMLElement => {
  const tooltip = el("div", { className: "nr-tooltip", role: "tooltip", hidden: true });
  const hide = () => {
    tooltip.hidden = true;
  };
  const show = (name: HTMLElement, value: string) => {
    const bot = findBot(value);
    const { by, about } = botDetails(value, bot);
    tooltip.replaceChildren(
      el(
        "span",
        { className: "nr-logo" },
        svg((bot && operatorLogos[bot.operator]) || icons.globe),
      ),
      el("div", {}, el("strong", {}, by), el("p", {}, about)),
    );
    tooltip.hidden = false;
    const anchor = name.getBoundingClientRect();
    const { offsetWidth: width, offsetHeight: height } = tooltip;
    // Beside the name, so the next lines stay readable; under it where there's no room.
    const beside = anchor.right + gap * 2;
    const fits = beside + width + gap <= document.documentElement.clientWidth;
    const left = fits
      ? beside
      : Math.min(anchor.left, document.documentElement.clientWidth - width - gap);
    const top = fits ? anchor.top - gap : anchor.bottom + gap;
    tooltip.style.left = `${Math.max(left, gap)}px`;
    tooltip.style.top = `${Math.max(Math.min(top, innerHeight - height - gap), gap)}px`;
  };
  const parts = robotsNames(file.textContent ?? "").map(({ text, isName }) => {
    if (!isName) {
      return text;
    }
    const bot = findBot(text);
    const name = el(
      "span",
      { className: "nr-raw-name", onmouseenter: () => show(name, text), onmouseleave: hide },
      bot ? inlineLogo(bot.operator) : null,
      text,
    );
    return name;
  });
  file.replaceChildren(...parts);
  document.addEventListener("scroll", hide, { passive: true });
  return tooltip;
};
