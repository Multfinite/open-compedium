---
name: add-content
description: Add or replace compendium content - collections, sections, entities, card kinds, reader profiles - in JSON without touching the UI code.
---

# Add content

## When to use

A new collection, section, entity, card kind, or reader profile is needed, or an existing dataset is replaced.

## Rules

1. Content is data: edit `data/content.json` (and `data/site.config.json` for kinds/labels/profiles). Do not hardcode text in `js/` or `css/`.
2. IDs are globally unique across collections, sections, and entities: letters, digits, `_`, `-`.
3. Array order is display order. Use `ordinal` for a visible number.

## Collection and section

```json
{
  "id": "c-new",
  "ordinal": "V",
  "title": "A new collection",
  "summary": "One sentence.",
  "sections": [
    {
      "id": "s-new-1",
      "title": "A new section",
      "html": "<p>Text with <em>inline</em> markup.</p><h2>Heading</h2><p>More.</p>",
      "media": [],
      "profile": "prose",
      "kind": "body"
    }
  ],
  "media": []
}
```

- `html` is sanitized by `js/components/ui.js` (`safeHtml`): common document markup survives, scripts/handlers/style attributes do not.
- `profile` selects a reader profile for this section (see `reader` in `data/site.config.json`). `kind` is `body`, `note`, `figure`, or `reference`.
- `access` (optional) labels the section for the backend: `{ "visibility": "public|spoiler|author|system", "knowledge": "common|specialist|secret|lost|none", "known_by": ["character.id"] }`.

## Entity

```json
{ "id": "e-new", "kind": "type-a", "title": "Name", "subtitle": "Label",
  "excerpt": "Short text.", "collectionId": "c-new", "tags": ["tag"], "media": null }
```

`kind` must exist in `cardKinds`; `collectionId` must exist.

## Media

`null`, `[]`, one object, or an array: `{ "src": "./media/file.png", "alt": "Description", "caption": "Optional" }`.

## After editing

1. Keep the JSON valid (the app shows an empty state instead of crashing on invalid input).
2. Run `node scripts/sync-fallback.mjs` so the embedded `file://` fallback matches.
3. Copy changed `css/`, `js/`, `data/` files into `public/` for the Vite build.
4. Reload `index.html` and check the affected routes; for access-labelled sections check a key that may and a key that may not see it.
