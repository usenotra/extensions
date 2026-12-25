import { categories, crawlers } from "../../constants/crawlers.ts";
import type { PopupActions, PopupState } from "../../types/popup.ts";
import type { UserAgentChoice } from "../../types/user-agent.ts";
import { el } from "../dom.ts";
import { fact, frame, infoHint, pill, sectionHead } from "./common.ts";

// Kept across re-renders while the popup is open, like the path tester's path.
let selected = "crawler:claude-user";
let draftName = "";
let draftUa = "";

const switchable = crawlers.filter((crawler) => crawler.ua);

/** The user agent behind a select value: `crawler:<id>` or `saved:<id>`. */
const choiceFor = (state: PopupState, value: string): UserAgentChoice | null => {
  const [kind, id] = value.split(/:(.*)/);
  if (kind === "crawler") {
    const crawler = switchable.find((item) => item.id === id);
    return crawler?.ua ? { name: crawler.name, ua: crawler.ua } : null;
  }
  const saved = state.userAgents.find((item) => item.id === id);
  return saved ? { name: saved.name, ua: saved.ua } : null;
};

const picker = (state: PopupState, actions: PopupActions) => {
  const groups = [
    ...categories.map((category) => ({
      label: category.label,
      options: switchable
        .filter((crawler) => crawler.category === category.id)
        .map((crawler) => ({ value: `crawler:${crawler.id}`, label: crawler.name })),
    })),
    {
      label: "Saved",
      options: state.userAgents.map((item) => ({ value: `saved:${item.id}`, label: item.name })),
    },
  ].filter((group) => group.options.length);
  if (!choiceFor(state, selected)) {
    selected = groups[0]?.options[0]?.value ?? "";
  }
  const preview = el("code", { className: "ua-preview" }, choiceFor(state, selected)?.ua ?? "");
  const select = el(
    "select",
    {
      className: "path-input",
      "aria-label": "User agent to switch to",
      "data-focus": "ua-select",
      onchange: (event: Event) => {
        if (event.target instanceof HTMLSelectElement) {
          selected = event.target.value;
          preview.textContent = choiceFor(state, selected)?.ua ?? "";
        }
      },
    },
    groups.map((group) =>
      el(
        "optgroup",
        { label: group.label },
        group.options.map((option) =>
          el("option", { value: option.value, selected: option.value === selected }, option.label),
        ),
      ),
    ),
  );
  return [
    select,
    preview,
    el(
      "div",
      { className: "row-actions" },
      el(
        "button",
        {
          type: "button",
          className: "button primary sm",
          "data-focus": "ua-apply",
          onclick: () => {
            const choice = choiceFor(state, selected);
            if (choice) {
              actions.applyUserAgent(choice);
            }
          },
        },
        "Switch and reload",
      ),
    ),
  ];
};

const status = (state: PopupState, actions: PopupActions) => {
  const active = state.activeUserAgent;
  return frame(
    el(
      "table",
      { className: "facts" },
      el(
        "tbody",
        {},
        active
          ? fact(
              "This tab",
              [pill("ok", `Browsing as ${active.name}`), " ", el("code", {}, active.ua)],
              el(
                "button",
                {
                  type: "button",
                  className: "button ghost sm",
                  "data-focus": "ua-stop",
                  onclick: () => actions.stopUserAgent(),
                },
                "Switch back",
              ),
            )
          : fact("This tab", pill("muted", "Your browser's user agent")),
      ),
    ),
  );
};

const savedList = (state: PopupState, actions: PopupActions) =>
  state.userAgents.length
    ? frame(
        el(
          "table",
          { className: "facts" },
          el(
            "tbody",
            {},
            state.userAgents.map((item) =>
              fact(
                item.name,
                el("code", { className: "ua-preview" }, item.ua),
                el(
                  "span",
                  { className: "row-actions inline" },
                  el(
                    "button",
                    {
                      type: "button",
                      className: "button ghost sm",
                      "data-focus": `ua-use-${item.id}`,
                      onclick: () => actions.applyUserAgent({ name: item.name, ua: item.ua }),
                    },
                    "Switch",
                  ),
                  el(
                    "button",
                    {
                      type: "button",
                      className: "button ghost sm",
                      "data-focus": `ua-remove-${item.id}`,
                      "aria-label": `Delete ${item.name}`,
                      onclick: () => actions.removeUserAgent(item.id),
                    },
                    "Delete",
                  ),
                ),
              ),
            ),
          ),
        ),
      )
    : null;

const saveForm = (actions: PopupActions) => {
  const name = el("input", {
    type: "text",
    className: "path-input plain",
    placeholder: "Name, such as Googlebot smartphone",
    value: draftName,
    "aria-label": "Name for the user agent",
    "data-focus": "ua-name",
    oninput: (event: Event) => {
      if (event.target instanceof HTMLInputElement) {
        draftName = event.target.value;
      }
    },
  });
  const ua = el("input", {
    type: "text",
    className: "path-input",
    placeholder: "Mozilla/5.0 (compatible; …)",
    value: draftUa,
    spellcheck: "false",
    "aria-label": "User agent string",
    "data-focus": "ua-string",
    oninput: (event: Event) => {
      if (event.target instanceof HTMLInputElement) {
        draftUa = event.target.value;
      }
    },
  });
  return el(
    "form",
    {
      className: "ua-form",
      onsubmit: (event: Event) => {
        event.preventDefault();
        if (draftName.trim() && draftUa.trim()) {
          actions.saveUserAgent({ name: draftName, ua: draftUa });
          draftName = "";
          draftUa = "";
        } else {
          actions.flash("Add a name and a user agent to save it.");
        }
      },
    },
    name,
    ua,
    el(
      "div",
      { className: "row-actions" },
      el(
        "button",
        { type: "submit", className: "button ghost sm", "data-focus": "ua-save" },
        "Save",
      ),
    ),
  );
};

/** Switch this tab to a crawler's user agent, and keep your own (synced like the filters extension's). */
export const renderUserAgent = (state: PopupState, actions: PopupActions) => [
  sectionHead(
    "Browse as a crawler",
    infoHint(
      "ua-hint",
      "About switching the user agent",
      "This reloads only this tab as that crawler, and sites that verify crawler IPs can still tell.",
    ),
  ),
  status(state, actions),
  picker(state, actions),
  sectionHead(
    "Saved user agents",
    infoHint(
      "ua-saved-hint",
      "About saved user agents",
      "Your saved user agents sync across your browsers.",
    ),
  ),
  savedList(state, actions),
  saveForm(actions),
];
