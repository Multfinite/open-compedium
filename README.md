# Compendium

A neutral, JSON-driven compendium template: hierarchical collections, entity cards, full-text search, and a sequential reader with per-element typographic profiles. It ships with a dependency-free Node backend that serves content filtered by **role × prism** access keys.

Everything is a template: branding, labels, access roles, prisms, keys, and content live in JSON files. Nothing in the UI is hardcoded to a setting, and no content is hidden in the markup sent to a client - each request returns only what its key allows.

## Quick start

```bash
# Static UI only (no access filtering):
node server/server.mjs            # http://127.0.0.1:18745
```

Open `http://127.0.0.1:18745/`. Without `X-API-Key` the server answers with the minimal role × prism variant.

```bash
# With a key:
curl -H "X-API-Key: dev-only-key-a" http://127.0.0.1:18745/api/content
```

The standalone `index.html` also opens directly by double click: it then uses the embedded JSON fallback (see `docs/STRUCTURE.md`).

## Repository layout

| Path | Responsibility |
| --- | --- |
| `index.html` | Standalone entry, theme bootstrap, embedded JSON fallback |
| `css/` | Design tokens, themes, base, layout, components, reader |
| `js/` | Framework-independent app: router, store, search, renderers, key manager |
| `data/` | `site.config.json` and `content.json` (the demo dataset) |
| `server/` | Dependency-free Node backend: static files, access keys, `/api/content` |
| `server/access.template.json` | Roles, prisms, resolvers, and key placeholders |
| `skills/` | Agent skills for extending content and access |
| `docs/STRUCTURE.md` | Data contracts and navigation |
| `public/` | Links exposing standalone assets to the Vite build |
| `scripts/sync-fallback.mjs` | Refreshes the embedded direct-file JSON |
| `tests/` | Browser acceptance, edge cases, accessibility |

## Access model

`server/access.template.json` declares:

- `roles` - named audiences, each with allowed prisms and default visibility/knowledge ceilings;
- `prisms` - viewpoints a client can ask for;
- `resolvers` - how a role × prism becomes filtered content:
  - `local` (default): filters the content JSON by per-section access labels;
  - `command`: runs an external policy engine (for example the Eidolon project's `resolve_access.py`) and returns its JSON.
- `keys` - API keys mapped to `{ role, prism, characters, label }`. Real keys belong in `server/access.local.json`, which is gitignored; the template holds placeholders only.

A client stores several keys, switches between them in one tab, and never receives markup for content its key does not allow.

## Documentation

- `docs/STRUCTURE.md` - configuration, content and reader contracts, routes, storage.
- `AGENTS.md` - how AI agents should work in this repository.
- `skills/` - reusable procedures for agents.

## License

MIT - see `LICENSE`.
