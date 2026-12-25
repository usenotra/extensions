import { el } from "../popup/dom.ts";

const api = globalThis.browser ?? chrome;

/**
 * The checkbox bar above a file, like the one Chrome shows above JSON. It starts ticked unless the
 * reader unticked it on an earlier file, and calls `onChange` with the first value and every change.
 */
export const toggleBar = (label: string, key: string, onChange: (on: boolean) => void) => {
  const checkbox = el("input", { type: "checkbox", checked: true });
  checkbox.addEventListener("change", () => {
    onChange(checkbox.checked);
    void api.storage.local.set({ [key]: checkbox.checked });
  });
  void api.storage.local
    .get(key)
    .catch(() => ({}))
    .then((stored: Record<string, unknown>) => {
      checkbox.checked = stored[key] !== false;
      onChange(checkbox.checked);
    });
  return el("div", { className: "notra-bar" }, el("label", {}, label, checkbox));
};
