(() => {
  const { dimensions, maxExpressionLength } = globalThis.GSC_FILTERS;
  const store = globalThis.GscStore;
  const gscUrl = globalThis.GscUrl;
  const applyBar = document.getElementById("apply-bar");
  const reportLabels = { search: "Search results", ai: "Gen AI" };
  let target = null;
  const form = document.getElementById("form");
  const list = document.getElementById("list");
  const hint = document.getElementById("hint");
  const status = document.getElementById("status");
  const cancel = document.getElementById("cancel");
  const submit = document.getElementById("submit");
  const search = document.getElementById("search");
  const exportButton = document.getElementById("export");
  const newFilter = document.getElementById("new-filter");
  const collapsible = form.hasAttribute("data-collapsible");

  const showForm = (visible) => {
    if (!collapsible) {
      return;
    }
    form.hidden = !visible;
    newFilter.hidden = visible;
  };

  newFilter?.addEventListener("click", () => {
    showForm(true);
    cancel.hidden = false;
    form.name.focus();
  });

  const dimensionLabel = (value) =>
    dimensions.find((item) => item.value === value)?.label ??
    value.charAt(0).toUpperCase() + value.slice(1);

  for (const { value, label } of dimensions) {
    form.dimension.append(new Option(label, value));
  }

  const flash = (message) => {
    status.textContent = message;
    setTimeout(() => {
      if (status.textContent === message) {
        status.textContent = "";
      }
    }, 3000);
  };

  const warningFor = (expression) => {
    if (expression.length > maxExpressionLength) {
      return `Search Console rejects expressions over ${maxExpressionLength} characters.`;
    }
    if (/\(\?<?[=!]/.test(expression)) {
      return "Search Console uses RE2, which doesn't support lookahead or lookbehind.";
    }
    if (/\\[1-9]/.test(expression)) {
      return "Search Console uses RE2, which doesn't support backreferences.";
    }
    return "";
  };

  const updateHint = () => {
    const warning = warningFor(form.expression.value);
    hint.textContent = warning;
    hint.hidden = !warning;
  };

  const resetForm = () => {
    form.reset();
    form.id.value = "";
    cancel.hidden = true;
    submit.textContent = "Save filter";
    updateHint();
    showForm(false);
  };

  const edit = (filter) => {
    if (!dimensions.some((item) => item.value === filter.dimension)) {
      form.dimension.append(new Option(dimensionLabel(filter.dimension), filter.dimension));
    }
    form.id.value = filter.id;
    form.name.value = filter.name;
    form.dimension.value = filter.dimension;
    form.negate.value = String(filter.negate);
    form.expression.value = filter.expression;
    cancel.hidden = false;
    submit.textContent = "Update filter";
    showForm(true);
    updateHint();
    form.name.focus();
  };

  const row = (filter) => {
    const tr = document.createElement("tr");
    const main = document.createElement("td");
    main.className = "main";
    const name = document.createElement("div");
    name.className = "name";
    name.textContent = filter.name;
    const expr = document.createElement("div");
    expr.className = "expr";
    if (filter.negate) {
      const neg = document.createElement("span");
      neg.className = "neg";
      neg.textContent = "≠ ";
      expr.append(neg);
    }
    expr.append(filter.expression);
    expr.title = filter.expression;
    main.append(name, expr);

    const tools = document.createElement("td");
    tools.className = "tools";
    const applyButtons = applyButtonsFor(filter);
    const copy = Object.assign(document.createElement("button"), {
      type: "button",
      className: "link",
      textContent: "Copy",
    });
    copy.addEventListener("click", async () => {
      await navigator.clipboard.writeText(filter.expression);
      flash(`Copied "${filter.name}".`);
    });
    const editButton = Object.assign(document.createElement("button"), {
      type: "button",
      className: "link",
      textContent: "Edit",
    });
    editButton.addEventListener("click", () => edit(filter));
    const remove = Object.assign(document.createElement("button"), {
      type: "button",
      className: "link danger",
      textContent: "Delete",
    });
    remove.addEventListener("click", async () => {
      if (confirm(`Delete "${filter.name}"?`)) {
        await store.remove(filter.id);
        if (form.id.value === filter.id) {
          resetForm();
        }
      }
    });
    const links = document.createElement("div");
    links.className = "links";
    links.append(copy, editButton, remove);
    if (applyButtons) {
      tools.append(applyButtons);
    }
    tools.append(links);
    tr.append(main, tools);
    return tr;
  };

  function applyButtonsFor(filter) {
    if (!target) {
      return null;
    }
    const wrap = document.createElement("div");
    wrap.className = "apply";
    const dimensions = filter.dimension === "any" ? ["page", "query"] : [filter.dimension];
    const usable = dimensions.filter(
      (dimension) =>
        ["page", "query"].includes(dimension) && gscUrl.supports(target.report, dimension),
    );
    if (!usable.length) {
      const button = Object.assign(document.createElement("button"), {
        type: "button",
        className: "apply-button",
        textContent: "Apply",
        disabled: true,
        title: `The ${reportLabels[target.report]} report can't filter by ${filter.dimension}.`,
      });
      wrap.append(button);
      return wrap;
    }
    for (const dimension of usable) {
      const label =
        filter.dimension === "any" && usable.length > 1
          ? dimension === "page"
            ? "Page"
            : "Query"
          : "Apply";
      const button = Object.assign(document.createElement("button"), {
        type: "button",
        className: "apply-button",
        textContent: label,
        title: `Open ${reportLabels[target.report]} filtered by ${dimension}`,
      });
      button.addEventListener("click", async () => {
        const url = gscUrl.build(target.context, target.report, dimension, filter);
        await store.openUrl(url, target.tabId);
        window.close();
      });
      wrap.append(button);
    }
    return wrap;
  }

  const renderApplyBar = () => {
    const label = document.createElement("span");
    label.className = "apply-label";
    label.append("Apply to ");
    const property = document.createElement("strong");
    property.textContent = gscUrl.propertyLabel(target.context.resourceId);
    label.append(property, target.tabId ? "" : " (new tab)");
    const segmented = document.createElement("div");
    segmented.className = "segmented";
    segmented.setAttribute("role", "radiogroup");
    segmented.setAttribute("aria-label", "Report");
    for (const report of ["search", "ai"]) {
      const option = Object.assign(document.createElement("button"), {
        type: "button",
        textContent: reportLabels[report],
      });
      option.setAttribute("role", "radio");
      option.setAttribute("aria-checked", String(target.report === report));
      option.addEventListener("click", () => {
        target.report = report;
        renderApplyBar();
        render();
      });
      segmented.append(option);
    }
    applyBar.replaceChildren(label, segmented);
    applyBar.hidden = false;
  };

  const initApply = async () => {
    if (!applyBar) {
      return;
    }
    const tab = await store.activeTab().catch(() => null);
    const current = tab?.url ? gscUrl.parse(tab.url) : null;
    if (current) {
      await store.rememberProperty(current);
      target = { context: current, report: current.report ?? "search", tabId: tab.id };
    } else {
      const last = await store.lastProperty();
      if (last) {
        target = { context: { ...last, report: null, href: null }, report: "search", tabId: null };
      }
    }
    if (target) {
      renderApplyBar();
    }
  };

  const emptyMessage = (text) => {
    const empty = document.createElement("p");
    empty.className = "empty";
    empty.textContent = text;
    return empty;
  };

  const render = async () => {
    const all = await store.list();
    const term = search?.value.trim().toLowerCase() ?? "";
    const filters = term
      ? all.filter(
          (filter) =>
            filter.name.toLowerCase().includes(term) ||
            filter.expression.toLowerCase().includes(term),
        )
      : all;
    if (search) {
      document.getElementById("count").textContent = term
        ? `${filters.length} of ${all.length}`
        : String(all.length);
    }
    if (!all.length) {
      list.replaceChildren(
        emptyMessage(
          "No saved filters yet. Add one here, or open a Page or Query filter in Search Console and save it from there.",
        ),
      );
      return;
    }
    if (!filters.length) {
      list.replaceChildren(emptyMessage(`No filters match "${search.value.trim()}".`));
      return;
    }
    const groups = Map.groupBy(filters, (filter) => filter.dimension);
    const order = [...dimensions.map((item) => item.value), ...groups.keys()];
    const sections = [...new Set(order)]
      .filter((key) => groups.has(key))
      .flatMap((key) => {
        const heading = document.createElement("h2");
        heading.textContent = dimensionLabel(key);
        const table = document.createElement("table");
        table.append(...groups.get(key).map(row));
        return [heading, table];
      });
    list.replaceChildren(...sections);
  };

  form.expression.addEventListener("input", updateHint);
  cancel.addEventListener("click", resetForm);

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (form.expression.value.length > maxExpressionLength) {
      updateHint();
      return;
    }
    await store.save({
      id: form.id.value || undefined,
      name: form.name.value,
      dimension: form.dimension.value,
      negate: form.negate.value === "true",
      expression: form.expression.value.trim(),
    });
    flash(form.id.value ? "Filter updated." : "Filter saved.");
    resetForm();
  });

  exportButton?.addEventListener("click", async () => {
    const blob = new Blob([await store.exportJson()], { type: "application/json" });
    const link = Object.assign(document.createElement("a"), {
      href: URL.createObjectURL(blob),
      download: "search-console-filters.json",
    });
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  });

  search?.addEventListener("input", render);

  document.getElementById("open-settings")?.addEventListener("click", () => {
    store.openSettings();
    window.close();
  });

  store.onChange(render);
  store
    .ensureStarters()
    .catch(() => 0)
    .then(initApply)
    .finally(render);
})();
