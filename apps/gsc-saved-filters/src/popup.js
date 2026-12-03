(() => {
  const { dimensions, maxExpressionLength } = globalThis.GSC_FILTERS;
  const store = globalThis.GscStore;
  const form = document.getElementById("form");
  const list = document.getElementById("list");
  const hint = document.getElementById("hint");
  const status = document.getElementById("status");
  const cancel = document.getElementById("cancel");
  const submit = document.getElementById("submit");
  const importInput = document.getElementById("import");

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
    tools.append(copy, editButton, remove);
    tr.append(main, tools);
    return tr;
  };

  const render = async () => {
    const filters = await store.list();
    if (!filters.length) {
      const empty = document.createElement("p");
      empty.className = "empty";
      empty.textContent =
        "No saved filters yet. Add one here, or open a Page or Query filter in Search Console and save it from there.";
      list.replaceChildren(empty);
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

  document.getElementById("export").addEventListener("click", async () => {
    const filters = await store.list();
    const blob = new Blob([JSON.stringify({ version: 1, filters }, null, 2)], {
      type: "application/json",
    });
    const link = Object.assign(document.createElement("a"), {
      href: URL.createObjectURL(blob),
      download: "search-console-filters.json",
    });
    link.click();
    URL.revokeObjectURL(link.href);
  });

  importInput.addEventListener("change", async () => {
    const [file] = importInput.files;
    importInput.value = "";
    if (!file) {
      return;
    }
    try {
      const parsed = JSON.parse(await file.text());
      const incoming = Array.isArray(parsed) ? parsed : parsed.filters;
      const valid = (incoming ?? []).filter(
        (item) => typeof item?.name === "string" && typeof item?.expression === "string",
      );
      const existing = await store.list();
      const fresh = valid.filter((item) => !existing.some((s) => store.sameFilter(s, item)));
      for (const item of fresh) {
        await store.save({ ...item, id: undefined });
      }
      flash(`Imported ${fresh.length} of ${valid.length} filters.`);
    } catch {
      flash("That file isn't a valid filters export.");
    }
  });

  store.onChange(render);
  render();
})();
