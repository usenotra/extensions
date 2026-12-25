// Entry for robots.js, which the browser runs on every robots.txt file: the browser's own plain-text
// page with a logo beside each bot name, details on hover, and a checkbox that turns them off.
import { explainBotsKey } from "../constants/file-views.ts";
import { toggleBar } from "../file-views/toggle-bar.ts";
import { annotateRobots } from "./annotate.ts";

const setUp = (file: HTMLElement) => {
  const text = file.textContent ?? "";
  const { content, tooltip, hide } = annotateRobots(text);
  document.documentElement.classList.add("notra-robots");
  document.body.prepend(
    toggleBar("Explain bots", explainBotsKey, (on) => {
      hide();
      file.replaceChildren(...(on ? content : [text]));
    }),
  );
  document.body.append(tooltip);
  document.addEventListener("scroll", hide, { passive: true });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      hide();
    }
  });
};

// Browsers put a plain-text file in a single <pre>. Anything else at the address, such as an HTML
// error page, stays untouched.
const file =
  location.pathname === "/robots.txt" && document.contentType === "text/plain"
    ? document.querySelector<HTMLElement>("body > pre")
    : null;
if (file && !document.querySelector(".notra-bar")) {
  setUp(file);
}
