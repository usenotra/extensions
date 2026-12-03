(() => {
  const { dimensions, settingsKey, recentKey, storagePrefix } = globalThis.GSC_FILTERS;
  const store = globalThis.GscStore;
  const importInput = document.getElementById("import");
  const importStatus = document.getElementById("import-status");
  const recentList = document.getElementById("recent");
  const clearRecent = document.getElementById("clear-recent");
  const clickAction = document.getElementById("click-action");
  const showRecent = document.getElementById("show-recent");
  const settingsStatus = document.getElementById("settings-status");
  const starterStatus = document.getElementById("starter-status");
  const brandTerms = document.getElementById("brand-terms");

  document.getElementById("restore-starters").addEventListener("click", async () => {
    const { added } = await store.restoreStarters();
    say(
      starterStatus,
      added ? `Restored ${added} starter filters.` : "All starter filters are already saved.",
    );
  });

  const addBrand = async () => {
    const terms = brandTerms.value
      .split(",")
      .map((term) => term.trim())
      .filter(Boolean);
    if (!terms.length) {
      say(starterStatus, "Type at least one brand name.", true);
      brandTerms.focus();
      return;
    }
    const { added } = await store.addBrandFilters(terms);
    brandTerms.value = "";
    say(
      starterStatus,
      added ? "Added Brand and Non-brand filters." : "Those brand filters are already saved.",
    );
  };

  document.getElementById("add-brand").addEventListener("click", addBrand);
  brandTerms.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      addBrand();
    }
  });

  const dimensionLabel = (value) =>
    dimensions.find((item) => item.value === value)?.label ??
    value.charAt(0).toUpperCase() + value.slice(1);

  const say = (target, message, isError = false) => {
    target.textContent = message;
    target.classList.toggle("error", isError);
  };

  importInput.addEventListener("change", async () => {
    const [file] = importInput.files;
    importInput.value = "";
    if (!file) {
      return;
    }
    const replace =
      document.querySelector('input[name="import-mode"]:checked')?.value === "replace";
    let filters;
    try {
      filters = store.parseExport(await file.text());
    } catch {
      say(
        importStatus,
        `“${file.name}” isn’t a filters export. Export from this extension and try again.`,
        true,
      );
      return;
    }
    if (
      replace &&
      !confirm(`Replace all your saved filters with the ${filters.length} in “${file.name}”?`)
    ) {
      return;
    }
    const { added, total, removed } = await store.importFilters(filters, { replace });
    const skipped = total - added;
    say(
      importStatus,
      [
        replace ? `Removed ${removed} and imported ${added}` : `Imported ${added} of ${total}`,
        skipped && !replace ? `${skipped} already saved` : "",
      ]
        .filter(Boolean)
        .join(", ") + ".",
    );
  });

  const recentRow = (item, saved) => {
    const tr = document.createElement("tr");
    const main = document.createElement("td");
    main.className = "main";
    const dim = document.createElement("div");
    dim.className = "name";
    dim.textContent = dimensionLabel(item.dimension);
    const expr = document.createElement("div");
    expr.className = "expr";
    expr.translate = false;
    if (item.negate) {
      const neg = document.createElement("span");
      neg.className = "neg";
      neg.textContent = "≠ ";
      expr.append(neg);
    }
    expr.append(item.expression);
    expr.title = item.expression;
    main.append(dim, expr);

    const tools = document.createElement("td");
    tools.className = "tools";
    const action = document.createElement("button");
    action.type = "button";
    action.className = "link";
    if (saved) {
      action.textContent = "Saved";
      action.disabled = true;
    } else {
      action.textContent = "Save";
      action.addEventListener("click", async () => {
        const name = prompt("Name this filter", item.expression.slice(0, 40));
        if (name?.trim()) {
          await store.save({ ...item, id: undefined, name });
        }
      });
    }
    tools.append(action);
    tr.append(main, tools);
    return tr;
  };

  const renderRecent = async () => {
    const [recent, saved] = await Promise.all([store.recent(), store.list()]);
    clearRecent.hidden = !recent.length;
    if (!recent.length) {
      const empty = document.createElement("p");
      empty.className = "empty";
      empty.textContent =
        "Nothing yet. Regex filters you apply by hand in Search Console show up here.";
      recentList.replaceChildren(empty);
      return;
    }
    const table = document.createElement("table");
    table.append(
      ...recent.map((item) =>
        recentRow(
          item,
          saved.some((filter) => store.sameFilter(filter, item)),
        ),
      ),
    );
    recentList.replaceChildren(table);
  };

  clearRecent.addEventListener("click", async () => {
    if (confirm("Clear your recent filters?")) {
      await store.clearRecent();
    }
  });

  const renderSettings = async () => {
    const settings = await store.settings();
    clickAction.value = settings.clickAction;
    showRecent.checked = settings.showRecent;
  };

  const saveSetting = async (patch) => {
    await store.saveSettings(patch);
    say(settingsStatus, "Saved. Open filter dialogs update right away.");
  };

  clickAction.addEventListener("change", () => saveSetting({ clickAction: clickAction.value }));
  showRecent.addEventListener("change", () => saveSetting({ showRecent: showRecent.checked }));

  store.onChange((changes) => {
    if (settingsKey in changes) {
      renderSettings();
    }
    if (recentKey in changes || Object.keys(changes).some((key) => key.startsWith(storagePrefix))) {
      renderRecent();
    }
  });

  renderRecent();
  renderSettings();
})();
