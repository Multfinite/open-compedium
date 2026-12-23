(function () {
  "use strict";
  const C = window.Compendium;
  const plain = (html) => {
    const doc = new DOMParser().parseFromString(html || "", "text/html");
    doc.querySelectorAll("script,style").forEach((node) => node.remove());
    return doc.body.textContent.replace(/\s+/g, " ").trim();
  };
  C.search = {
    plain,
    build(data) {
      const records = [];
      const all = C.collections.flattenCollections(data.collections);
      all.forEach((collection) => {
        records.push({
          group: "Collections",
          title: collection.title,
          text: collection.summary,
          href: "#/collection/" + collection.id,
          meta: collection.sections.length + " sections",
          icon: "collection",
        });
        collection.sections.forEach((section) =>
          records.push({
            group: "Sections",
            title: section.title,
            text: plain(section.html),
            href: "#/collection/" + collection.id + "/" + section.id,
            meta: collection.title,
            icon: "file",
          }),
        );
      });
      if (data.config.features.entities)
        data.entities.forEach((entity) =>
          records.push({
            group: "Entities",
            title: entity.title,
            text:
              entity.subtitle +
              " " +
              entity.excerpt +
              " " +
              entity.tags.join(" "),
            href: "#/entity/" + entity.id,
            meta:
              data.config.cardKinds.find((kind) => kind.id === entity.kind)
                ?.label || entity.kind,
            icon: "grid",
          }),
        );
      return records;
    },
    find(index, query) {
      const terms = query
        .toLocaleLowerCase()
        .trim()
        .split(/\s+/)
        .filter(Boolean);
      if (!terms.length) return [];
      return index
        .filter((record) =>
          terms.every((term) =>
            (record.title + " " + record.text + " " + record.meta)
              .toLocaleLowerCase()
              .includes(term),
          ),
        )
        .map((record) => ({
          ...record,
          score: terms.reduce(
            (score, term) =>
              score + (record.title.toLocaleLowerCase().includes(term) ? 2 : 0),
            0,
          ),
        }))
        .sort((a, b) => b.score - a.score);
    },
  };
})();
