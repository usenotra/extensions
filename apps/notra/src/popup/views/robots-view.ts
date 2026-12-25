import type { PopupActions, PopupState } from "../../types/popup.ts";
import { isRobotsUrl } from "../../utils/robots-page.ts";
import { el } from "../dom.ts";
import { frame } from "./common.ts";

/** The robots.txt view's switch, with a button to open it when the tab is a robots.txt file. */
export const renderRobotsView = (state: PopupState, actions: PopupActions) =>
  frame(
    el(
      "div",
      { className: "setting" },
      el(
        "div",
        { className: "status-text" },
        el(
          "div",
          { className: "status-label", id: "robots-view-label" },
          "Explain robots.txt files",
        ),
        el(
          "div",
          { className: "sub", id: "robots-view-about" },
          "When you open a robots.txt, see who runs each bot and what it's for. This needs access to all sites.",
        ),
        isRobotsUrl(state.tab?.url)
          ? el(
              "button",
              {
                type: "button",
                className: "button primary sm",
                "data-focus": "robots-open",
                onclick: () => actions.openRobotsView(),
              },
              "Explain this file",
            )
          : null,
      ),
      el("button", {
        type: "button",
        className: "switch",
        role: "switch",
        "aria-checked": String(state.robotsView),
        "aria-labelledby": "robots-view-label",
        "aria-describedby": "robots-view-about",
        "data-focus": "robots-view",
        onclick: () => actions.toggleRobotsView(),
      }),
    ),
  );
