(() => {
  const { dimensions, maxExpressionLength, defaultGroup } = globalThis.GSC_FILTERS;
  const store = globalThis.GscStore;
  const gscUrl = globalThis.GscUrl;
  const applyBar = document.getElementById("apply-bar");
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
  const newGroup = document.getElementById("new-group");
  const groupOptions = document.getElementById("group-options");
  const collapsible = form.hasAttribute("data-collapsible");

  const showForm = (visible) => {
    if (!collapsible) {
      return;
    }
    form.hidden = !visible;
    (newFilter.closest(".list-actions") ?? newFilter).hidden = visible;
  };

  const startNew = (group = defaultGroup) => {
    resetForm();
    form.group.value = group;
    showForm(true);
    cancel.hidden = false;
    form.scrollIntoView({ block: "nearest" });
    form.name.focus();
  };

  newFilter?.addEventListener("click", () => startNew());

  newGroup?.addEventListener("click", async () => {
    const name = prompt("Name the new group", "")?.trim();
    if (!name) {
      return;
    }
    if (await store.createGroup(name)) {
      await store.setCollapsed(name, false);
      flash(`Created “${name}”.`);
    } else {
      flash(`“${name}” already exists.`);
    }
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
    form.group.value = defaultGroup;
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
    form.group.value = filter.group;
    cancel.hidden = false;
    submit.textContent = "Update filter";
    showForm(true);
    updateHint();
    form.name.focus();
  };

  const svg = (paths) =>
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;

  const svgParser = new DOMParser();

  const iconNode = (markup) =>
    document.importNode(svgParser.parseFromString(markup, "image/svg+xml").documentElement, true);

  const ICONS = {
    more: svg(
      '<circle cx="12" cy="5" r="1.2" fill="currentColor"/><circle cx="12" cy="12" r="1.2" fill="currentColor"/><circle cx="12" cy="19" r="1.2" fill="currentColor"/>',
    ),
    copy: svg(
      '<rect x="9" y="9" width="11" height="11" rx="2.5"/><path d="M5 15V6.5A2.5 2.5 0 0 1 7.5 4H15"/>',
    ),
    edit: svg('<path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16v4Z"/><path d="m13.5 6.5 4 4"/>'),
    plus: svg('<path d="M12 5v14M5 12h14"/>'),
    check: svg('<path d="m5 12.5 4.5 4.5L19 7.5"/>'),
    external: svg(
      '<path d="M14 4h6v6"/><path d="M20 4 11 13"/><path d="M18 14v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4"/>',
    ),
    chevronDown: svg('<path d="m6 9 6 6 6-6"/>'),
    globe: svg(
      '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
    ),
    chevron: svg('<path d="m9 6 6 6-6 6"/>'),
    trash: svg(
      '<path d="M4 7h16"/><path d="M10 11v6M14 11v6"/><path d="M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12"/><path d="M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>',
    ),
  };

  const menu = Object.assign(document.createElement("div"), {
    className: "menu",
    popover: "auto",
    role: "menu",
  });
  document.body.append(menu);
  let menuTrigger = null;
  let dismissed = { trigger: null, at: 0 };

  const menuItems = () => [...menu.querySelectorAll(".menu-item")];

  const openMenu = (trigger, entries, { matchWidth = false } = {}) => {
    if (dismissed.trigger === trigger && performance.now() - dismissed.at < 400) {
      dismissed = { trigger: null, at: 0 };
      return;
    }
    if (menuTrigger === trigger && menu.matches(":popover-open")) {
      menu.hidePopover();
      return;
    }
    menu.replaceChildren(
      ...entries.map((entry) => {
        if (!entry) {
          return Object.assign(document.createElement("div"), {
            className: "menu-separator",
            role: "separator",
          });
        }
        const item = Object.assign(document.createElement("button"), {
          type: "button",
          className: entry.danger ? "menu-item danger" : "menu-item",
          role: entry.checked === undefined ? "menuitem" : "menuitemradio",
          tabIndex: -1,
        });
        if (entry.checked !== undefined) {
          item.ariaChecked = String(entry.checked);
        }
        if (entry.iconNode) {
          item.append(entry.iconNode);
        } else {
          item.append(iconNode(entry.icon));
        }
        const labelNode = Object.assign(document.createElement("span"), {
          className: "menu-label",
          textContent: entry.label,
        });
        if (entry.detail) {
          item.classList.add("has-detail");
          labelNode.append(
            Object.assign(document.createElement("span"), {
              className: "menu-detail",
              textContent: entry.detail,
            }),
          );
        }
        item.append(labelNode);
        if (entry.note) {
          item.append(
            Object.assign(document.createElement("span"), {
              className: "menu-note",
              textContent: entry.note,
            }),
          );
        }
        if (entry.checked) {
          item.append(iconNode(ICONS.check));
        }
        item.addEventListener("click", () => {
          menu.hidePopover();
          entry.run();
        });
        return item;
      }),
    );
    menuTrigger = trigger;
    trigger.ariaExpanded = "true";
    menu.style.width = matchWidth ? `${trigger.offsetWidth}px` : "";
    menu.showPopover();
    const rect = trigger.getBoundingClientRect();
    const width = menu.offsetWidth;
    const height = menu.offsetHeight;
    const below = rect.bottom + 6 + height <= window.innerHeight;
    menu.style.left = `${Math.max(8, Math.min(rect.right - width, window.innerWidth - width - 8))}px`;
    menu.style.top = `${below ? rect.bottom + 6 : Math.max(8, rect.top - height - 6)}px`;
    (menu.querySelector('[aria-checked="true"]') ?? menuItems()[0])?.focus();
  };

  menu.addEventListener("beforetoggle", (event) => {
    if (event.newState === "closed" && menuTrigger) {
      const trigger = menuTrigger;
      menuTrigger = null;
      dismissed = { trigger, at: performance.now() };
      trigger.ariaExpanded = "false";
      if (
        !document.activeElement ||
        document.activeElement === document.body ||
        menu.contains(document.activeElement)
      ) {
        trigger.focus();
      }
    }
  });

  menu.addEventListener("keydown", (event) => {
    const items = menuItems();
    const index = items.indexOf(document.activeElement);
    const moves = {
      ArrowDown: (index + 1) % items.length,
      ArrowUp: (index - 1 + items.length) % items.length,
      Home: 0,
      End: items.length - 1,
    };
    if (event.key in moves) {
      event.preventDefault();
      items[moves[event.key]].focus();
    } else if (event.key === "Tab") {
      menu.hidePopover();
    }
  });

  const row = (filter) => {
    const tr = document.createElement("tr");
    const main = document.createElement("td");
    main.className = "main";
    const name = document.createElement("div");
    name.className = "name";
    const nameText = Object.assign(document.createElement("span"), {
      className: "name-text",
      textContent: filter.name,
    });
    name.append(nameText);
    if (filter.dimension !== "query") {
      const tag = document.createElement("span");
      tag.className = "tag";
      tag.textContent = dimensionLabel(filter.dimension).replace(/ dimension$/i, "");
      name.append(tag);
    }
    const expr = document.createElement("div");
    expr.className = "expr";
    expr.translate = false;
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
    const more = Object.assign(document.createElement("button"), {
      type: "button",
      className: "icon-button",
      ariaLabel: `More actions for “${filter.name}”`,
      ariaHasPopup: "menu",
      ariaExpanded: "false",
    });
    more.append(iconNode(ICONS.more));
    more.addEventListener("click", () =>
      openMenu(more, [
        {
          label: "Copy regex",
          icon: ICONS.copy,
          run: async () => {
            await navigator.clipboard.writeText(filter.expression);
            flash(`Copied “${filter.name}”.`);
          },
        },
        { label: "Edit", icon: ICONS.edit, run: () => edit(filter) },
        null,
        {
          label: "Delete",
          icon: ICONS.trash,
          danger: true,
          run: async () => {
            if (confirm(`Delete “${filter.name}”?`)) {
              await store.remove(filter.id);
              if (form.id.value === filter.id) {
                resetForm();
              }
            }
          },
        },
      ]),
    );
    const toolsRow = document.createElement("div");
    toolsRow.className = "tools-row";
    toolsRow.append(more);
    if (applyButtons) {
      toolsRow.append(applyButtons);
    }
    tools.append(toolsRow);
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
    const usable = dimensions.filter((dimension) => ["page", "query"].includes(dimension));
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
        title: `Open the Performance report filtered by ${dimension}`,
        ariaLabel: `${label === "Apply" ? "Apply" : `Apply by ${dimension}`} “${filter.name}”`,
      });
      button.addEventListener("click", async () => {
        const url = gscUrl.build(target.context, dimension, filter);
        await store.openUrl(url, target.tabId);
        window.close();
      });
      wrap.append(button);
    }
    return wrap;
  }

  let gscTab = null;
  let knownProperties = [];

  const SEARCH_CONSOLE_HOME = "https://search.google.com/search-console";

  const propertyKey = (property) => `${property.account}|${property.resourceId}`;

  const faviconNode = (resourceId) => {
    const url = gscUrl.faviconUrl(resourceId);
    if (!url) {
      const globe = iconNode(ICONS.globe);
      globe.classList.add("apply-favicon", "is-generic");
      return globe;
    }
    const icon = Object.assign(document.createElement("img"), {
      className: "apply-favicon",
      src: url,
      alt: "",
      width: 16,
      height: 16,
    });
    icon.addEventListener("error", () => icon.replaceWith(faviconNode("")), { once: true });
    return icon;
  };

  const choose = async (property) => {
    const current = gscTab?.context;
    target =
      current && propertyKey(current) === propertyKey(property)
        ? { context: current, tabId: gscTab.tab.id }
        : {
            context: { ...property, report: null, href: null },
            tabId: gscTab ? gscTab.tab.id : null,
          };
    await store.rememberProperty(property);
    renderApplyBar();
  };

  const renderApplyBar = () => {
    const button = Object.assign(document.createElement("button"), {
      type: "button",
      className: "apply-select",
      ariaHasPopup: "menu",
      ariaExpanded: "false",
    });
    const label = document.createElement("span");
    label.className = "apply-label";
    label.append("Apply to ");
    const property = document.createElement("strong");
    property.textContent = gscUrl.propertyLabel(target.context.resourceId);
    label.append(property, target.tabId ? "" : " (new tab)");
    const chevron = document.createElement("span");
    chevron.className = "apply-chevron";
    chevron.append(iconNode(ICONS.chevronDown));
    button.append(faviconNode(target.context.resourceId), label, chevron);
    button.addEventListener("click", () =>
      openMenu(
        button,
        knownProperties
          .map((item) => ({
            label: gscUrl.propertyLabel(item.resourceId),
            note:
              gscTab && propertyKey(gscTab.context) === propertyKey(item)
                ? "This tab"
                : item.account
                  ? `Account ${item.account.replace(/\D/g, "")}`
                  : "",
            iconNode: faviconNode(item.resourceId),
            checked: propertyKey(item) === propertyKey(target.context),
            run: () => choose(item),
          }))
          .concat([
            null,
            {
              label: "Not seeing a property?",
              detail: "Visit it once in Search Console to add it.",
              icon: ICONS.external,
              run: async () => {
                await store.openUrl(SEARCH_CONSOLE_HOME);
                window.close();
              },
            },
          ]),
        { matchWidth: true },
      ),
    );
    applyBar.replaceChildren(button);
    applyBar.hidden = false;
  };

  const initApply = async () => {
    if (!applyBar) {
      return;
    }
    const tab = await store.activeTab().catch(() => null);
    const current = tab?.url ? gscUrl.parse(tab.url) : null;
    if (current) {
      gscTab = { tab, context: current };
      await store.rememberProperty(current);
      target = { context: current, tabId: tab.id };
    } else {
      const last = await store.lastProperty();
      if (last) {
        await store.rememberProperty(last);
        target = { context: { ...last, report: null, href: null }, tabId: null };
      }
    }
    knownProperties = await store.properties();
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

  const groupMenu = (trigger, group, count) =>
    openMenu(trigger, [
      { label: "Add filter here", icon: ICONS.plus, run: () => startNew(group) },
      {
        label: "Rename group",
        icon: ICONS.edit,
        run: async () => {
          const next = prompt("Rename group", group)?.trim();
          if (next && next !== group && !(await store.renameGroup(group, next))) {
            flash(`“${next}” already exists.`);
          }
        },
      },
      null,
      {
        label: "Delete group",
        icon: ICONS.trash,
        danger: true,
        run: async () => {
          const question = count
            ? `Delete “${group}” and its ${count} ${count === 1 ? "filter" : "filters"}?`
            : `Delete “${group}”?`;
          if (confirm(question)) {
            await store.deleteGroup(group);
            flash(`Deleted “${group}”.`);
          }
        },
      },
    ]);

  const groupSection = (group, filters, { collapsed, searching }) => {
    const section = document.createElement("section");
    section.className = "group";
    const open = searching || !collapsed;
    const head = document.createElement("div");
    head.className = "group-head";
    const toggle = Object.assign(document.createElement("button"), {
      type: "button",
      className: "group-toggle",
      ariaExpanded: String(open),
      disabled: searching,
    });
    toggle.append(iconNode(ICONS.chevron));
    const title = Object.assign(document.createElement("span"), {
      className: "group-name",
      textContent: group,
    });
    const count = Object.assign(document.createElement("span"), {
      className: "group-count",
      textContent: String(filters.length),
    });
    toggle.append(title, count);
    toggle.addEventListener("click", () => store.setCollapsed(group, open));
    const more = Object.assign(document.createElement("button"), {
      type: "button",
      className: "icon-button",
      ariaLabel: `Actions for group “${group}”`,
      ariaHasPopup: "menu",
      ariaExpanded: "false",
    });
    more.append(iconNode(ICONS.more));
    more.addEventListener("click", () => groupMenu(more, group, filters.length));
    head.append(toggle, more);
    section.append(head);
    if (open) {
      if (filters.length) {
        const table = document.createElement("table");
        const rank = { query: 0, page: 1 };
        const sorted = filters.toSorted(
          (a, b) =>
            (rank[a.dimension] ?? 2) - (rank[b.dimension] ?? 2) || a.name.localeCompare(b.name),
        );
        table.append(...sorted.map(row));
        section.append(table);
      } else {
        const empty = emptyMessage("No filters in this group yet.");
        empty.classList.add("group-empty");
        section.append(empty);
      }
    }
    return section;
  };

  const render = async () => {
    const [all, groupNames, collapsed] = await Promise.all([
      store.list(),
      store.groups(),
      store.collapsedGroups(),
    ]);
    groupOptions?.replaceChildren(...groupNames.map((name) => new Option(name)));
    const term = search?.value.trim().toLowerCase() ?? "";
    const filters = term
      ? all.filter(
          (filter) =>
            filter.name.toLowerCase().includes(term) ||
            filter.expression.toLowerCase().includes(term) ||
            filter.group.toLowerCase().includes(term),
        )
      : all;
    if (search) {
      document.getElementById("count").textContent = term
        ? `${filters.length} of ${all.length}`
        : String(all.length);
    }
    if (!all.length && !groupNames.length) {
      list.replaceChildren(
        emptyMessage(
          "No saved filters yet. Add one here, or open a Page or Query filter in Search Console and save it from there.",
        ),
      );
      return;
    }
    if (term && !filters.length) {
      list.replaceChildren(emptyMessage(`No filters match “${search.value.trim()}”.`));
      return;
    }
    const byGroup = Map.groupBy(filters, (filter) => filter.group);
    list.replaceChildren(
      ...groupNames
        .filter((group) => !term || byGroup.has(group))
        .map((group) =>
          groupSection(group, byGroup.get(group) ?? [], {
            collapsed: collapsed.includes(group),
            searching: Boolean(term),
          }),
        ),
    );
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
      group: form.group.value.trim() || defaultGroup,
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
