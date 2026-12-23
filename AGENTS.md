# AGENTS.md - Compendium

Instructions for AI agents working in this repository. Read this file and `docs/STRUCTURE.md` before changing anything.

## What this project is

A neutral compendium template: a static single-page UI (`index.html` + `css/` + `js/`) with an optional dependency-free Node backend (`server/`). It renders hierarchical collections, entity cards, search, and a long-form reader. All content, branding, roles, and prisms are data - never hardcode a setting, a language string, or an access rule into the UI.

## Golden rules

1. **No hidden text.** A response to a client contains only what its role × prism allows. Never ship forbidden content in the markup and hide it with CSS or JS.
2. **Data over code.** New content, card kinds, reader profiles, roles, prisms, and keys are JSON edits. If a feature needs code, keep it generic and configurable.
3. **No new dependencies** without a stated reason. The backend uses only Node built-ins; the UI uses no framework.
4. **Do not weaken tests or validation.** Fix the failing check, not the check.
5. **Secrets stay out.** API keys live in `server/access.local.json` (gitignored), are masked in UI, never logged, never put in URLs.
6. **Both copies stay in sync.** Files under `public/` mirror `css/`, `js/`, `data/` for the Vite build. After editing, copy the changed files.

## Where things live

| Area | Files |
| --- | --- |
| UI shell and router | `index.html`, `js/app.js` |
| Rendering | `js/render.js`, `js/components/ui.js`, `js/components/icons.js` |
| Data loading and validation | `js/store.js` |
| Search | `js/search.js` |
| Access keys (client) | `js/keys.js` |
| Styling | `css/tokens.css`, `css/themes.css`, `css/base.css`, `css/layout.css`, `css/components.css`, `css/reader.css` |
| Content and config | `data/site.config.json`, `data/content.json` |
| Backend | `server/server.mjs` |
| Access template | `server/access.template.json`, `server/access.local.json` (untracked) |
| Docs | `docs/STRUCTURE.md`, `README.md` |

## Workflow

1. Read `docs/STRUCTURE.md` for the contract you are changing.
2. Make the smallest change that satisfies the contract.
3. Verify: `node server/server.mjs`, open the page, check the console, and walk the routes `#/`, `#/collection/<id>`, `#/collection/<id>/<sectionId>`, `#/entities`, `#/entity/<id>`, `#/search?q=x`, `#/read/<collectionId>`, `#/styleguide`.
4. For access changes, check both directions: an allowed key sees the content, a denied key does not (grep the response for a marker from the denied document).
5. Update `docs/STRUCTURE.md` and the README when a contract changes.

## Skills

- `skills/add-content/SKILL.md` - add or replace collections, sections, entities, profiles.
- `skills/access-roles/SKILL.md` - add roles, prisms, keys, and plug an external policy resolver.

## Definition of done

- The page works by double-click (`file://`) and via the Node server.
- No console errors; routes render; both themes and 390 px width look sane.
- Access: no forbidden text in any response; unknown key is rejected; no key gets the minimal variant.
- Docs updated; no secrets in the diff.
