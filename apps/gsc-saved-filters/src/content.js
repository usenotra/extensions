(() => {
  const { labels, maxExpressionLength } = globalThis.GSC_FILTERS;
  const store = globalThis.GscStore;
  const HOST_ATTR = "data-gsc-saved-filters";
  const renderers = new Set();
  let showAll = false;

  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  const waitFor = async (check, timeout = 2000) => {
    const start = Date.now();
    while (Date.now() - start < timeout) {
      const result = check();
      if (result) {
        return result;
      }
      await sleep(50);
    }
    return null;
  };

  const isVisible = (el) => {
    if (!el.isConnected) {
      return false;
    }
    const rect = el.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
  };

  const textOf = (el) => (el?.innerText ?? el?.textContent ?? "").replace(/\s+/g, " ").trim();

  const press = (el) => {
    const init = { bubbles: true, cancelable: true, composed: true, view: window };
    el.dispatchEvent(new PointerEvent("pointerdown", init));
    el.dispatchEvent(new MouseEvent("mousedown", init));
    el.dispatchEvent(new PointerEvent("pointerup", init));
    el.dispatchEvent(new MouseEvent("mouseup", init));
    el.dispatchEvent(new MouseEvent("click", init));
  };

  const findButton = (root, label) =>
    [...root.querySelectorAll('button, [role="button"]')].find(
      (el) => textOf(el) === label && isVisible(el),
    );

  const isDisabled = (el) =>
    el.disabled || el.getAttribute("aria-disabled") === "true" || el.hasAttribute("disabled");

  const findInput = (dialog) =>
    [...dialog.querySelectorAll('input[type="text"], input:not([type]), textarea')].find(
      (el) => isVisible(el) && !el.closest(`[${HOST_ATTR}]`),
    );

  const findSelects = (dialog) =>
    [...dialog.querySelectorAll('[role="combobox"], [aria-haspopup="listbox"]')].filter(
      (el, _, all) =>
        isVisible(el) &&
        !el.closest(`[${HOST_ATTR}]`) &&
        !all.some((other) => other !== el && other.contains(el)),
    );

  const dialogTitle = (dialog) => {
    const labelledBy = dialog.getAttribute("aria-labelledby");
    const labelled = labelledBy
      ?.split(" ")
      .map((id) => document.getElementById(id))
      .find(Boolean);
    const heading = dialog.querySelector('h1, h2, h3, [role="heading"]');
    return (
      textOf(labelled) ||
      dialog.getAttribute("aria-label") ||
      textOf(heading) ||
      textOf(dialog).split(" ")[0] ||
      ""
    );
  };

  const dimensionOf = (dialog) => {
    const title = dialogTitle(dialog).toLowerCase();
    if (title.startsWith("page")) {
      return "page";
    }
    if (title.startsWith("quer")) {
      return "query";
    }
    return title.split(" ")[0] || "any";
  };

  const isFilterDialog = (dialog) =>
    isVisible(dialog) && Boolean(findInput(dialog)) && Boolean(findButton(dialog, labels.apply));

  const selectedLabel = (trigger) =>
    textOf(trigger.querySelector('[role="option"][aria-selected="true"]')) || textOf(trigger);

  const selectOption = async (trigger, label) => {
    if (selectedLabel(trigger).startsWith(label)) {
      return true;
    }
    press(trigger);
    const option = await waitFor(() =>
      [
        ...document.querySelectorAll('[role="option"], [role="menuitem"], [role="menuitemradio"]'),
      ].find((el) => textOf(el) === label && isVisible(el)),
    );
    if (!option) {
      press(trigger);
      return false;
    }
    press(option);
    return Boolean(
      await waitFor(
        () =>
          selectedLabel(trigger).startsWith(label) &&
          trigger.getAttribute("aria-expanded") !== "true",
        1000,
      ),
    );
  };

  const setValue = (input, value) => {
    input.focus();
    input.select();
    const inserted = value ? document.execCommand("insertText", false, value) : false;
    if (!inserted || input.value !== value) {
      const proto = input instanceof HTMLTextAreaElement ? HTMLTextAreaElement : HTMLInputElement;
      Object.getOwnPropertyDescriptor(proto.prototype, "value").set.call(input, value);
      input.dispatchEvent(new Event("input", { bubbles: true }));
      input.dispatchEvent(new Event("change", { bubbles: true }));
    }
    input.dispatchEvent(new KeyboardEvent("keyup", { bubbles: true, key: "End" }));
  };

  const readState = (dialog) => {
    const [typeSelect, matchSelect] = findSelects(dialog);
    return {
      dimension: dimensionOf(dialog),
      isRegex: Boolean(typeSelect) && selectedLabel(typeSelect).startsWith(labels.customRegex),
      negate: Boolean(matchSelect) && selectedLabel(matchSelect).startsWith(labels.notMatchesRegex),
      expression: findInput(dialog)?.value ?? "",
    };
  };

  const applyFilter = async (dialog, filter, submit) => {
    const [typeSelect] = findSelects(dialog);
    if (!typeSelect || !(await selectOption(typeSelect, labels.customRegex))) {
      throw new Error(`Couldn't switch the filter to "${labels.customRegex}".`);
    }
    const matchSelect = await waitFor(() => findSelects(dialog)[1]);
    const matchLabel = filter.negate ? labels.notMatchesRegex : labels.matchesRegex;
    if (!matchSelect || !(await selectOption(matchSelect, matchLabel))) {
      throw new Error(`Couldn't select "${matchLabel}".`);
    }
    const input = await waitFor(() => findInput(dialog));
    if (!input) {
      throw new Error("Couldn't find the expression field.");
    }
    setValue(input, filter.expression);
    if (!submit) {
      return;
    }
    const apply = await waitFor(() => {
      const button = findButton(dialog, labels.apply);
      return button && !isDisabled(button) ? button : null;
    });
    if (!apply) {
      throw new Error("The Apply button stayed disabled.");
    }
    press(apply);
  };

  const STYLES = `
    :host { all: initial; display: block; font-family: "Google Sans", Roboto, Arial, sans-serif; color: #3c4043; }
    .panel { border: 1px solid #dadce0; border-radius: 8px; padding: 10px 12px; margin: 4px 24px 8px; display: grid; gap: 8px; }
    .row { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
    .title { font-size: 12px; font-weight: 500; letter-spacing: .02em; text-transform: uppercase; color: #5f6368; }
    .chips { display: flex; flex-wrap: wrap; gap: 6px; max-height: 132px; overflow-y: auto; }
    .chip { font: inherit; font-size: 13px; line-height: 18px; border: 1px solid #dadce0; background: #fff; color: #3c4043; border-radius: 16px; padding: 4px 12px; cursor: pointer; max-width: 240px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .chip, .link { touch-action: manipulation; }
    .chip:hover { background: #f1f3f4; }
    .link:hover:not(:disabled) { text-decoration: underline; }
    .chip:focus-visible, .link:focus-visible, .field:focus-visible { outline: 2px solid #1a73e8; outline-offset: 1px; }
    .chip.recent { border-style: dashed; }
    .neg { color: #d93025; font-weight: 500; margin-right: 4px; }
    .muted { font-size: 12px; color: #80868b; }
    .link { font: inherit; font-size: 13px; color: #1a73e8; background: none; border: 0; padding: 2px 0; cursor: pointer; font-weight: 500; }
    .link:disabled { color: #bdc1c6; cursor: default; }
    .form { display: flex; gap: 8px; align-items: center; }
    .field { flex: 1; font: inherit; font-size: 13px; border: 1px solid #dadce0; border-radius: 4px; padding: 6px 8px; color: #202124; }
    .error { font-size: 12px; color: #d93025; }
  `;

  const el = (tag, props = {}, children = []) => {
    const node = Object.assign(document.createElement(tag), props);
    node.append(...children);
    return node;
  };

  const chip = (filter, dialog, { recent, onError, fillByDefault }) => {
    const hint = fillByDefault
      ? "Click to fill · Alt+click to apply"
      : "Click to apply · Alt+click to fill only";
    const button = el("button", {
      className: recent ? "chip recent" : "chip",
      type: "button",
      title: `${filter.negate ? "Doesn’t match" : "Matches"}: ${filter.expression}\n${hint}`,
    });
    if (filter.negate) {
      button.append(el("span", { className: "neg", textContent: "≠" }));
    }
    button.append(recent ? filter.expression : filter.name);
    button.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      applyFilter(dialog, filter, fillByDefault === event.altKey).catch((error) =>
        onError(error.message),
      );
    });
    return button;
  };

  const mount = (dialog) => {
    const apply = findButton(dialog, labels.apply);
    const input = findInput(dialog);
    let anchor = apply;
    while (anchor.parentElement && !anchor.parentElement.contains(input)) {
      anchor = anchor.parentElement;
    }
    if (!anchor.parentElement || anchor === dialog) {
      return;
    }

    const host = el("div");
    host.setAttribute(HOST_ATTR, "");
    const root = host.attachShadow({ mode: "open" });
    root.append(el("style", { textContent: STYLES }));
    const panel = el("div", { className: "panel" });
    root.append(panel);
    anchor.parentElement.insertBefore(host, anchor);

    for (const type of [
      "click",
      "mousedown",
      "pointerdown",
      "keydown",
      "keyup",
      "keypress",
      "input",
    ]) {
      host.addEventListener(type, (event) => event.stopPropagation());
    }

    let saving = false;
    let error = "";

    const render = async () => {
      if (!host.isConnected) {
        renderers.delete(render);
        return;
      }
      const dimension = dimensionOf(dialog);
      const [saved, recent, settings] = await Promise.all([
        store.list(),
        store.recent(),
        store.settings(),
      ]);
      const fillByDefault = settings.clickAction === "fill";
      const visible = showAll
        ? saved
        : saved.filter((item) => item.dimension === "any" || item.dimension === dimension);
      const recentVisible = (settings.showRecent ? recent : [])
        .filter((item) => showAll || item.dimension === dimension)
        .filter((item) => !saved.some((s) => store.sameFilter(s, item)));
      const onError = (message) => {
        error = message;
        render();
      };

      const toggle = el("button", {
        className: "link",
        type: "button",
        textContent: showAll ? `Only ${dimension}` : "Show all",
      });
      toggle.addEventListener("click", () => {
        showAll = !showAll;
        rerenderAll();
      });

      const children = [
        el("div", { className: "row" }, [
          el("span", { className: "title", textContent: "Saved filters" }),
          saved.length > visible.length || showAll ? toggle : "",
        ]),
        visible.length
          ? el(
              "div",
              { className: "chips" },
              visible.map((item) => chip(item, dialog, { onError, fillByDefault })),
            )
          : el("span", {
              className: "muted",
              textContent: "Nothing saved yet. Type a regex below and save it.",
            }),
      ];

      if (recentVisible.length) {
        children.push(
          el("span", { className: "title", textContent: "Recent" }),
          el(
            "div",
            { className: "chips" },
            recentVisible.map((item) =>
              chip(item, dialog, { recent: true, onError, fillByDefault }),
            ),
          ),
        );
      }

      if (saving) {
        const name = el("input", {
          className: "field",
          placeholder: "Name, e.g. Blog posts…",
          ariaLabel: "Filter name",
          autocomplete: "off",
          maxLength: 80,
        });
        const confirm = el("button", { className: "link", type: "button", textContent: "Save" });
        const cancel = el("button", { className: "link", type: "button", textContent: "Cancel" });
        const submit = async () => {
          const state = readState(dialog);
          if (!name.value.trim()) {
            name.focus();
            return;
          }
          await store.save({
            name: name.value,
            dimension: state.dimension,
            negate: state.isRegex && state.negate,
            expression: state.expression,
          });
          saving = false;
          error = "";
        };
        confirm.addEventListener("click", submit);
        cancel.addEventListener("click", () => {
          saving = false;
          render();
        });
        name.addEventListener("keydown", (event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            submit();
          }
          if (event.key === "Escape") {
            event.preventDefault();
            saving = false;
            render();
          }
        });
        children.push(el("div", { className: "form" }, [name, confirm, cancel]));
        queueMicrotask(() => name.focus());
      } else {
        const save = el("button", {
          className: "link",
          type: "button",
          textContent: "+ Save current expression",
        });
        save.addEventListener("click", () => {
          const { expression } = readState(dialog);
          if (!expression.trim()) {
            error = "Type an expression first.";
          } else if (expression.length > maxExpressionLength) {
            error = `Search Console limits expressions to ${maxExpressionLength} characters.`;
          } else {
            error = "";
            saving = true;
          }
          render();
        });
        children.push(el("div", { className: "row" }, [save]));
      }

      if (error) {
        children.push(el("span", { className: "error", role: "alert", textContent: error }));
      }

      panel.replaceChildren(...children);
    };

    renderers.add(render);
    render();
  };

  const rerenderAll = () => {
    for (const render of renderers) {
      render();
    }
  };

  const scan = () => {
    for (const dialog of document.querySelectorAll('[role="dialog"], [role="alertdialog"]')) {
      if (!dialog.querySelector(`[${HOST_ATTR}]`) && isFilterDialog(dialog)) {
        mount(dialog);
      }
    }
  };

  const rememberApplied = async (dialog) => {
    const state = readState(dialog);
    if (state.isRegex && state.expression && (await store.settings()).showRecent) {
      store.pushRecent({
        name: state.expression,
        dimension: state.dimension,
        negate: state.negate,
        expression: state.expression,
      });
    }
  };

  document.addEventListener(
    "click",
    (event) => {
      const button = event.target.closest?.('button, [role="button"]');
      const dialog = button?.closest('[role="dialog"], [role="alertdialog"]');
      if (dialog && event.isTrusted && textOf(button) === labels.apply && !isDisabled(button)) {
        rememberApplied(dialog);
      }
    },
    true,
  );

  document.addEventListener(
    "keydown",
    (event) => {
      const dialog = event.target.closest?.('[role="dialog"], [role="alertdialog"]');
      if (
        dialog &&
        event.isTrusted &&
        event.key === "Enter" &&
        event.target === findInput(dialog)
      ) {
        rememberApplied(dialog);
      }
    },
    true,
  );

  let queued = false;
  new MutationObserver(() => {
    if (queued) {
      return;
    }
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      scan();
    });
  }).observe(document.body, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ["aria-hidden"],
  });

  let lastHref = "";
  const trackProperty = () => {
    if (location.href !== lastHref) {
      lastHref = location.href;
      store.rememberProperty(globalThis.GscUrl.parse(location.href));
    }
  };
  setInterval(trackProperty, 2000);
  trackProperty();

  store.ensureStarters().catch(() => 0);
  store.onChange(rerenderAll);
  scan();
})();
