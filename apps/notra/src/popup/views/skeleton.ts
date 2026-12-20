import { el } from "../dom.ts";
import { frame } from "./common.ts";

const line = (width: string, height = 10) =>
  el("span", { className: "sk", style: `width:${width};height:${height}px` });

const tile = () =>
  el(
    "div",
    { className: "stat" },
    line("55%"),
    el("div", { className: "sk-gap" }, line("40%", 24)),
    el("div", { className: "sk-gap" }, line("100%", 4)),
  );

const row = (width: string) =>
  el(
    "tr",
    {},
    el(
      "td",
      { className: "main" },
      el(
        "div",
        { className: "crawler-id" },
        el("span", { className: "sk sk-logo" }),
        el(
          "div",
          { className: "crawler-text", style: "flex:1" },
          line(width),
          el("div", { className: "sk-gap" }, line("28%", 8)),
        ),
      ),
    ),
    el("td", { className: "tools" }, line("70px", 20)),
  );

const head = (width: string) => el("div", { className: "group-head sk-head" }, line(width, 12));

/** Placeholder in the shape of the crawler list, shown until the first result arrives. */
export const skeleton = () =>
  el(
    "section",
    { className: "skeleton", "aria-busy": "true" },
    el("p", { className: "visually-hidden", role: "status" }, "Checking this page…"),
    frame(el("div", { className: "stats" }, tile(), tile())),
    el("div", { className: "probe" }, el("span", { className: "sk sk-button" })),
    head("34%"),
    frame(el("table", {}, el("tbody", {}, row("38%"), row("30%"), row("44%")))),
    head("24%"),
    frame(el("table", {}, el("tbody", {}, row("46%"), row("34%")))),
    head("30%"),
    head("42%"),
    head("26%"),
  );
