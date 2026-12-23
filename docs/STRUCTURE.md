# Compendium

A neutral, JSON-driven, single-page reference. No external images, fonts, scripts, or services are required.

## Run

Open the root `index.html` directly. Its classic-script loader starts the framework-independent application and reads embedded JSON because browsers block local `fetch` requests.

For development, run `npm run dev`. `src/App.tsx` is a thin React host for exactly the same application. The UI, router, components, validation, and search are ordinary JavaScript in `js/`, with no framework dependency. `npm run build` creates `dist/`; `dist/index.html` also opens directly if its adjacent `js/` directory is kept with it.

When served over HTTP, `js/store.js` fetches `data/site.config.json` and `data/content.json` with cache revalidation. Replace either JSON file, reload, and the interface updates without code changes. If your source is named `book.json`, save it as `data/content.json` using the contract below.

After changing JSON for direct-file distribution, run `node scripts/sync-fallback.mjs`. This regenerates the two embedded `<script type="application/json">` elements from the canonical files. A browser cannot automatically read modified neighboring JSON files under `file://`; the fallback is a synchronized snapshot, not a bypass of that security restriction.

## Files

| Path                        | Responsibility                                     |
| --------------------------- | -------------------------------------------------- |
| `index.html`                | Standalone entry, theme bootstrap, embedded JSON   |
| `css/tokens.css`            | All raw colors, fonts, radii, sizes, shadows       |
| `css/themes.css`            | Semantic variables for dark and light classes      |
| `css/base.css`              | Resets, typography, accessibility, motion          |
| `css/layout.css`            | Responsive shell, page layouts, print styles       |
| `css/components.css`        | Interactive components and their states            |
| `js/app.js`                 | Hash router, events, persistence, focus management |
| `js/config.js`              | Safe localStorage access and theme configuration   |
| `js/store.js`               | JSON loading and structural validation             |
| `js/search.js`              | Plain-text search index and matching               |
| `js/render.js`              | Pure HTML renderers for all routes and the tree    |
| `js/components/icons.js`    | Inline SVG icons                                   |
| `js/components/ui.js`       | Escaped reusable components and HTML sanitizer     |
| `data/`                     | Canonical site configuration and content           |
| `public/`                   | Links exposing standalone assets to the Vite build |
| `scripts/sync-fallback.mjs` | Refreshes embedded direct-file data                |

## Configuration Contract

`site.config.json` contains:

| Field                  | Type / meaning                                                                        |
| ---------------------- | ------------------------------------------------------------------------------------- |
| `brand.name`           | Nonempty product name, used in navigation, hero, and page title                       |
| `brand.tagline`        | Nonempty short description                                                            |
| `brand.monogram`       | Nonempty compact brand mark; one character is recommended                             |
| `theme.default`        | `"dark"` or `"light"`; a stored preference takes priority                             |
| `theme.tokens.accent`  | A three- or six-digit hexadecimal CSS color                                           |
| `theme.tokens.accent2` | A second hexadecimal color; the interface blends the accents                          |
| `features.search`      | Boolean; enables the search command, shortcut, and route                              |
| `features.entities`    | Boolean; enables entity navigation, routes, and search results                        |
| `features.progress`    | Boolean; enables reading meters, completion, and the resume panel                     |
| `features.print`       | Boolean; shows the browser-print actions                                              |
| `labels`               | Nonempty `home`, `collections`, `entities`, `search`, `back`, `next`, `empty` strings |
| `cardKinds`            | Array of `{ "id", "label", "color" }` objects; IDs must be unique                     |

## Content Contract

The root object has `schema: 1`, `collections: []`, and `entities: []`. Empty arrays are valid. IDs are globally unique and use letters, numbers, underscores, or hyphens. Array order is display order.

A collection may include an optional `children` array containing nested collections of the same schema (recursive, arbitrary depth). IDs must be globally unique across the whole tree (top-level collections, nested collections, and sections). A node may have both `sections` and `children`. The home grid shows top-level collections; the tree, search, routes, and reader resolve nested collections by id.

A collection:

```json
{
  "id": "c-new",
  "ordinal": "V",
  "title": "A new collection",
  "summary": "A short description.",
  "sections": [
    {
      "id": "s-new-1",
      "title": "A new section",
      "html": "<p>A placeholder paragraph.</p><h2>A heading</h2><p>Some detail.</p>",
      "media": []
    }
  ],
  "media": []
}
```

An entity:

```json
{
  "id": "e-new",
  "kind": "type-a",
  "title": "A new entity",
  "subtitle": "A short label",
  "excerpt": "A short placeholder excerpt.",
  "collectionId": "c-new",
  "tags": ["tag-1", "tag-2"],
  "media": null
}
```

`kind` must match a configured card-kind ID. `collectionId` must match an existing collection. `tags` is an array of nonempty strings. `subtitle`, `excerpt`, and `summary` may be empty strings. A section must have a string `html` field. The renderer allows common document markup (paragraphs, headings, lists, emphasis, links, tables, code, and blockquotes) while removing executable HTML, event handlers, style attributes, and unsafe URLs. Section text is indexed without HTML tags.

Optional media can be `null`, `[]`, one object, or an array of objects: `{ "src": "./media/example.png", "alt": "Description", "caption": "Optional caption" }`. Use relative `./` or `../` paths, HTTPS URLs, or supported raster-image data URLs. Media paths resolve relative to `index.html`. Copy media assets into `public/media/` for a Vite build, or into `media/` beside the standalone HTML.

Validation failures render a helpful empty state rather than a partial or crashed interface. Loading has a skeleton state. Invalid routes and unknown record IDs render a 404 page.

## Reader Contract

`site.config.json` may contain a `reader` object:

| Field            | Type / meaning                                                                                     |
| ---------------- | -------------------------------------------------------------------------------------------------- |
| `defaultProfile` | ID of the profile used when a collection does not choose one                                       |
| `profiles`       | Array of `{ "id", "label", "serif", "justify", "dropCap", "measure", "size", "leading", "numbering" }` |

Profiles are typographic presets, not themes: `serif` switches to the heading font, `justify` sets justified paragraphs, `dropCap` enlarges the first letter of the first paragraph, `measure` is any CSS length for the line width, `numbering` adds CSS-counter numbers to section headings.

A profile is attached to content, not switched by the visitor. A section resolves its profile in this order: `section.profile`, then a kind default (`reference` → article, `note`/`figure` → lore), then `collection.reading.profile`, then `reader.defaultProfile`, then the first configured profile. There are no profile, size, or serif controls in the reader; the look is fully data-driven.

A collection may carry an optional `reading` object:

```json
"reading": {
  "profile": "article",
  "abstract": "Shown above the text in the reader.",
  "keywords": ["one", "two"],
  "references": [{ "id": "r-1", "text": "A reference line." }]
}
```

A section may carry an optional `kind`: `body` (default), `note`, `figure`, or `reference`. `note` renders as a margin note, `figure` as a captioned figure, and `reference` as a reference block. Unknown kinds fall back to `body`.

A section may also carry an optional `profile` string naming a configured reader profile (`"prose"`, `"article"`, `"lore"`, or any custom id). Unknown ids are ignored and the next rule applies; nothing fails.

The reader route is `#/read/<collectionId>`; the collection page links to it with "Read together". Every section is still reachable at its own `#/collection/<id>/<sectionId>` route.

## Access Server

`node server/server.mjs` serves the static app and `GET /api/content` on `127.0.0.1:18745` (`PORT`, `HOST` env override). The client sends `X-API-Key`; the response is `{ "label", "role", "prism", "content" }` where `content` follows the Content Contract above.

- Keys, roles, and prisms: `server/access.template.json` merged with the untracked `server/access.local.json`.
- No key: the `minimal` role × prism pair (default `reader` × `audience`).
- Unknown key: `401 {"error":"unknown_key"}`.
- Resolvers: `local` (filters the demo content by per-section `access` labels) or `command` (runs an external policy engine with `{role}`, `{prism}`, `{characters}`, `{key}` placeholders and caches its JSON for 60 s).
- A section may carry `access: { "visibility", "knowledge", "known_by" }`. The local resolver includes it only when the role's ceilings allow it; the client never receives markup for excluded sections - there is no hidden text to strip.
- The client stores several keys under `compendium:keys` and the active one under `compendium:active-key`; switching re-fetches in the same tab.

## Extend

Add a collection by appending an object to `collections`; use new globally unique IDs for its sections. The home grid, sidebar, navigation, search, progress, and entity relationships update automatically.

Add an entity by appending an object to `entities`. Select an existing collection ID and kind. Cards, filters, search, pagination, and detail pages update automatically.

Add a card type by appending `{ "id": "type-d", "label": "Type D", "color": "#e2c393" }` to `cardKinds`; assign that ID to an entity's `kind`. A new filter and badge require no component edits.

Change the accent colors in JSON. For a new full theme, define raw color tokens in `tokens.css`, add a semantic `.theme-name` mapping to `themes.css`, and extend the supported theme names in `config.js` and validation. All component CSS uses variables; there are no component-level color literals. Adjust fonts or radii only in `tokens.css`.

## Navigation And Storage

Routes: `#/`, `#/collection/<id>`, `#/collection/<id>/<sectionId>`, `#/entities?kind=<id>&page=2`, `#/entity/<id>`, `#/search?q=<query>`, `#/styleguide`; everything else is 404. Browser back and forward use native hash history. The live search page updates its current query with `replaceState` to avoid one history entry per keystroke.

Browser-only persistence uses `compendium:theme`, `compendium:expanded`, `compendium:bookmarks`, `compendium:last-read`, and `compendium:progress`. Values are JSON; no user data leaves the browser. Storage failures fall back to in-memory values. Stale bookmarks and expansions are ignored after replacing the dataset.

Search opens with Ctrl+K (Cmd+K on macOS) or `/` outside editable controls. Escape closes the dialog. Tab is trapped inside; arrow keys select a result and Enter opens it. Background content becomes inert. Collection-tree buttons support Left/Right to collapse/expand and Up/Down/Home/End to move among visible items. Motion respects `prefers-reduced-motion`. Print hides application chrome.

## Verification

Run `npm run build` and `npx tsc --noEmit` for production and type checks. With the development server running, use `node tests/smoke.mjs` for browser acceptance checks, `node tests/edge-cases.mjs` for feature flags, empty content, JSON customization, keyboard behavior, and loading, and `node tests/accessibility.mjs` for automated WCAG checks across dark, light, mobile, modal, and reading states. Install the test browser with `npx playwright install --with-deps chromium` if needed. Set `TEST_URL` to test a different server. The smoke suite also opens both source and production HTML directly through `file://`.
