(function () {
  "use strict";
  const C = window.Compendium;
  const u = C.ui;
  const e = u.e;
  const i = C.icon;

  function parseRoute() {
    try {
      const hash = location.hash.slice(1) || "/";
      const separator = hash.indexOf("?");
      const path = separator < 0 ? hash : hash.slice(0, separator);
      const params = new URLSearchParams(
        separator < 0 ? "" : hash.slice(separator + 1),
      );
      const base = { params };
      if (path === "/") return { ...base, name: "home" };
      if (path === "/entities") return { ...base, name: "entities" };
      if (path === "/search") return { ...base, name: "search" };
      if (path === "/styleguide") return { ...base, name: "styleguide" };
      const read = path.match(/^\/read\/([^/]+)(?:\/([^/]+))?$/);
      if (read)
        return {
          ...base,
          name: "read",
          collectionId: decodeURIComponent(read[1]),
          sectionId: read[2] ? decodeURIComponent(read[2]) : null,
        };
      const collection = path.match(/^\/collection\/([^/]+)(?:\/([^/]+))?$/);
      if (collection)
        return {
          ...base,
          name: collection[2] ? "section" : "collection",
          collectionId: decodeURIComponent(collection[1]),
          sectionId: collection[2] ? decodeURIComponent(collection[2]) : null,
        };
      const entity = path.match(/^\/entity\/([^/]+)$/);
      if (entity)
        return { ...base, name: "entity", id: decodeURIComponent(entity[1]) };
      return { ...base, name: "404" };
    } catch (_) {
      return { name: "404", params: new URLSearchParams() };
    }
  }

  // mount(host) owns all listeners, asynchronous loading, and local UI state.
  function mount(root) {
    const controller = new AbortController();
    const signal = controller.signal;
    const timers = new Set();
    let frame = 0;
    let data;
    let state;
    let modal = null;
    let previousFocus = null;
    let menuOpen = false;
    let toastId = 0;
    let applying = false;

    root.innerHTML =
      '<div class="workspace" style="margin-left:0"><main class="main-content">' +
      u.skeleton() +
      "</main></div>";
    const on = (element, type, callback, options = {}) =>
      element.addEventListener(type, callback, { ...options, signal });
    const later = (callback, delay) => {
      const timer = setTimeout(() => {
        timers.delete(timer);
        if (!signal.aborted) callback();
      }, delay);
      timers.add(timer);
      return timer;
    };

    function toast(message) {
      const region = root.querySelector("#toast-region");
      if (!region) return;
      const id = "toast-" + ++toastId;
      region.insertAdjacentHTML(
        "beforeend",
        '<div class="toast" id="' +
          id +
          '" role="status">' +
          i("check") +
          "<span>" +
          e(message) +
          '</span><button class="icon-button" data-action="close-toast" aria-label="Dismiss notification">' +
          i("close") +
          "</button></div>",
      );
      while (region.children.length > 3) region.firstElementChild.remove();
      later(() => root.querySelector("#" + id)?.remove(), 3800);
    }

    function updateSidebar() {
      const sidebar = root.querySelector("#app-sidebar");
      if (!sidebar) return;
      sidebar.innerHTML = C.render.sidebar(data, state);
      sidebar.classList.toggle("is-open", menuOpen);
      sidebar.inert = window.innerWidth <= 780 && !menuOpen;
    }

    function toggleMenu(open) {
      menuOpen = open;
      const sidebar = root.querySelector(".sidebar");
      sidebar?.classList.toggle("is-open", open);
      if (sidebar) sidebar.inert = window.innerWidth <= 780 && !open;
      const workspace = root.querySelector(".workspace");
      if (workspace) workspace.inert = open;
      root.querySelector(".sidebar-overlay")?.classList.toggle("is-open", open);
      const button = root.querySelector('[data-action="menu"]');
      button?.setAttribute("aria-expanded", String(open));
      button?.setAttribute(
        "aria-label",
        open ? "Close navigation" : "Open navigation",
      );
      document.body.classList.toggle("modal-open", open || !!modal);
      if (open) root.querySelector(".sidebar .brand")?.focus();
    }

    function updateReadingProgress() {
      if (
        !state ||
        state.route.name !== "section" ||
        !data.config.features.progress
      )
        return;
      const article = root.querySelector("#reading-article");
      if (!article) return;
      const start = article.getBoundingClientRect().top + window.scrollY - 180;
      const distance = Math.max(
        1,
        article.offsetHeight - window.innerHeight + 260,
      );
      const measured = Math.min(
        100,
        Math.max(0, Math.round(((window.scrollY - start) / distance) * 100)),
      );
      const percent = Math.max(
        measured,
        state.progress[state.route.sectionId] || 0,
      );
      if (state.progress[state.route.sectionId] !== percent) {
        state.progress[state.route.sectionId] = percent;
        C.storage.set("progress", state.progress);
      }
      root.querySelectorAll("[data-reading-progress]").forEach((holder) => {
        const track = holder.classList.contains("progress-track")
          ? holder
          : holder.querySelector(".progress-track");
        track?.setAttribute("aria-valuenow", String(percent));
        const bar = track?.querySelector("span");
        if (bar) bar.style.width = percent + "%";
      });
      root.querySelectorAll("[data-reading-value]").forEach((node) => {
        node.textContent = percent + "%";
      });
    }

    function navigate(initial = false) {
      if (!data) return;
      closeModal(false);
      toggleMenu(false);
      state.route = parseRoute();
      const collection = C.collections.findCollection(
        data.collections,
        state.route.collectionId,
      );
      const section = collection?.sections.find(
        (item) => item.id === state.route.sectionId,
      );
      if (collection) {
        const path = C.collections.pathTo(data.collections, collection.id);
        let changed = false;
        path.forEach((node) => {
          if (!state.expanded.includes(node.id)) {
            state.expanded.push(node.id);
            changed = true;
          }
        });
        if (changed) C.storage.set("expanded", state.expanded);
      }
      if (section) {
        state.lastRead = { collectionId: collection.id, sectionId: section.id };
        C.storage.set("last-read", state.lastRead);
      }
      updateSidebar();
      root.querySelector("#app-topbar").innerHTML = C.render.topbar(
        data,
        state,
      );
      root.querySelector("#page-view").innerHTML = C.render.view(data, state);
      const view = root.querySelector("#page-view");
      view.dataset.route = location.hash || "#/";
      view.classList.remove("page-view");
      void view.offsetWidth;
      view.classList.add("page-view");
      window.scrollTo({ top: 0, behavior: "instant" });
      document.title =
        (section?.title ||
          collection?.title ||
          {
            entities: data.config.labels.entities,
            styleguide: "Styleguide",
            search: data.config.labels.search,
          }[state.route.name] ||
          data.config.brand.tagline) +
        " - " +
        data.config.brand.name;
      if (!initial)
        root.querySelector("#main-content").focus({ preventScroll: true });
      updateReadingProgress();
    }

    function openModal(html, type, extra = {}) {
      if (!modal) previousFocus = document.activeElement;
      modal = { type, query: "", selected: 0, ...extra };
      root.querySelector("#modal-layer").innerHTML = html;
      root.querySelector(".app-shell").inert = true;
      document.body.classList.add("modal-open");
    }

    function closeModal(restoreFocus = true) {
      if (!modal) return;
      modal = null;
      const layer = root.querySelector("#modal-layer");
      if (layer) layer.innerHTML = "";
      const shell = root.querySelector(".app-shell");
      if (shell) shell.inert = false;
      document.body.classList.toggle("modal-open", menuOpen);
      if (restoreFocus && previousFocus?.isConnected) {
        const destination =
          previousFocus.closest(".sidebar") && window.innerWidth <= 780
            ? root.querySelector('[data-action="menu"]')
            : previousFocus;
        destination?.focus({ preventScroll: true });
      }
      previousFocus = null;
    }

    function openSearch(query = "") {
      if (!data.config.features.search && state.route.name !== "styleguide")
        return;
      toggleMenu(false);
      openModal(
        '<div class="modal-backdrop"><section class="search-dialog" role="dialog" aria-modal="true" aria-labelledby="search-dialog-title"><h2 class="sr-only" id="search-dialog-title">Search the compendium</h2><div class="search-dialog-header">' +
          i("search") +
          '<label class="sr-only" for="modal-search">Search all content</label><input class="search-dialog-input" id="modal-search" data-modal-query placeholder="Search collections, sections, entities..." autocomplete="off" role="combobox" aria-autocomplete="list" aria-expanded="true" aria-controls="modal-search-results"><span class="search-count" id="search-live-count" role="status" aria-live="polite"></span><button class="icon-button" data-action="close-modal" aria-label="Close search"><kbd>esc</kbd></button></div><div class="search-results" id="modal-search-results" role="listbox" aria-label="Search results"></div><footer class="search-dialog-footer"><span><kbd>&uarr;</kbd><kbd>&darr;</kbd> to navigate <kbd>&crarr;</kbd> to open</span><a href="#/search" id="all-search-results">View all results' +
          i("arrow") +
          "</a></footer></section></div>",
        "search",
      );
      const input = root.querySelector("#modal-search");
      input.value = query;
      updateSearch(query);
      input.focus();
    }

    function updateSearch(query) {
      if (!modal || modal.type !== "search") return;
      modal.query = query;
      modal.selected = 0;
      const results = C.search.find(state.searchIndex, query);
      root.querySelector("#modal-search-results").innerHTML = C.render.results(
        results,
        query,
        true,
      );
      root.querySelectorAll("[data-search-result]").forEach((link, index) => {
        link.setAttribute("role", "option");
        link.setAttribute("aria-selected", String(index === 0));
      });
      root.querySelector("#all-search-results").href =
        "#/search?q=" + encodeURIComponent(query);
      root.querySelector("#search-live-count").textContent = query.trim()
        ? results.length + (results.length === 1 ? " result" : " results")
        : "";
      const input = root.querySelector("#modal-search");
      if (results.length)
        input.setAttribute("aria-activedescendant", "search-result-0");
      else input.removeAttribute("aria-activedescendant");
    }

    function savedRecords() {
      const records = [];
      C.collections.flattenCollections(data.collections).forEach((collection) =>
        collection.sections.forEach((section) => {
          if (state.bookmarks.includes("section:" + section.id))
            records.push({
              title: section.title,
              meta: collection.title,
              href: "#/collection/" + collection.id + "/" + section.id,
              icon: "file",
            });
        }),
      );
      if (data.config.features.entities)
        data.entities.forEach((entity) => {
          if (state.bookmarks.includes("entity:" + entity.id))
            records.push({
              title: entity.title,
              meta: data.config.labels.entities,
              href: "#/entity/" + entity.id,
              icon: "grid",
            });
        });
      return records;
    }

    function openSaved() {
      const records = savedRecords();
      toggleMenu(false);
      openModal(
        '<div class="modal-backdrop"><section class="search-dialog" role="dialog" aria-modal="true" aria-labelledby="saved-dialog-title"><header class="search-dialog-header">' +
          i("bookmark") +
          '<div class="saved-dialog-heading"><h2 id="saved-dialog-title">Saved for later</h2><p>Your own little collection of things worth keeping.</p></div><button class="icon-button" data-action="close-modal" aria-label="Close saved items">' +
          i("close") +
          '</button></header><div class="search-results">' +
          (records.length
            ? records
                .map(
                  (record) =>
                    '<a class="search-result" href="' +
                    e(record.href) +
                    '">' +
                    i(record.icon) +
                    '<div class="search-result-copy"><div class="search-result-title">' +
                    e(record.title) +
                    "</div><p>" +
                    e(record.meta) +
                    "</p></div>" +
                    i("arrow") +
                    "</a>",
                )
                .join("")
            : u.empty(
                "A place for your favorites",
                "Save a section or entity with the bookmark button. It will be waiting here.",
              )) +
          '</div><footer class="search-dialog-footer"><span>' +
          records.length +
          " saved item" +
          (records.length === 1 ? "" : "s") +
          "</span>" +
          (records.length
            ? '<button class="button ghost" data-action="clear-saved" style="font-size:10px;min-height:24px;padding:2px 5px">Clear saved items</button>'
            : "<span>Stored only in your browser</span>") +
          "</footer></section></div>",
        "saved",
      );
      root.querySelector('[data-action="close-modal"]').focus();
    }

    function refreshKeysDialog() {
      if (!modal || modal.type !== "keys") return;
      const entries = C.keys.list();
      if (modal.selectedId && !entries.some((entry) => entry.id === modal.selectedId))
        modal.selectedId = null;
      root.querySelector("#modal-layer").innerHTML = C.render.keysDialog(
        entries,
        modal.selectedId,
      );
    }

    function openKeys() {
      toggleMenu(false);
      const entries = C.keys.list();
      const activeId = C.keys.active();
      const selectedId = entries.some((entry) => entry.id === activeId)
        ? activeId
        : null;
      openModal(C.render.keysDialog(entries, selectedId), "keys", { selectedId });
      root.querySelector('[data-action="close-modal"]')?.focus();
    }

    function addKeyFromForm() {
      if (!modal || modal.type !== "keys") return;
      const keyInput = root.querySelector("#keys-new-key");
      const labelInput = root.querySelector("#keys-new-label");
      if (!keyInput || !keyInput.value.trim()) return;
      let entry;
      try {
        entry = C.keys.add(keyInput.value, labelInput?.value || "");
      } catch (error) {
        toast(error.message);
        return;
      }
      keyInput.value = "";
      if (labelInput) labelInput.value = "";
      modal.selectedId = entry.id;
      refreshKeysDialog();
      toast("Key saved. Press Apply to load its variant.");
    }

    async function applyKeys() {
      if (!data || !modal || modal.type !== "keys" || applying) return;
      applying = true;
      const applyButton = root.querySelector('[data-action="apply-keys"]');
      if (applyButton) {
        applyButton.disabled = true;
        applyButton.textContent = "Applying...";
      }
      try {
        C.keys.setActive(modal.selectedId || null);
        const result = await C.keys.resolve(signal, data.config);
        if (signal.aborted) return;
        data.collections = result.content.collections;
        data.entities = result.content.entities;
        state.access = {
          source: result.source,
          label: result.label,
          role: result.role,
          prism: result.prism,
        };
        state.searchIndex = C.search.build(data);
        const validRecords = new Set(
          C.collections.flattenCollections(data.collections)
            .flatMap((collection) =>
              collection.sections.map((section) => "section:" + section.id),
            )
            .concat(data.entities.map((entity) => "entity:" + entity.id)),
        );
        const allCollections = C.collections.flattenCollections(data.collections);
        state.expanded = state.expanded.filter((id) =>
          allCollections.some((collection) => collection.id === id),
        );
        state.bookmarks = state.bookmarks.filter((key) =>
          validRecords.has(key),
        );
        closeModal(false);
        navigate(false);
        if (result.toast) toast(result.toast);
        else if (result.notice) toast(result.notice);
        else
          toast(
            result.source === "variant"
              ? "Access variant applied."
              : "Minimal view active.",
          );
      } catch (error) {
        if (signal.aborted || error.name === "AbortError") return;
        toast("Could not load this access variant.");
      } finally {
        applying = false;
      }
    }

    function bookmark(type, id) {
      const key = type + ":" + id;
      const adding = !state.bookmarks.includes(key);
      state.bookmarks = adding
        ? [...state.bookmarks, key]
        : state.bookmarks.filter((item) => item !== key);
      C.storage.set("bookmarks", state.bookmarks);
      root.querySelectorAll('[data-action="bookmark"]').forEach((button) => {
        if (button.dataset.id !== id || button.dataset.type !== type) return;
        button.classList.toggle("is-saved", adding);
        button.setAttribute("aria-pressed", String(adding));
        if (button.hasAttribute("aria-label"))
          button.setAttribute(
            "aria-label",
            (adding ? "Remove saved " : "Save ") + type,
          );
        if (button.hasAttribute("data-tooltip"))
          button.dataset.tooltip = adding ? "Saved" : "Save " + type;
        const label = button.querySelector("[data-bookmark-text]");
        if (label)
          label.textContent = adding
            ? (type === "section" ? "Section" : "Entity") + " saved"
            : "Save " + type;
      });
      updateSidebar();
      toast(
        adding ? "Saved for a little later." : "Removed from your saved items.",
      );
    }

    function toggleTree(id, force) {
      const expanded = state.expanded.includes(id);
      const open = force === undefined ? !expanded : force;
      state.expanded = state.expanded.filter((item) => item !== id);
      if (open) state.expanded.push(id);
      C.storage.set("expanded", state.expanded);
      root.querySelectorAll('[data-action="tree"]').forEach((button) => {
        if (button.dataset.id !== id) return;
        button.setAttribute("aria-expanded", String(open));
        const collection = C.collections.findCollection(data.collections, id);
        button.setAttribute(
          "aria-label",
          (open ? "Collapse " : "Expand ") + (collection ? collection.title : id),
        );
        const children = root.querySelector(
          "#" + button.getAttribute("aria-controls"),
        );
        if (children) children.hidden = !open;
      });
    }

    on(root, "click", (event) => {
      if (!data || !(event.target instanceof Element)) return;
      if (event.target.classList.contains("modal-backdrop")) {
        closeModal();
        return;
      }
      const actionElement = event.target.closest("[data-action]");
      if (actionElement) {
        const action = actionElement.dataset.action;
        event.preventDefault();
        if (action === "search") openSearch();
        else if (action === "saved") openSaved();
        else if (action === "keys") openKeys();
        else if (action === "apply-keys") applyKeys();
        else if (action === "remove-key") {
          if (C.keys.remove(actionElement.dataset.id)) {
            refreshKeysDialog();
            toast("Key removed from this browser.");
          }
        } else if (action === "close-modal") closeModal();
        else if (action === "menu") toggleMenu(!menuOpen);
        else if (action === "close-menu") {
          toggleMenu(false);
          root.querySelector('[data-action="menu"]')?.focus();
        } else if (action === "theme") {
          C.config.setTheme(C.config.getTheme() === "dark" ? "light" : "dark");
          root.querySelectorAll(".theme-switch").forEach((button) => {
            const light = C.config.getTheme() === "light";
            button.setAttribute("aria-checked", String(light));
            button.querySelector(".theme-switch-thumb").innerHTML = i(
              light ? "sun" : "moon",
            );
          });
          const themeButton = root.querySelector(
            '.topbar [data-action="theme"]',
          );
          if (themeButton) {
            themeButton.innerHTML = i(
              C.config.getTheme() === "dark" ? "sun" : "moon",
            );
            themeButton.setAttribute(
              "aria-label",
              "Switch to " +
                (C.config.getTheme() === "dark" ? "light" : "dark") +
                " theme",
            );
          }
        } else if (action === "tree") toggleTree(actionElement.dataset.id);
        else if (action === "expand-all") {
          const all = C.collections.flattenCollections(data.collections);
          const allOpen = all.every((collection) =>
            state.expanded.includes(collection.id),
          );
          all.forEach((collection) => toggleTree(collection.id, !allOpen));
          if (window.innerWidth <= 780) toggleMenu(true);
        } else if (action === "home-kind") {
          state.homeKind = actionElement.dataset.kind;
          const entities = data.entities.filter(
            (entity) => !state.homeKind || entity.kind === state.homeKind,
          );
          root.querySelector("#home-entities").innerHTML =
            entities
              .slice(0, 6)
              .map((entity) =>
                u.entityCard(
                  entity,
                  data.config,
                  data.collections,
                  state.bookmarks.includes("entity:" + entity.id),
                ),
              )
              .join("") ||
            u.empty(
              data.config.labels.empty,
              "No entities of this type have been added yet.",
            );
          root
            .querySelectorAll('[data-action="home-kind"]')
            .forEach((button) => {
              button.classList.toggle(
                "active",
                button.dataset.kind === state.homeKind,
              );
              button.setAttribute(
                "aria-pressed",
                String(button.dataset.kind === state.homeKind),
              );
            });
          root.querySelector(".entities-caption").textContent =
            entities.length + " entries to explore";
        } else if (action === "bookmark")
          bookmark(actionElement.dataset.type, actionElement.dataset.id);
        else if (action === "clear-saved") {
          state.bookmarks = [];
          C.storage.set("bookmarks", []);
          updateSidebar();
          root
            .querySelectorAll('[data-action="bookmark"]')
            .forEach((button) => {
              button.classList.remove("is-saved");
              button.setAttribute("aria-pressed", "false");
              const text = button.querySelector("[data-bookmark-text]");
              if (text) text.textContent = "Save " + button.dataset.type;
              if (button.hasAttribute("aria-label"))
                button.setAttribute(
                  "aria-label",
                  "Save " + button.dataset.type,
                );
              if (button.hasAttribute("data-tooltip"))
                button.dataset.tooltip = "Save " + button.dataset.type;
            });
          openSaved();
          toast("A fresh start. Saved items cleared.");
        } else if (action === "complete") {
          state.progress[state.route.sectionId] = 100;
          C.storage.set("progress", state.progress);
          updateReadingProgress();
          updateSidebar();
          toast("One more section, thoughtfully explored.");
          actionElement.innerHTML = i("check") + "Section completed";
        } else if (action === "print") window.print();
        else if (action === "toast") toast("A small change, safely saved.");
        else if (action === "close-toast")
          actionElement.closest(".toast")?.remove();
        else if (action === "dismiss-demo")
          actionElement.closest(".toast-demo")?.remove();
        else if (action === "demo-page")
          root.querySelector("#demo-pagination").innerHTML = u.pagination(
            Number(actionElement.dataset.page),
            3,
          );
        else if (action === "scroll-to")
          root
            .querySelector("#" + actionElement.dataset.target)
            ?.scrollIntoView({ behavior: "smooth", block: "start" });
        else if (action === "skip") root.querySelector("#main-content").focus();
        return;
      }
      const link = event.target.closest('a[href^="#/"]');
      if (link) {
        closeModal(false);
        toggleMenu(false);
      }
    });

    on(root, "change", (event) => {
      if (!data || !modal || modal.type !== "keys") return;
      if (event.target.matches("[data-key-radio]"))
        modal.selectedId = event.target.value || null;
    });

    on(root, "input", (event) => {
      if (!data) return;
      if (event.target.matches("[data-modal-query]"))
        updateSearch(event.target.value);
      if (event.target.matches("[data-page-query]")) {
        const query = event.target.value;
        const url = "#/search?q=" + encodeURIComponent(query);
        history.replaceState(null, "", url);
        state.route.params.set("q", query);
        root.querySelector("#page-view").dataset.route = url;
        root.querySelector("#page-search-results").innerHTML = C.render.results(
          C.search.find(state.searchIndex, query),
          query,
        );
      }
    });

    on(root, "submit", (event) => {
      if (event.target.matches("[data-search-form]")) {
        event.preventDefault();
        event.target.querySelector("input").blur();
      } else if (event.target.matches("[data-keys-form]")) {
        event.preventDefault();
        addKeyFromForm();
      }
    });

    on(window, "hashchange", () => navigate());
    on(window, "resize", () => {
      if (window.innerWidth > 780 && menuOpen) toggleMenu(false);
      const sidebar = root.querySelector(".sidebar");
      if (sidebar) sidebar.inert = window.innerWidth <= 780 && !menuOpen;
    });
    on(
      window,
      "scroll",
      () => {
        if (frame) return;
        frame = requestAnimationFrame(() => {
          frame = 0;
          updateReadingProgress();
        });
      },
      { passive: true },
    );

    on(document, "keydown", (event) => {
      if (!data) return;
      if (modal) {
        if (event.key === "Escape") {
          event.preventDefault();
          closeModal();
          return;
        }
        const dialog = root.querySelector('[role="dialog"]');
        if (event.key === "Tab") {
          const focusable = Array.from(
            dialog.querySelectorAll(
              'a[href], button:not([disabled]), input, [tabindex="0"]',
            ),
          ).filter((node) => node.getClientRects().length);
          const first = focusable[0];
          const last = focusable[focusable.length - 1];
          if (event.shiftKey && document.activeElement === first) {
            event.preventDefault();
            last?.focus();
          }
          if (!event.shiftKey && document.activeElement === last) {
            event.preventDefault();
            first?.focus();
          }
        }
        if (
          modal.type === "search" &&
          ["ArrowDown", "ArrowUp", "Enter"].includes(event.key)
        ) {
          const results = Array.from(
            root.querySelectorAll("[data-search-result]"),
          );
          if (
            event.key === "Enter" &&
            document.activeElement?.matches("[data-modal-query]")
          ) {
            event.preventDefault();
            if (results[modal.selected]) {
              const href = results[modal.selected].getAttribute("href");
              closeModal(false);
              location.hash = href.slice(1);
            }
            return;
          }
          if (event.key !== "Enter" && results.length) {
            event.preventDefault();
            modal.selected =
              (modal.selected +
                (event.key === "ArrowDown" ? 1 : -1) +
                results.length) %
              results.length;
            results.forEach((result, index) => {
              result.classList.toggle("is-selected", index === modal.selected);
              result.setAttribute(
                "aria-selected",
                String(index === modal.selected),
              );
            });
            root
              .querySelector("#modal-search")
              .setAttribute(
                "aria-activedescendant",
                results[modal.selected].id,
              );
            results[modal.selected].scrollIntoView({ block: "nearest" });
          }
        }
        return;
      }
      const typing =
        event.target instanceof Element &&
        !!event.target.closest(
          'input, textarea, select, [contenteditable="true"]',
        );
      if (
        ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") ||
        (!typing &&
          !event.ctrlKey &&
          !event.metaKey &&
          !event.altKey &&
          event.key === "/")
      ) {
        if (data.config.features.search) {
          event.preventDefault();
          openSearch();
        }
        return;
      }
      if (event.key === "Escape" && menuOpen) {
        toggleMenu(false);
        root.querySelector('[data-action="menu"]')?.focus();
      }
      if (menuOpen && event.key === "Tab") {
        const items = Array.from(
          root.querySelector(".sidebar").querySelectorAll("a[href], button"),
        ).filter((node) => node.getClientRects().length);
        if (event.shiftKey && document.activeElement === items[0]) {
          event.preventDefault();
          items[items.length - 1]?.focus();
        }
        if (
          !event.shiftKey &&
          document.activeElement === items[items.length - 1]
        ) {
          event.preventDefault();
          items[0]?.focus();
        }
      }
      const treeButton = event.target.closest?.(".tree-toggle");
      if (treeButton && ["ArrowRight", "ArrowLeft"].includes(event.key)) {
        event.preventDefault();
        if (
          event.key === "ArrowRight" &&
          treeButton.getAttribute("aria-expanded") === "true"
        )
          treeButton
            .closest(".tree-collection")
            .querySelector(".tree-section")
            ?.focus();
        else toggleTree(treeButton.dataset.id, event.key === "ArrowRight");
      }
      const treeNav = event.target.closest?.(".tree");
      if (
        treeNav &&
        ["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)
      ) {
        event.preventDefault();
        const items = Array.from(treeNav.querySelectorAll("a,button")).filter(
          (node) => node.getClientRects().length,
        );
        const current = items.indexOf(document.activeElement);
        const next =
          event.key === "Home"
            ? 0
            : event.key === "End"
              ? items.length - 1
              : (current +
                  (event.key === "ArrowDown" ? 1 : -1) +
                  items.length) %
                items.length;
        items[next]?.focus();
      }
    });

    C.store
      .loadConfig(signal)
      .then(async (config) => {
        if (signal.aborted) return;
        const access = await C.keys.resolve(signal, config);
        if (signal.aborted) return;
        data = { config, ...access.content };
        C.config.apply(data.config);
        const arraySetting = (key, fallback) => {
          const value = C.storage.get(key, fallback);
          return Array.isArray(value) ? value : fallback;
        };
        const storedProgress = C.storage.get("progress", {});
        const allCollections = C.collections.flattenCollections(data.collections);
        const validBookmarks = new Set(
          allCollections
            .flatMap((collection) =>
              collection.sections.map((section) => "section:" + section.id),
            )
            .concat(data.entities.map((entity) => "entity:" + entity.id)),
        );
        state = {
          route: parseRoute(),
          expanded: arraySetting(
            "expanded",
            data.collections[0] ? [data.collections[0].id] : [],
          ).filter((id) =>
            allCollections.some((collection) => collection.id === id),
          ),
          bookmarks: arraySetting("bookmarks", []).filter((key) =>
            validBookmarks.has(key),
          ),
          progress:
            storedProgress &&
            typeof storedProgress === "object" &&
            !Array.isArray(storedProgress)
              ? Object.fromEntries(
                  Object.entries(storedProgress).filter(
                    ([, value]) =>
                      Number.isFinite(value) && value >= 0 && value <= 100,
                  ),
                )
              : {},
          lastRead: C.storage.get("last-read", null),
          homeKind: "",
          searchIndex: C.search.build(data),
          access: {
            source: access.source,
            label: access.label,
            role: access.role,
            prism: access.prism,
          },
        };
        root.innerHTML = C.render.shell(data, state);
        navigate(true);
        if (access.toast) later(() => toast(access.toast), 60);
        else if (access.notice) later(() => toast(access.notice), 60);
      })
      .catch((error) => {
        if (signal.aborted || error.name === "AbortError") return;
        root.innerHTML =
          '<main class="main-content"><header class="page-intro"><div class="eyebrow">Compendium</div><h1>A little help with the data.</h1></header>' +
          u.empty(
            "We could not open this compendium",
            error.message + " Check the JSON files and try again.",
            '<button class="button primary" id="retry-load">Try again' +
              i("arrow") +
              "</button>",
          ) +
          "</main>";
        root
          .querySelector("#retry-load")
          ?.addEventListener("click", () => location.reload(), { signal });
      });

    return () => {
      controller.abort();
      timers.forEach(clearTimeout);
      cancelAnimationFrame(frame);
      document.body.classList.remove("modal-open");
    };
  }

  C.app = { mount, parseRoute };
})();
