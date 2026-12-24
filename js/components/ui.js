(function () {
  "use strict";
  const C = window.Compendium;
  const e = (value) =>
    String(value ?? "").replace(
      /[&<>"']/g,
      (char) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[char],
    );
  const i = (...args) => C.icon(...args);

  function safeHtml(html) {
    const doc = new DOMParser().parseFromString(html || "", "text/html");
    const allowed = new Set([
      "P",
      "H2",
      "H3",
      "H4",
      "EM",
      "STRONG",
      "UL",
      "OL",
      "LI",
      "BLOCKQUOTE",
      "CODE",
      "PRE",
      "A",
      "BR",
      "HR",
      "SPAN",
      "TABLE",
      "THEAD",
      "TBODY",
      "TR",
      "TH",
      "TD",
    ]);
    doc.body
      .querySelectorAll("script,style,iframe,object,embed,svg,math")
      .forEach((node) => node.remove());
    Array.from(doc.body.querySelectorAll("*"))
      .reverse()
      .forEach((node) => {
        if (!allowed.has(node.tagName)) {
          node.replaceWith(...node.childNodes);
          return;
        }
        Array.from(node.attributes).forEach((attr) => {
          if (
            !(
              node.tagName === "A" &&
              attr.name === "href" &&
              /^(https?:|#|mailto:)/i.test(attr.value)
            )
          )
            node.removeAttribute(attr.name);
        });
        if (
          node.tagName === "A" &&
          /^https?:/i.test(node.getAttribute("href") || "")
        )
          node.setAttribute("rel", "noopener noreferrer");
      });
    return doc.body.innerHTML;
  }

  // Components accept validated JSON records and return escaped HTML strings.
  C.ui = {
    e,
    safeHtml,
    highlight(text, query) {
      const words = [
        ...new Set(query.trim().split(/\s+/).filter(Boolean)),
      ].sort((a, b) => b.length - a.length);
      if (!words.length) return e(text);
      const regex = new RegExp(
        "(" +
          words
            .map((word) => word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
            .join("|") +
          ")",
        "gi",
      );
      return String(text)
        .split(regex)
        .map((part, index) =>
          index % 2 ? "<mark>" + e(part) + "</mark>" : e(part),
        )
        .join("");
    },
    // badge(kind: {id, label, color})
    badge(kind) {
      return (
        '<span class="type-badge" style="--kind-color:' +
        e(kind.color) +
        '"><span></span>' +
        e(kind.label) +
        "</span>"
      );
    },
    // tooltip(label, text, id) is keyboard-focusable and has a semantic description.
    tooltip(label, text, id) {
      return (
        '<span class="tooltip-wrapper"><button class="icon-button" aria-label="' +
        e(label) +
        '" aria-describedby="' +
        e(id) +
        '">' +
        i("info") +
        '</button><span class="tooltip-text" role="tooltip" id="' +
        e(id) +
        '">' +
        e(text) +
        "</span></span>"
      );
    },
    // tagChip(tag, searchable) becomes plain text when the search feature is off.
    tagChip(tag, searchable = true) {
      return searchable
        ? '<a class="chip" href="#/search?q=' +
            encodeURIComponent(tag) +
            '">' +
            e(tag) +
            "</a>"
        : '<span class="chip">' + e(tag) + "</span>";
    },
    // progress(value: 0..100, label?: string)
    progress(value, label = "Reading progress") {
      return (
        '<div class="progress-track" role="progressbar" aria-label="' +
        e(label) +
        '" aria-valuenow="' +
        Math.round(value) +
        '" aria-valuemin="0" aria-valuemax="100"><span style="width:' +
        Math.min(100, Math.max(0, value)) +
        '%"></span></div>'
      );
    },
    // collectionCard(collection, index)
    collectionCard(collection, index = 0) {
      return (
        '<a class="collection-card card-enter tint-' +
        (index % 4) +
        '" style="--stagger:' +
        index +
        '" href="#/collection/' +
        e(collection.id) +
        '"><div class="collection-card-top"><span class="collection-ordinal">' +
        e(collection.ordinal) +
        '</span><span class="card-arrow">' +
        i("upRight") +
        "</span></div><h3>" +
        (collection.ordinal ? e(collection.ordinal) + ". " : "") +
        e(collection.title) +
        "</h3><p>" +
        e(collection.summary) +
        '</p><div class="collection-card-footer">' +
        i("layers") +
        "<span>" +
        collection.sections.length +
        " sections</span>" +
        i("arrow", "footer-arrow") +
        "</div></a>"
      );
    },
    // entityCard(entity, config, collections, isSaved)
    entityCard(entity, config, collections, isSaved = false) {
      const kind = config.cardKinds.find((item) => item.id === entity.kind);
      const collection = collections.find(
        (item) => item.id === entity.collectionId,
      );
      return (
        '<article class="entity-card"><div class="entity-card-top">' +
        this.badge(kind) +
        '<button class="icon-button small' +
        (isSaved ? " is-saved" : "") +
        '" data-action="bookmark" data-type="entity" data-id="' +
        e(entity.id) +
        '" aria-label="' +
        (isSaved ? "Remove saved entity" : "Save entity") +
        '" aria-pressed="' +
        isSaved +
        '" data-tooltip="' +
        (isSaved ? "Saved" : "Save entity") +
        '">' +
        i("bookmark") +
        '</button></div><a class="entity-title" href="#/entity/' +
        e(entity.id) +
        '"><h3>' +
        e(entity.title) +
        "</h3><p>" +
        e(entity.subtitle) +
        '</p></a><div class="tags">' +
        entity.tags
          .map((tag) => this.tagChip(tag, config.features.search))
          .join("") +
        '</div><a class="entity-collection" href="#/collection/' +
        e(collection.id) +
        '">' +
        i("folder") +
        e(collection.title) +
        i("chevron") +
        "</a></article>"
      );
    },
    // empty(title, message, actionMarkup?)
    empty(title, message, action = "") {
      return (
        '<div class="empty-state">' +
        i("search", "empty-icon") +
        "<h3>" +
        e(title) +
        "</h3><p>" +
        e(message) +
        "</p>" +
        action +
        "</div>"
      );
    },
    skeleton() {
      return (
        '<div class="skeleton-layout" aria-busy="true" aria-label="Loading content"><span class="skeleton skeleton-title"></span><span class="skeleton skeleton-copy"></span><div class="skeleton-grid">' +
        Array.from(
          { length: 4 },
          () => '<div class="skeleton skeleton-card"></div>',
        ).join("") +
        "</div></div>"
      );
    },
    breadcrumbs(items) {
      return (
        '<nav class="breadcrumbs" aria-label="Breadcrumb"><a href="#/" aria-label="Home">' +
        i("home") +
        "</a>" +
        items
          .map(
            (item, index) =>
              i("chevron", "breadcrumb-separator") +
              (item.href && index !== items.length - 1
                ? '<a href="' + e(item.href) + '">' + e(item.title) + "</a>"
                : '<span aria-current="page">' + e(item.title) + "</span>"),
          )
          .join("") +
        "</nav>"
      );
    },
    // pagination(page, totalPages, hrefBuilder?)
    pagination(page, totalPages, hrefBuilder) {
      if (totalPages < 2) return "";
      const button = (number, label, content, disabled = false) =>
        hrefBuilder
          ? '<a class="page-button' +
            (number === page ? " active" : "") +
            (disabled ? " disabled" : "") +
            '" href="' +
            e(hrefBuilder(number)) +
            '" aria-label="' +
            label +
            '"' +
            (number === page ? ' aria-current="page"' : "") +
            (disabled ? ' aria-disabled="true" tabindex="-1"' : "") +
            ">" +
            content +
            "</a>"
          : '<button class="page-button' +
            (number === page ? " active" : "") +
            '" data-action="demo-page" data-page="' +
            number +
            '" aria-label="' +
            label +
            '"' +
            (disabled ? " disabled" : "") +
            (number === page ? ' aria-current="page"' : "") +
            ">" +
            content +
            "</button>";
      return (
        '<nav class="pagination" aria-label="Pagination">' +
        button(page - 1, "Previous page", i("back"), page === 1) +
        Array.from({ length: totalPages }, (_, index) =>
          button(index + 1, "Page " + (index + 1), index + 1),
        ).join("") +
        button(page + 1, "Next page", i("arrow"), page === totalPages) +
        "</nav>"
      );
    },
    // media(items: {src, alt, caption?}[] | object | null)
    media(items) {
      if (!items) return "";
      return (Array.isArray(items) ? items : [items])
        .filter((item) =>
          /^(https?:\/\/|\.?\.?\/|data:image\/(png|jpeg|webp);base64,)/i.test(
            item.src,
          ),
        )
        .map(
          (item) =>
            '<figure class="record-media"><img src="' +
            e(item.src) +
            '" alt="' +
            e(item.alt) +
            '" loading="lazy">' +
            (item.caption
              ? "<figcaption>" + e(item.caption) + "</figcaption>"
              : "") +
            "</figure>",
        )
        .join("");
    },
    themeSwitch() {
      const light = C.config.getTheme() === "light";
      return (
        '<button class="theme-switch" role="switch" aria-label="Light theme" aria-checked="' +
        light +
        '" data-action="theme"><span class="theme-switch-thumb">' +
        i(light ? "sun" : "moon") +
        "</span></button>"
      );
    },
    bookIllustration() {
      return '<svg class="hero-book" viewBox="0 0 280 190" fill="none" aria-hidden="true"><defs><linearGradient id="book-fill" x1="86" y1="50" x2="180" y2="172" gradientUnits="userSpaceOnUse"><stop stop-color="var(--book-top)"/><stop offset="1" stop-color="var(--book-bottom)"/></linearGradient><linearGradient id="book-line" x1="60" y1="40" x2="222" y2="160" gradientUnits="userSpaceOnUse"><stop stop-color="var(--brand)" stop-opacity=".7"/><stop offset="1" stop-color="var(--brand)" stop-opacity=".15"/></linearGradient></defs><ellipse cx="151" cy="165" rx="82" ry="10" fill="var(--book-shadow)"/><path d="m56 66 90 24 77-43v100l-77 38-90-25Z" fill="var(--book-shadow)"/><path d="m52 54 91 27 81-41v101l-81 40-91-27Z" fill="var(--book-bottom)" stroke="url(#book-line)"/><path d="M58 42c31-3 61 8 85 27 20-22 47-35 75-39v102c-31 5-54 18-75 40-25-21-55-30-85-28Z" fill="url(#book-fill)" stroke="url(#book-line)" stroke-width="1.2"/><path d="M143 69v103M70 59c23 1 42 8 61 21m-61-8c23 1 42 8 61 21m-61-8c23 1 42 8 61 21m-61-8c17 1 32 5 46 12m40-30c14-13 30-22 48-27m-48 40c14-13 30-22 48-27m-48 40c14-13 30-22 48-27m-48 40c11-10 21-17 35-22" stroke="var(--brand)" stroke-opacity=".23" stroke-linecap="round"/><path d="m173 47 10-5v29l-5-1-5 6Z" fill="var(--brand)" fill-opacity=".62"/><path class="book-spark" d="m233 16 2.5 7.5L243 26l-7.5 2.5L233 36l-2.5-7.5L223 26l7.5-2.5Z" fill="var(--brand)" fill-opacity=".7"/><path d="m45 104 1.7 5.3L52 111l-5.3 1.7L45 118l-1.7-5.3L38 111l5.3-1.7Z" fill="var(--brand)" fill-opacity=".35"/><circle cx="211" cy="13" r="2" fill="var(--brand)" fill-opacity=".35"/><circle cx="243" cy="65" r="2" fill="var(--brand)" fill-opacity=".35"/></svg>';
    },
  };
})();
