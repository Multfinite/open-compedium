(function () {
  "use strict";
  const C = window.Compendium;
  const isText = (value) =>
    typeof value === "string" && value.trim().length > 0;
  const isId = (value) => isText(value) && /^[a-zA-Z0-9_-]+$/.test(value);
  const isColor = (value) =>
    typeof value === "string" && /^#[a-f\d]{3}(?:[a-f\d]{3})?$/i.test(value);
  const fail = (message) => {
    throw new Error(message);
  };

  function walk(collections, cb, parent, depth) {
    (collections || []).forEach((node) => {
      cb(node, parent || null, depth || 0);
      if (Array.isArray(node.children) && node.children.length)
        walk(node.children, cb, node, (depth || 0) + 1);
    });
  }

  function flattenCollections(collections) {
    const out = [];
    walk(collections, (node) => out.push(node));
    return out;
  }

  function findCollection(collections, id) {
    let found = null;
    walk(collections, (node) => {
      if (!found && node.id === id) found = node;
    });
    return found;
  }

  function parentOf(collections, id) {
    let parent = null;
    walk(collections, (node, p) => {
      if (!parent && node.id === id) parent = p || null;
    });
    return parent;
  }

  function pathTo(collections, id) {
    const path = [];
    let current = findCollection(collections, id);
    while (current) {
      path.unshift(current);
      current = parentOf(collections, current.id);
    }
    return path;
  }

  function validateConfig(config) {
    if (
      !config ||
      !isText(config.brand?.name) ||
      !isText(config.brand?.tagline) ||
      !isText(config.brand?.monogram)
    )
      fail("The brand needs a name, tagline, and monogram.");
    if (!["dark", "light"].includes(config.theme?.default))
      fail("theme.default must be dark or light.");
    if (
      !isColor(config.theme.tokens?.accent) ||
      !isColor(config.theme.tokens?.accent2)
    )
      fail("Theme accents must be hexadecimal colors.");
    if (
      !config.features ||
      ["search", "entities", "progress", "print"].some(
        (key) => typeof config.features[key] !== "boolean",
      )
    )
      fail("The feature flags must be true or false.");
    if (
      !config.labels ||
      [
        "home",
        "collections",
        "entities",
        "search",
        "back",
        "next",
        "empty",
      ].some((key) => !isText(config.labels[key]))
    )
      fail("The configuration is missing a navigation label.");
    if (!Array.isArray(config.cardKinds)) fail("cardKinds must be an array.");
    const kinds = new Set();
    config.cardKinds.forEach((kind) => {
      if (
        !isId(kind.id) ||
        !isText(kind.label) ||
        !isColor(kind.color) ||
        kinds.has(kind.id)
      )
        fail("Each card kind needs a unique id, label, and hexadecimal color.");
      kinds.add(kind.id);
    });
    return config;
  }
  function validateContent(content, config) {
    if (!content || content.schema !== 1)
      fail("Unsupported content schema. Expected schema: 1.");
    if (!Array.isArray(content.collections) || !Array.isArray(content.entities))
      fail("Content needs collections and entities arrays.");
    const ids = new Set();
    const register = (id) => {
      if (!isId(id) || ids.has(id))
        fail(
          "All record IDs must be unique and contain only letters, numbers, underscores, or hyphens.",
        );
      ids.add(id);
    };
    const mediaValid = (media) =>
      media === undefined ||
      media === null ||
      (Array.isArray(media)
        ? media.every(mediaValid)
        : typeof media === "object" &&
          isText(media.src) &&
          typeof media.alt === "string");

    function validateCollection(collection) {
      register(collection.id);
      if (
        !isText(collection.title) ||
        !isText(collection.ordinal) ||
        typeof collection.summary !== "string" ||
        !Array.isArray(collection.sections)
      )
        fail(
          "Every collection needs ordinal, title, summary, and sections fields.",
        );
      if (!mediaValid(collection.media))
        fail("Collection media must contain src and alt fields.");
      collection.sections.forEach((section) => {
        register(section.id);
        if (
          !isText(section.title) ||
          typeof section.html !== "string" ||
          !mediaValid(section.media)
        )
          fail("Every section needs a title, HTML string, and valid media.");
      });
      if (collection.children !== undefined) {
        if (!Array.isArray(collection.children))
          fail("Collection children must be an array.");
        collection.children.forEach((child) => validateCollection(child));
      }
    }

    content.collections.forEach((collection) => validateCollection(collection));
    const collectionIds = new Set(
      flattenCollections(content.collections).map((item) => item.id),
    );
    const kinds = new Set(config.cardKinds.map((item) => item.id));
    content.entities.forEach((entity) => {
      register(entity.id);
      if (
        !isText(entity.title) ||
        !kinds.has(entity.kind) ||
        !collectionIds.has(entity.collectionId)
      )
        fail(
          "Each entity needs a title, an existing card kind, and an existing collectionId.",
        );
      if (
        typeof entity.subtitle !== "string" ||
        typeof entity.excerpt !== "string" ||
        !Array.isArray(entity.tags) ||
        entity.tags.some((tag) => !isText(tag))
      )
        fail("Entities need subtitle, excerpt, and string tags.");
      if (!mediaValid(entity.media))
        fail("Entity media must contain src and alt fields.");
    });
    return content;
  }
  async function readJson(path, fallbackId, signal) {
    if (location.protocol === "file:") {
      const fallback = document.getElementById(fallbackId);
      if (!fallback) fail("The local data fallback is missing.");
      return JSON.parse(fallback.textContent);
    }
    const response = await fetch(new URL(path, document.baseURI), {
      signal,
      cache: "no-cache",
    });
    if (!response.ok)
      fail("Could not load " + path + " (" + response.status + ").");
    return response.json();
  }
  C.collections = { walk, flattenCollections, findCollection, parentOf, pathTo };
  C.store = {
    async loadConfig(signal) {
      return validateConfig(
        await readJson("./data/site.config.json", "config-fallback", signal),
      );
    },
    async loadContent(signal, config) {
      return validateContent(
        await readJson(C.keys.CONTENT_PATH, "content-fallback", signal),
        config,
      );
    },
    async load(signal) {
      const [rawConfig, rawContent] = await Promise.all([
        readJson("./data/site.config.json", "config-fallback", signal),
        readJson(C.keys.CONTENT_PATH, "content-fallback", signal),
      ]);
      const config = validateConfig(rawConfig);
      return { config, ...validateContent(rawContent, config) };
    },
    validateConfig,
    validateContent,
  };
})();
