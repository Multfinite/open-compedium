---
name: access-roles
description: Add roles, prisms, API keys and plug an external policy resolver for the compendium backend; keep every response free of forbidden text.
---

# Access roles and keys

## When to use

A new role, prism, key, or an external policy engine (for example a project's own resolver) must be wired into `server/`.

## Where things live

- `server/access.template.json` - roles, prisms, minimal variant, resolver, placeholder keys. Tracked.
- `server/access.local.json` - real keys and overrides. **Untracked** (`.gitignore`). Never print its contents.
- `server/server.mjs` - HTTP server, key lookup, resolver dispatch, cache.

## Add a role

```json
"roles": {
  "archivist": {
    "title": "Archivist",
    "prisms": ["scenario", "audience"],
    "visibility": ["public", "spoiler"],
    "knowledge": ["common", "specialist", "secret"],
    "charactersRequired": false
  }
}
```

`visibility` and `knowledge` are ceilings for the local resolver. External resolvers receive only `role`, `prism`, `characters`, and `key`.

## Add a prism

```json
"prisms": { "chronicle": { "title": "Chronicle" } }
```

Then list it in each role that may use it. The local resolver treats prisms as labels; an external resolver decides their meaning.

## Add keys

Put real keys only in `server/access.local.json`:

```json
{ "keys": [ { "key": "<secret>", "role": "archivist", "prism": "scenario", "characters": [], "label": "Archivist" } ] }
```

The template keeps `dev-only-*` placeholders. Keys are masked in the UI, never logged, never put in a URL - the client sends `X-API-Key`.

## Plug an external resolver

```json
"resolver": {
  "type": "command",
  "command": "python",
  "args": ["L:/Project/tools/policy.py", "--role", "{role}", "--prism", "{prism}", "--characters", "{characters}", "--json"],
  "timeoutMs": 120000
}
```

Placeholders: `{role}`, `{prism}`, `{characters}` (comma-separated), `{key}`. The command must print the content JSON on stdout and exit 0. Results are cached per `role|prism|characters` for 60 seconds. The external engine owns all policy; the backend only transports and caches.

## Verify both directions

1. Allowed: `curl -H "X-API-Key: <key>" http://127.0.0.1:18745/api/content` contains a marker from an allowed document.
2. Denied: the same request with a lower key does **not** contain that marker anywhere in the raw response.
3. Unknown key: `401 {"error":"unknown_key"}`.
4. No key: the minimal variant from `minimal`.
5. Never weaken a check to make a variant pass; fix the policy or the labels.
