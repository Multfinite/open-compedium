(function () {
  "use strict";
  const C = window.Compendium;
  const u = C.ui;
  const e = u.e;
  const i = C.icon;
  const sectionUrl = (collection, section) =>
    "#/collection/" + collection.id + "/" + section.id;
  const saved = (state, type, id) => state.bookmarks.includes(type + ":" + id);
  function accessBadge(section, state) {
    const access = section && section.access;
    if (!access) return "";
    const vis = access.visibility || "public";
    const know = access.knowledge || "common";
    if (vis === "public" && know === "common") return "";
    const acc = (state && state.access) || {};
    const why =
      acc.role && acc.prism && acc.role !== "full"
        ? "unlocked by key: " + acc.role + " × " + acc.prism
        : "full version";
    return (
      '<span class="access-badge"><span class="access-badge-box"><span class="access-badge-tags">' +
      e(vis + " · " + know) +
      '</span><span class="access-badge-why">' +
      e(why) +
      "</span></span></span>"
    );
  }
  const entityCards = (entities, data, state) =>
    entities
      .map((entity) =>
        u.entityCard(
          entity,
          data.config,
          data.collections,
          saved(state, "entity", entity.id),
        ),
      )
      .join("");
  const footer = () =>
    '<footer class="page-footer"><span>A little structure. Endless possibilities.</span><span><span class="footer-dot"></span>All yours to make your own.</span></footer>';

  // tree(data, state, suffix) gives each repeated tree unique disclosure IDs.
  function tree(data, state, suffix = "sidebar") {
    function renderNode(collection, depth) {
      const expanded = state.expanded.includes(collection.id);
      const active = state.route.collectionId === collection.id;
      const childId = "tree-" + suffix + "-" + collection.id;
      const children = collection.children || [];
      return (
        '<div class="tree-collection" data-depth="' + depth + '" style="--depth:' + depth + '"><div class="tree-collection-row"><button class="tree-toggle" data-action="tree" data-id="' +
        e(collection.id) +
        '" aria-label="' +
        (expanded ? "Collapse " : "Expand ") +
        e(collection.title) +
        '" aria-expanded="' +
        expanded +
        '" aria-controls="' +
        childId +
        '">' +
        i("chevron") +
        '</button><a class="tree-collection-link' +
        (active ? " active" : "") +
        '" href="#/collection/' +
        e(collection.id) +
        '"' +
        (active && !state.route.sectionId ? ' aria-current="page"' : "") +
        '><span class="tree-roman">' +
        e(collection.ordinal) +
        "</span>" +
        e(collection.title) +
        (children.length ? '<span class="tree-count">' + children.length + '</span>' : '') +
        '</a></div><ul class="tree-children" id="' +
        childId +
        '"' +
        (!expanded ? " hidden" : "") +
        ">" +
        collection.sections
          .map(
            (section) =>
              '<li><a class="tree-section' +
              (state.route.sectionId === section.id ? " active" : "") +
              '" href="' +
              sectionUrl(collection, section) +
              '"' +
              (state.route.sectionId === section.id
                ? ' aria-current="page"'
                : "") +
              ">" +
              e(section.title) +
              ((state.progress[section.id] || 0) >= 99 ? i("check") : "") +
              "</a></li>",
          )
          .join("") +
        children
          .map(
            (child) =>
              '<li class="tree-child-collection">' + renderNode(child, depth + 1) + "</li>",
          )
          .join("") +
        "</ul></div>"
      );
    }
    return (
      '<nav class="tree" aria-label="Collection contents">' +
      data.collections.map((collection) => renderNode(collection, 0)).join("") +
      "</nav>"
    );
  }

  function sidebar(data, state) {
    const config = data.config;
    const labels = config.labels;
    return (
      '<a class="brand" href="#/" aria-label="' +
      e(config.brand.name) +
      ' home"><span class="brand-mark">' +
      e(config.brand.monogram) +
      '</span><span><span class="brand-name">' +
      e(config.brand.name) +
      '</span><span class="brand-tagline" style="display:block">' +
      e(config.brand.tagline) +
      '</span></span></a><div class="sidebar-scroll"><nav class="main-nav" aria-label="Main navigation"><a class="nav-link' +
      (state.route.name === "home" ? " active" : "") +
      '" href="#/"' +
      (state.route.name === "home" ? ' aria-current="page"' : "") +
      ">" +
      i("home") +
      e(labels.home) +
      "</a>" +
      (config.features.entities
        ? '<a class="nav-link' +
          (["entities", "entity"].includes(state.route.name) ? " active" : "") +
          '" href="#/entities">' +
          i("grid") +
          "All " +
          e(labels.entities.toLowerCase()) +
          '<span class="nav-count">' +
          data.entities.length +
          "</span></a>"
        : "") +
      '<button class="nav-link" data-action="saved">' +
      i("bookmark") +
      "Saved items" +
      (state.bookmarks.length
        ? '<span class="nav-count">' + state.bookmarks.length + "</span>"
        : "") +
      '</button></nav><div class="library-heading"><span class="eyebrow">Your collections</span><button class="icon-button" data-action="expand-all" aria-label="Expand or collapse all collections" data-tooltip="Expand / collapse all">' +
      i("expand") +
      "</button></div>" +
      tree(data, state) +
      '</div><div class="sidebar-bottom"><div class="appearance"><span class="appearance-label">' +
      i("moon") +
      "Appearance</span>" +
      u.themeSwitch() +
      '</div><a href="#/styleguide" class="nav-link' +
      (state.route.name === "styleguide" ? " active" : "") +
      '">' +
      i("palette") +
      "Styleguide" +
      i("upRight") +
      '</a><div class="sidebar-note"><span>A home for your knowledge</span><span>v1.0</span></div></div>'
    );
  }

  function crumbs(data, route) {
    const collection = C.collections.findCollection(
      data.collections,
      route.collectionId,
    );
    if ((route.name === "collection" || route.name === "read") && collection) {
      const path = C.collections.pathTo(data.collections, collection.id);
      return path.map((item, index) => ({
        title: item.title,
        href: index < path.length - 1 ? "#/collection/" + item.id : undefined,
      }));
    }
    if (route.name === "section" && collection) {
      const path = C.collections.pathTo(data.collections, collection.id);
      const items = path.map((item) => ({
        title: item.title,
        href: "#/collection/" + item.id,
      }));
      items.push({
        title:
          collection.sections.find(
            (section) => section.id === route.sectionId,
          )?.title || "Section",
      });
      return items;
    }
    if (route.name === "entity")
      return [
        { title: data.config.labels.entities, href: "#/entities" },
        {
          title:
            data.entities.find((entity) => entity.id === route.id)?.title ||
            "Entity",
        },
      ];
    return [
      {
        title:
          {
            home: data.config.labels.home,
            entities: data.config.labels.entities,
            search: data.config.labels.search,
            styleguide: "Styleguide",
          }[route.name] || "Page not found",
      },
    ];
  }

  function topbar(data, state) {
    return (
      '<div class="topbar-left"><button class="icon-button mobile-menu" data-action="menu" aria-label="Open navigation" aria-expanded="false" aria-controls="app-sidebar">' +
      i("menu") +
      '</button><a href="#/" class="mobile-brand">' +
      e(data.config.brand.name) +
      "</a>" +
      u.breadcrumbs(crumbs(data, state.route)) +
      '</div><div class="topbar-actions">' +
      (data.config.features.search
        ? '<button class="header-search" data-action="search" aria-label="Open search (Control K)">' +
          i("search") +
          "<span>Search anything...</span><kbd>" +
          (navigator.platform?.includes("Mac") ? "&#8984;" : "Ctrl") +
          ' K</kbd></button><span class="topbar-divider"></span>'
        : "") +
      '<button class="icon-button topbar-bookmark" data-action="saved" aria-label="Saved items" data-tooltip="Saved items">' +
      i("bookmark") +
      '</button><button class="key-button' +
      (C.keys.activeEntry() ? " has-key" : "") +
      '" data-action="keys" aria-label="Access keys" data-tooltip="Access keys">' +
      i("layers") +
      "<span>Key</span>" +
      (C.keys.activeEntry()
        ? '<span class="key-button-mask">' +
          e(C.keys.mask(C.keys.activeEntry().key)) +
          "</span>"
        : "") +
      '</button><button class="icon-button" data-action="theme" aria-label="Switch to ' +
      (C.config.getTheme() === "dark" ? "light" : "dark") +
      ' theme" data-tooltip="Switch theme">' +
      i(C.config.getTheme() === "dark" ? "sun" : "moon") +
      "</button></div>" +
      (state.route.name === "section" && data.config.features.progress
        ? '<div class="progress-track chapter-progress" data-reading-progress role="progressbar" aria-label="Chapter reading progress" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><span></span></div>'
        : "")
    );
  }

  function tabs(data, state, full = false) {
    const kind = full ? state.route.params.get("kind") || "" : state.homeKind;
    const tab = (id, label, color) => {
      const content =
        (color
          ? '<span class="tab-dot" style="--kind-color:' +
            e(color) +
            '"></span>'
          : "") + e(label);
      return full
        ? '<a class="type-tab' +
            (kind === id ? " active" : "") +
            '" href="#/entities' +
            (id ? "?kind=" + encodeURIComponent(id) : "") +
            '"' +
            (kind === id ? ' aria-current="page"' : "") +
            ">" +
            content +
            "</a>"
        : '<button class="type-tab' +
            (kind === id ? " active" : "") +
            '" data-action="home-kind" data-kind="' +
            e(id) +
            '" aria-pressed="' +
            (kind === id) +
            '">' +
            content +
            "</button>";
    };
    return (
      '<nav class="type-tabs" aria-label="Filter entities by type">' +
      tab("", "All entities") +
      data.config.cardKinds
        .map((item) => tab(item.id, item.label, item.color))
        .join("") +
      "</nav>"
    );
  }

  function home(data, state) {
    let collection = C.collections.findCollection(
      data.collections,
      state.lastRead?.collectionId,
    );
    let section = collection?.sections.find(
      (item) => item.id === state.lastRead?.sectionId,
    );
    if (!section) {
      collection = C.collections.flattenCollections(data.collections).find((item) => item.sections.length);
      section = collection?.sections[0];
    }
    const percent = state.progress[section?.id] || 0;
    const entities = data.entities.filter(
      (entity) => !state.homeKind || entity.kind === state.homeKind,
    );
    return (
      '<section class="hero" aria-labelledby="home-heading"><div><div class="hero-kicker eyebrow">' +
      i("spark") +
      'A home for your knowledge</div><h1 id="home-heading">' +
      e(data.config.brand.name) +
      "</h1><p><strong>A little structure. Endless possibilities.</strong><br>Explore, connect, and keep the things worth knowing.</p></div>" +
      u.bookIllustration() +
      "</section>" +
      (section && data.config.features.progress
        ? '<section class="resume-card" aria-label="Continue reading"><span class="resume-icon">' +
          i("book") +
          '</span><div class="resume-copy"><div class="eyebrow">' +
          (state.lastRead
            ? "Pick up where you left off"
            : "Your next chapter starts here") +
          "</div><p>" +
          e(collection.title) +
          i("chevron") +
          "<span>" +
          e(section.title) +
          '</span></p></div><div class="resume-progress"><span>' +
          (percent
            ? Math.round(percent) + "% complete"
            : "A fresh place to begin") +
          "</span>" +
          u.progress(percent) +
          '</div><a class="button secondary" href="' +
          sectionUrl(collection, section) +
          '">Continue reading' +
          i("arrow") +
          "</a></section>"
        : "") +
      '<section class="home-section" aria-labelledby="collections-heading"><div class="section-heading"><div><div class="section-heading-title"><h2 id="collections-heading">' +
      e(data.config.labels.collections) +
      '</h2><span class="section-count">' +
      data.collections.length +
      '</span></div><p>A place for every part of the picture.</p></div><button class="section-link" data-action="expand-all" style="background:var(--transparent);border:0">Browse the library' +
      i("layers") +
      '</button></div><div class="collection-grid">' +
      (data.collections
        .map((item, index) => u.collectionCard(item, index))
        .join("") ||
        u.empty(
          data.config.labels.empty,
          "Add a collection to your content JSON to begin.",
        )) +
      "</div></section>" +
      (data.config.features.entities
        ? '<section class="home-section entity-section" aria-labelledby="entities-heading"><div class="section-heading entities-heading"><div><div class="section-heading-title"><h2 id="entities-heading">' +
          e(data.config.labels.entities) +
          '</h2><span class="section-count">' +
          data.entities.length +
          '</span></div><p>Individual entries. Meaningful connections.</p></div><a class="section-link" href="#/entities">View all entities' +
          i("arrow") +
          '</a></div><div class="entity-toolbar">' +
          tabs(data, state) +
          '<span class="entities-caption">' +
          entities.length +
          ' entries to explore</span></div><div class="entity-grid" id="home-entities">' +
          (entityCards(entities.slice(0, 6), data, state) ||
            u.empty(
              data.config.labels.empty,
              "No entities of this type have been added yet.",
            )) +
          "</div></section>"
        : "") +
      footer()
    );
  }

  function collectionView(data, state) {
    const collection = C.collections.findCollection(
      data.collections,
      state.route.collectionId,
    );
    if (!collection) return notFound(data);
    const children = collection.children || [];
    const related = data.entities.filter(
      (item) => item.collectionId === collection.id,
    );
    const completed = collection.sections.filter(
      (section) => (state.progress[section.id] || 0) >= 99,
    ).length;
    return (
      '<header class="page-intro"><div class="eyebrow">Collection ' +
      e(collection.ordinal) +
      ' <span class="muted">/ ' +
      collection.sections.length +
      " sections" +
      (children.length ? ", " + children.length + " nested" : "") +
      "</span></div><h1>" +
      (collection.ordinal ? e(collection.ordinal) + ". " : "") +
      e(collection.title) +
      "</h1><p>" +
      e(collection.summary) +
      '</p><div class="intro-actions">' +
      (collection.sections.length
        ? '<a class="button primary" href="#/read/' +
          e(collection.id) +
          '">' +
          i("book") +
          "Start reading" +
          i("arrow") +
          "</a>"
        : "") +
      (data.config.features.print
        ? '<button class="button ghost" data-action="print">' +
          i("print") +
          "Print collection</button>"
        : "") +
      "</div></header>" +
      u.media(collection.media) +
      (children.length
        ? '<section class="related-section"><div class="section-heading"><h2>Nested collections</h2><span class="entities-caption">' +
          children.length +
          '</span></div><div class="collection-grid">' +
          children
            .map((item, index) => u.collectionCard(item, index))
            .join("") +
          "</div></section>"
        : "") +
      '<div class="reading-layout"><section><div class="section-heading"><h2>In this collection</h2><span class="entities-caption">' +
      completed +
      " of " +
      collection.sections.length +
      ' completed</span></div><div class="section-list">' +
      (collection.sections
        .map(
          (section, index) =>
            '<div class="section-list-item"><a class="section-list-main" href="' +
            sectionUrl(collection, section) +
            '"><span class="section-list-number">' +
            String(index + 1).padStart(2, "0") +
            '</span><div class="section-list-copy"><h3>' +
            e(section.title) +
            "</h3><p>" +
            e(C.search.plain(section.html).slice(0, 90)) +
            "</p></div>" +
            i((state.progress[section.id] || 0) >= 99 ? "check" : "arrow") +
            '</a><a class="section-list-read" href="#/read/' +
            e(collection.id) +
            "/" +
            e(section.id) +
            '" aria-label="Read: ' +
            e(section.title) +
            '">' +
            i("book") +
            "</a></div>",
        )
        .join("") ||
        u.empty(
          data.config.labels.empty,
          "Sections will appear here as your collection grows.",
        )) +
      '</div></section><aside class="reading-aside"><div class="eyebrow">About this collection</div><p>' +
      collection.sections.length +
      " sections<br>" +
      (children.length ? children.length + " nested<br>" : "") +
      related.length +
      " connected entities</p>" +
      (data.config.features.progress
        ? '<div class="reading-aside-progress"><p><span>Collection progress</span><span>' +
          (collection.sections.length
            ? Math.round((completed / collection.sections.length) * 100)
            : 0) +
          "%</span></p>" +
          u.progress(
            collection.sections.length
              ? (completed / collection.sections.length) * 100
              : 0,
          ) +
          "</div>"
        : "") +
      "</aside></div>" +
      (data.config.features.entities && related.length
        ? '<section class="related-section"><div class="section-heading"><h2>Connected entities</h2></div><div class="entity-grid">' +
          entityCards(related, data, state) +
          "</div></section>"
        : "") +
      footer()
    );
  }

  function sectionView(data, state) {
    const collection = C.collections.findCollection(
      data.collections,
      state.route.collectionId,
    );
    const section = collection?.sections.find(
      (item) => item.id === state.route.sectionId,
    );
    if (!section) return notFound(data);
    const isSaved = saved(state, "section", section.id);
    const doc = new DOMParser().parseFromString(
      u.safeHtml(section.html),
      "text/html",
    );
    const headings = Array.from(doc.querySelectorAll("h2,h3"));
    headings.forEach((heading, index) => {
      heading.id = "part-" + (index + 1);
    });
    const flat = C.collections.flattenCollections(data.collections).flatMap((item) =>
      item.sections.map((child) => ({ collection: item, section: child })),
    );
    const current = flat.findIndex((item) => item.section.id === section.id);
    const previous = flat[current - 1];
    const next = flat[current + 1];
    return (
      '<header class="page-intro"><div class="eyebrow">' +
      e(collection.title) +
      ' <span class="muted">/ Section ' +
      (collection.sections.indexOf(section) + 1) +
      " of " +
      collection.sections.length +
      "</span></div><h1>" +
      e(section.title) +
      '</h1><p>A small part of a bigger picture. Take it at your own pace.</p><div class="intro-actions"><button class="button secondary' +
      (isSaved ? " is-saved" : "") +
      '" data-action="bookmark" data-type="section" data-id="' +
      e(section.id) +
      '" aria-pressed="' +
      isSaved +
      '">' +
      i("bookmark") +
      "<span data-bookmark-text>" +
      (isSaved ? "Section saved" : "Save section") +
      "</span></button>" +
      (data.config.features.print
        ? '<button class="button ghost" data-action="print">' +
          i("print") +
          "Print</button>"
        : "") +
      '</div></header><div class="reading-layout"><div><article class="prose" id="reading-article">' +
      accessBadge(section, state) +
      doc.body.innerHTML +
      u.media(section.media) +
      "</article>" +
      (data.config.features.progress
        ? '<div class="reader-complete"><button class="button secondary" data-action="complete">' +
          i("check") +
          "Mark section as read</button></div>"
        : "") +
      '<nav class="reading-navigation" aria-label="Section navigation">' +
      (previous
        ? '<a class="reading-nav-link" href="' +
          sectionUrl(previous.collection, previous.section) +
          '">' +
          i("back") +
          "<span><small>" +
          e(data.config.labels.back) +
          " / " +
          e(previous.collection.title) +
          "</small>" +
          e(previous.section.title) +
          "</span></a>"
        : '<a class="reading-nav-link" href="#/collection/' +
          e(collection.id) +
          '">' +
          i("back") +
          "<span><small>" +
          e(data.config.labels.back) +
          "</small>" +
          e(collection.title) +
          "</span></a>") +
      (next
        ? '<a class="reading-nav-link next" href="' +
          sectionUrl(next.collection, next.section) +
          '"><span><small>' +
          e(data.config.labels.next) +
          " / " +
          e(next.collection.title) +
          "</small>" +
          e(next.section.title) +
          "</span>" +
          i("arrow") +
          "</a>"
        : '<a class="reading-nav-link next" href="#/"><span><small>All caught up</small>' +
          e(data.config.labels.home) +
          "</span>" +
          i("arrow") +
          "</a>") +
      '</nav></div><aside class="reading-aside"><div class="eyebrow">On this page</div><nav class="on-this-page" aria-label="On this page">' +
      headings
        .map(
          (heading) =>
            '<a href="' +
            e(location.hash.split("?")[0]) +
            '" data-action="scroll-to" data-target="' +
            e(heading.id) +
            '">' +
            e(heading.textContent) +
            "</a>",
        )
        .join("") +
      "</nav>" +
      (data.config.features.progress
        ? '<div class="reading-aside-progress"><p><span>Reading progress</span><span data-reading-value>0%</span></p><div data-reading-progress>' +
          u.progress(0) +
          "</div></div>"
        : "") +
      "</aside></div>" +
      footer()
    );
  }

  function entitiesView(data, state) {
    if (!data.config.features.entities) return notFound(data);
    const kind = state.route.params.get("kind") || "";
    const entities = data.entities.filter(
      (entity) => !kind || entity.kind === kind,
    );
    const pages = Math.max(1, Math.ceil(entities.length / 6));
    const page = Math.min(
      pages,
      Math.max(1, Number(state.route.params.get("page")) || 1),
    );
    return (
      '<header class="page-intro"><div class="eyebrow">The reference index</div><h1>' +
      e(data.config.labels.entities) +
      '</h1><p>Every entry has a place. Find a detail, follow a connection, or simply explore.</p></header><div class="entity-toolbar">' +
      tabs(data, state, true) +
      '<span class="entities-caption">' +
      entities.length +
      ' entities</span></div><div class="entity-grid">' +
      (entityCards(entities.slice((page - 1) * 6, page * 6), data, state) ||
        u.empty(
          data.config.labels.empty,
          "There are no entries for this type.",
          '<a class="button secondary" href="#/entities">Show all entities</a>',
        )) +
      "</div>" +
      u.pagination(
        page,
        pages,
        (number) =>
          "#/entities?" +
          (kind ? "kind=" + encodeURIComponent(kind) + "&" : "") +
          "page=" +
          number,
      ) +
      footer()
    );
  }

  function entityView(data, state) {
    if (!data.config.features.entities) return notFound(data);
    const entity = data.entities.find((item) => item.id === state.route.id);
    if (!entity) return notFound(data);
    const collection = C.collections.findCollection(
      data.collections,
      entity.collectionId,
    );
    const kind = data.config.cardKinds.find((item) => item.id === entity.kind);
    const isSaved = saved(state, "entity", entity.id);
    const related = data.entities.filter(
      (item) =>
        item.collectionId === entity.collectionId && item.id !== entity.id,
    );
    return (
      '<header class="page-intro"><div class="record-meta">' +
      u.badge(kind) +
      '<a href="#/collection/' +
      e(collection.id) +
      '">' +
      e(collection.title) +
      "</a></div><h1>" +
      e(entity.title) +
      "</h1><p>" +
      e(entity.subtitle) +
      '</p><div class="intro-actions"><button class="button secondary' +
      (isSaved ? " is-saved" : "") +
      '" data-action="bookmark" data-type="entity" data-id="' +
      e(entity.id) +
      '" aria-pressed="' +
      isSaved +
      '">' +
      i("bookmark") +
      "<span data-bookmark-text>" +
      (isSaved ? "Entity saved" : "Save entity") +
      "</span></button>" +
      (data.config.features.print
        ? '<button class="button ghost" data-action="print">' +
          i("print") +
          "Print</button>"
        : "") +
      '</div></header><p class="entity-detail-excerpt">' +
      e(entity.excerpt) +
      "</p>" +
      u.media(entity.media) +
      '<section class="entity-detail-body"><h2>Connections</h2><div class="record-meta"><span class="muted">Part of</span><a class="section-link" href="#/collection/' +
      e(collection.id) +
      '">' +
      i("folder") +
      e(collection.title) +
      i("arrow") +
      '</a></div><span class="component-label">Tags</span><div class="tags">' +
      entity.tags
        .map((tag) => u.tagChip(tag, data.config.features.search))
        .join("") +
      "</div></section>" +
      (related.length
        ? '<section class="related-section"><div class="section-heading"><h2>In the same collection</h2></div><div class="entity-grid">' +
          entityCards(related, data, state) +
          "</div></section>"
        : "") +
      '<div class="intro-actions"><a class="button ghost" href="#/entities">' +
      i("back") +
      "Back to all entities</a></div>" +
      footer()
    );
  }

  function resultsMarkup(results, query, modal = false) {
    if (!query.trim())
      return (
        (modal ? '<div role="option" aria-disabled="true">' : "") +
        '<div class="search-start">' +
        i("search") +
        "<p>What would you like to find?</p><small>Search collections, section text, and entities.</small></div>" +
        (modal ? "</div>" : "")
      );
    if (!results.length)
      return (
        (modal ? '<div role="option" aria-disabled="true">' : "") +
        u.empty(
          "No matches found",
          'Try a different word, or search for "placeholder" to explore the demo.',
        ) +
        (modal ? "</div>" : "")
      );
    let resultIndex = 0;
    return (
      (!modal
        ? '<p class="search-summary">' +
          results.length +
          " result" +
          (results.length === 1 ? "" : "s") +
          " for <strong>" +
          e(query) +
          "</strong></p>"
        : "") +
      ["Collections", "Sections", "Entities"]
        .map((group) => {
          const records = results.filter((item) => item.group === group);
          if (!records.length) return "";
          return (
            '<section class="search-group"' +
            (modal ? ' role="group" aria-label="' + group + '"' : "") +
            '><h3 class="search-group-title"' +
            (modal ? ' aria-hidden="true"' : "") +
            ">" +
            group +
            " <span>" +
            records.length +
            "</span></h3>" +
            records
              .map((record) => {
                const current = resultIndex++;
                const match = record.text
                  .toLocaleLowerCase()
                  .indexOf(query.toLocaleLowerCase().trim().split(/\s+/)[0]);
                const start = Math.max(0, match - 35);
                const snippet =
                  (start ? "... " : "") + record.text.slice(start, start + 115);
                return (
                  '<a class="search-result' +
                  (modal && current === 0 ? " is-selected" : "") +
                  '" href="' +
                  e(record.href) +
                  '"' +
                  (modal
                    ? ' data-search-result="' +
                      current +
                      '" id="search-result-' +
                      current +
                      '"'
                    : "") +
                  ">" +
                  i(record.icon) +
                  '<div class="search-result-copy"><div class="search-result-title">' +
                  u.highlight(record.title, query) +
                  "</div><p>" +
                  u.highlight(snippet, query) +
                  "</p></div><small>" +
                  e(record.meta) +
                  "</small></a>"
                );
              })
              .join("") +
            "</section>"
          );
        })
        .join("")
    );
  }

  function searchView(data, state) {
    if (!data.config.features.search) return notFound(data);
    const query = state.route.params.get("q") || "";
    return (
      '<header class="page-intro"><div class="eyebrow">A connection is a search away</div><h1>Search the compendium</h1><p>Find your way through every collection, section, and entity.</p></header><form class="search-page-field" data-search-form><label class="sr-only" for="page-search">Search all content</label><div class="input-wrapper">' +
      i("search") +
      '<input class="input-field" id="page-search" data-page-query type="search" value="' +
      e(query) +
      '" placeholder="Search anything..." autocomplete="off"></div></form><div class="search-full-results" id="page-search-results">' +
      resultsMarkup(C.search.find(state.searchIndex, query), query) +
      "</div>" +
      footer()
    );
  }

  function styleguide(data, state) {
    const collection = data.collections[0];
    const entity = data.entities[0];
    return (
      '<header class="page-intro"><div class="eyebrow">The building blocks</div><h1>Styleguide</h1><p>A small, considered set of components. Consistent by default, customizable by design.</p><div class="color-swatches">' +
      [
        ["Background", "--bg"],
        ["Surface", "--panel"],
        ["Accent", "--brand"],
        ["Text", "--text"],
        ["Muted", "--muted"],
      ]
        .map(
          ([label, token]) =>
            '<div class="color-swatch"><span style="--swatch:var(' +
            token +
            ')"></span>' +
            label +
            "</div>",
        )
        .join("") +
      '</div></header><section class="styleguide-section"><h2>Buttons & controls</h2><p>Clear actions, from the primary path to the quiet details.</p><div class="component-row"><button class="button primary" data-action="toast">Primary action' +
      i("arrow") +
      '</button><button class="button secondary" data-action="toast">Secondary</button><button class="button ghost" data-action="toast">Ghost button</button><button class="icon-button" data-action="toast" data-tooltip="An icon button" aria-label="Example icon button">' +
      i("bookmark") +
      '</button><button class="button secondary" disabled>Disabled</button></div><div class="component-row"><span class="muted">Theme switch</span>' +
      u.themeSwitch() +
      u.tooltip(
        "Tooltip example",
        "A helpful little tooltip",
        "styleguide-tooltip",
      ) +
      '<span class="muted" style="font-size:11px">Hover or focus for a tooltip</span></div></section><section class="styleguide-section"><h2>Fields, chips & types</h2><p>Simple inputs and lightweight ways to organize an entry.</p><div class="component-columns"><div><label class="field-label" for="demo-field">Text input</label><input class="input-field" id="demo-field" placeholder="A little room for your words"><p class="field-hint">A helpful hint lives here.</p></div><div><label class="field-label" for="demo-search">Search input</label><div class="input-wrapper">' +
      i("search") +
      '<input class="input-field" id="demo-search" placeholder="Search for something"></div></div></div><div class="component-row"><span class="chip">tag-1</span><span class="chip">tag-2</span><button class="chip" data-action="toast">Interactive chip' +
      i("close") +
      "</button>" +
      data.config.cardKinds.map((kind) => u.badge(kind)).join("") +
      '</div></section><section class="styleguide-section"><h2>Content cards</h2><p>Collections bring things together. Entities give each detail a home.</p><div class="component-columns"><div><span class="component-label">Collection card</span>' +
      (collection
        ? u.collectionCard(collection)
        : u.empty(
            "No collection",
            "Add a collection to preview this component.",
          )) +
      '</div><div><span class="component-label">Entity card</span>' +
      (entity
        ? u.entityCard(
            entity,
            data.config,
            data.collections,
            saved(state, "entity", entity.id),
          )
        : u.empty("No entity", "Add an entity to preview this component.")) +
      '</div></div></section><section class="styleguide-section"><h2>Finding your way</h2><p>Familiar navigation, with a clear sense of place.</p><div class="component-columns"><div><span class="component-label">Collection tree</span><div class="styleguide-tree">' +
      tree(data, state, "demo") +
      '</div></div><div><span class="component-label">Breadcrumbs</span>' +
      u.breadcrumbs([
        {
          title: "Collection One",
          href: "#/collection/" + (collection?.id || ""),
        },
        { title: "Section One" },
      ]) +
      '<span class="component-label" style="margin-top:30px">Pagination</span><div id="demo-pagination">' +
      u.pagination(1, 3) +
      '</div></div></div></section><section class="styleguide-section"><h2>Progress & loading</h2><p>Small signals that keep the experience feeling considered.</p><div class="component-columns"><div><span class="component-label">Reading progress / 64%</span>' +
      u.progress(64) +
      '</div><div><span class="component-label">Skeleton</span><div class="skeleton-sample" role="img" aria-label="Example loading skeleton"><span class="skeleton"></span><span class="skeleton"></span><span class="skeleton"></span></div></div></div></section><section class="styleguide-section"><h2>States & feedback</h2><p>Useful when there is nothing to show, or something to say.</p>' +
      u.empty(
        data.config.labels.empty,
        "A quiet place, ready for your next entry.",
        '<button class="button secondary" data-action="toast">An example action</button>',
      ) +
      '<div class="component-row"><button class="button secondary" data-action="toast">' +
      i("check") +
      'Show a toast</button><button class="button primary" data-action="search">' +
      i("search") +
      'Open search modal</button><span class="muted" style="font-size:11px">or press <kbd>Ctrl K</kbd></span></div><div class="toast toast-demo">' +
      i("check") +
      '<span>A small change, safely saved.</span><button class="icon-button" data-action="dismiss-demo" aria-label="Dismiss sample notification">' +
      i("close") +
      "</button></div></section>" +
      footer()
    );
  }

  function notFound(data) {
    return (
      '<header class="page-intro"><div class="eyebrow">A small detour / 404</div><h1>This page is a blank.</h1><p>The entry may have moved, or this path does not exist.</p></header>' +
      u.empty(
        "Let's find your way back",
        "There is still plenty to explore in your compendium.",
        '<a class="button primary" href="#/">' +
          i("home") +
          "Back to " +
          e(data.config.labels.home.toLowerCase()) +
          "</a>",
      )
    );
  }

  // Default typographic profiles for the sequential reader. Config may
  // override or extend them in site.config.json under `reader.profiles`.
  const READER_PROFILES = [
    {
      id: "lore",
      label: "Lore",
      serif: false,
      justify: false,
      dropCap: false,
      measure: "68ch",
      size: 16,
      leading: 1.6,
      numbering: false,
    },
    {
      id: "prose",
      label: "Fiction",
      serif: true,
      justify: true,
      dropCap: true,
      measure: "62ch",
      size: 17,
      leading: 1.78,
      numbering: false,
    },
    {
      id: "article",
      label: "Article",
      serif: true,
      justify: true,
      dropCap: false,
      measure: "74ch",
      size: 15,
      leading: 1.66,
      numbering: true,
    },
  ];

  // readerView renders a whole collection as one continuous text, with a
  // switchable typographic profile. Preferences live in state.reader.
  // profileFor picks the typographic profile of one content element:
  // section.profile, then the section kind, then the collection, then config.
  function profileFor(section, collection, config, profiles) {
    const byId = (id) => profiles.find((item) => item.id === id) || null;
    const kindProfiles = { reference: "article", note: "lore", figure: "lore" };
    return (
      (section.profile && byId(section.profile)) ||
      (section.kind && byId(kindProfiles[section.kind])) ||
      (collection.reading?.profile && byId(collection.reading.profile)) ||
      (config.defaultProfile && byId(config.defaultProfile)) ||
      profiles[0]
    );
  }

  // profileClasses turns one profile into typographic classes and CSS vars.
  function profileClasses(profile) {
    const classes = [
      "reader-block",
      "reader--" + profile.id,
      profile.serif ? "reader-serif" : "",
      profile.justify ? "reader-justify" : "",
      profile.dropCap ? "reader-dropcap" : "",
      profile.numbering ? "reader-numbered" : "",
    ].filter(Boolean);
    const style =
      "--reader-size:" +
      Number(profile.size || 16) +
      "px;--reader-measure:" +
      (profile.measure || "68ch") +
      ";--reader-leading:" +
      Number(profile.leading || 1.65) +
      ";";
    return { classes: classes.join(" "), style };
  }

  function readerView(data, state) {
    const collection = C.collections.findCollection(
      data.collections,
      state.route.collectionId,
    );
    if (!collection) return notFound(data);
    const config = data.config.reader || {};
    const profiles =
      Array.isArray(config.profiles) && config.profiles.length
        ? config.profiles
        : READER_PROFILES;
    const meta = collection.reading || {};
    // Subcollections read as their own parts of the same continuous text.
    const parts = [];
    const collectParts = (node, depth) => {
      parts.push({ node, depth });
      (node.children || []).forEach((kid) => collectParts(kid, depth + 1));
    };
    collectParts(collection, 0);
    const stream = [];
    parts.forEach(({ node, depth }) => {
      if (parts.length > 1)
        stream.push({ part: node, depth });
      node.sections.forEach((section) => stream.push({ section, partNode: node }));
    });
    const sectionHtml = stream
      .map((item) => {
        if (item.part)
          return (
            '<h1 class="reader-part-title" id="read-part-' +
            e(item.part.id) +
            '" data-depth="' +
            item.depth +
            '">' +
            (item.part.ordinal ? e(item.part.ordinal) + ". " : "") +
            e(item.part.title) +
            "</h1>"
          );
        const section = item.section;
        const kind = section.kind || "body";
        const doc = new DOMParser().parseFromString(
          u.safeHtml(section.html || ""),
          "text/html",
        );
        const title = section.title
          ? '<h2 class="reader-section-title" id="read-' +
            e(section.id) +
            '">' +
            e(section.title) +
            "</h2>"
          : "";
        const media = u.media(section.media);
        const profile = profileFor(section, collection, config, profiles);
        const typed = profileClasses(profile);
        const badge = accessBadge(section, state);
        if (kind === "reference")
          return (
            '<section class="reader-section reader-references ' +
            typed.classes +
            '" style="' +
            typed.style +
            '" id="read-' +
            e(section.id) +
            '">' +
            badge +
            title +
            doc.body.innerHTML +
            media +
            "</section>"
          );
        if (kind === "figure")
          return (
            '<figure class="reader-figure ' +
            typed.classes +
            '" style="' +
            typed.style +
            '" id="read-' +
            e(section.id) +
            '">' +
            badge +
            doc.body.innerHTML +
            (section.title ? "<figcaption>" + e(section.title) + "</figcaption>" : "") +
            media +
            "</figure>"
          );
        if (kind === "note")
          return (
            '<aside class="reader-note ' +
            typed.classes +
            '" style="' +
            typed.style +
            '" id="read-' +
            e(section.id) +
            '">' +
            badge +
            title +
            doc.body.innerHTML +
            media +
            "</aside>"
          );
        return (
          '<section class="reader-section ' +
          typed.classes +
          '" style="' +
          typed.style +
          '" id="read-' +
          e(section.id) +
          '">' +
          badge +
          title +
          doc.body.innerHTML +
          media +
          "</section>"
        );
      })
      .join("");
    const abstract = meta.abstract
      ? '<section class="reader-abstract"><h2>Abstract</h2><p>' +
        e(meta.abstract) +
        "</p>" +
        (Array.isArray(meta.keywords) && meta.keywords.length
          ? '<div class="reader-keywords">' +
            meta.keywords
              .map((word) => '<span class="chip">' + e(word) + "</span>")
              .join("") +
            "</div>"
          : "") +
        "</section>"
      : "";
    const references =
      Array.isArray(meta.references) && meta.references.length
        ? '<section class="reader-references"><h2>References</h2><ol>' +
          meta.references
            .map(
              (ref) =>
                "<li>" +
                e(typeof ref === "string" ? ref : ref.text || "") +
                "</li>",
            )
            .join("") +
          "</ol></section>"
        : "";
    const tocNode = (node, depth) => {
      const num = node.ordinal ? e(node.ordinal) + "." : "";
      const partHref = "#/read/" + e(collection.id) + "/" + e(node.id);
      const partRow =
        '<a class="reader-toc-part" href="' +
        partHref +
        '" data-action="scroll-to" data-target="read-part-' +
        e(node.id) +
        '"><span class="reader-toc-num">' +
        num +
        '</span>' +
        i("collection") +
        "<span>" +
        e(node.title) +
        "</span></a>";
      const sections = node.sections || [];
      const rows = [];
      sections.forEach((section) => {
        rows.push(
          '<li class="reader-toc-item"><a class="reader-toc-section" href="#/read/' +
            e(collection.id) +
            "/" +
            e(section.id) +
            '" data-action="scroll-to" data-target="read-' +
            e(section.id) +
            '"><span>' +
            e(section.title) +
            "</span></a></li>",
        );
      });
      (node.children || []).forEach((child) => {
        rows.push(tocNode(child, depth + 1));
      });
      return (
        '<li class="reader-toc-node" data-depth="' +
        depth +
        '">' +
        partRow +
        (rows.length ? '<ul class="reader-toc-children">' + rows.join("") + "</ul>" : "") +
        "</li>"
      );
    };
    const tocHtml = stream.length > 1
      ? '<nav class="reader-toc" aria-label="Table of contents"><div class="eyebrow">Table of contents</div>' +
        '<ul class="reader-toc-tree">' +
        tocNode(collection, 0) +
        "</ul></nav>"
      : "";
    return (
      '<div class="reader-shell">' +
      u.breadcrumbs(crumbs(data, state.route)) +
      '<header class="reader-head"><div class="eyebrow">Reading room</div><h1>' +
      (collection.ordinal ? e(collection.ordinal) + ". " : "") +
      e(collection.title) +
      "</h1><p>" +
      e(collection.summary || "") +
      "</p></header>" +
      '<div class="reader-toolbar"><a class="button ghost" href="#/collection/' +
      e(collection.id) +
      '">' +
      i("back") +
      " Collection</a>" +
      (data.config.features.print
        ? '<div class="reader-controls"><button class="button ghost" type="button" data-action="print">' +
          i("print") +
          " Print</button></div>"
        : "") +
      "</div>" +
      '<div class="reader-body">' +
      tocHtml +
            '<article class="reader-article">' +
      abstract +
      sectionHtml +
      references +
      "</article></div>" +
      footer() +
      "</div>"
    );
  }

  function keysDialog(entries, selectedId) {
    const current =
      selectedId && entries.some((entry) => entry.id === selectedId)
        ? selectedId
        : "";
    const option = (value, title, meta, masked, removeId) =>
      '<div class="key-option' +
      (current === value ? " is-active" : "") +
      '"><label class="key-option-main"><input type="radio" name="compendium-active-key" value="' +
      e(value) +
      '"' +
      (current === value ? " checked" : "") +
      " data-key-radio" +
      '><span class="key-option-copy"><span class="key-option-title">' +
      e(title) +
      "</span>" +
      (meta
        ? '<span class="key-option-meta">' +
          e(typeof meta === "string" ? meta : meta?.label || "") +
          "</span>"
        : "") +
      '</span>' +
      (masked
        ? '<code class="key-mask">' + e(masked) + "</code>"
        : '<span class="key-mask key-mask-none">default</span>') +
      "</label>" +
      (removeId
        ? '<button class="icon-button small" type="button" data-action="remove-key" data-id="' +
          e(removeId) +
          '" aria-label="Remove key ' +
          e(masked) +
          '" data-tooltip="Remove key">' +
          i("close") +
          "</button>"
        : "") +
      "</div>";
    return (
      '<div class="modal-backdrop"><section class="keys-dialog search-dialog" role="dialog" aria-modal="true" aria-labelledby="keys-dialog-title">' +
      '<header class="search-dialog-header">' +
      i("layers") +
      '<div class="saved-dialog-heading"><h2 id="keys-dialog-title">Access keys</h2><p>Choose which version of the compendium opens. Keys stay in this browser.</p></div>' +
      '<button class="icon-button" type="button" data-action="close-modal" aria-label="Close access keys">' +
      i("close") +
      "</button></header>" +
      '<div class="keys-dialog-body">' +
      '<div class="keys-list" role="radiogroup" aria-label="Saved access keys">' +
      option("", "No key (minimal)", "Public view", null, null) +
      entries
        .map((entry) =>
          option(
            entry.id,
            entry.label || "Untitled key",
            "Saved key",
            C.keys.mask(entry.key),
            entry.id,
          ),
        )
        .join("") +
      "</div>" +
      '<form class="keys-add" data-keys-form>' +
      '<label class="field-label" for="keys-new-key">Add an access key</label>' +
      '<div class="keys-add-row">' +
      '<input class="input-field" id="keys-new-key" type="password" autocomplete="off" spellcheck="false" placeholder="Paste key" required>' +
      '<input class="input-field" id="keys-new-label" type="text" autocomplete="off" placeholder="Label (optional)">' +
      '<button class="button primary" type="submit">Add</button>' +
      "</div>" +
      '<p class="field-hint">Only a SHA-256 hash is used to find a variant file. Keys are never sent to a server or written into page URLs.</p>' +
      "</form></div>" +
      '<footer class="search-dialog-footer"><span>' +
      entries.length +
      " saved key" +
      (entries.length === 1 ? "" : "s") +
      '</span><div class="keys-dialog-actions">' +
      '<button class="button ghost" type="button" data-action="close-modal">Cancel</button>' +
      '<button class="button primary" type="button" data-action="apply-keys">Apply</button>' +
      "</div></footer></section></div>"
    );
  }

  C.render = {
    tree,
    sidebar,
    topbar,
    results: resultsMarkup,
    keysDialog,
    shell(data, state) {
      return (
        '<a class="skip-link" href="#main-content" data-action="skip">Skip to content</a><div class="app-shell"><aside class="sidebar" id="app-sidebar" aria-label="Sidebar">' +
        sidebar(data, state) +
        '</aside><div class="sidebar-overlay" data-action="close-menu"></div><div class="workspace"><header class="topbar" id="app-topbar">' +
        topbar(data, state) +
        '</header><main class="main-content" id="main-content" tabindex="-1"><div class="page-view" id="page-view">' +
        this.view(data, state) +
        '</div></main></div></div><div class="modal-layer" id="modal-layer"></div><div class="toast-region" id="toast-region" aria-live="polite" aria-atomic="false"></div>'
      );
    },
    view(data, state) {
      const views = {
        home,
        collection: collectionView,
        section: sectionView,
        read: readerView,
        entities: entitiesView,
        entity: entityView,
        search: searchView,
        styleguide,
      };
      return (views[state.route.name] || notFound)(data, state);
    },
  };
})();
