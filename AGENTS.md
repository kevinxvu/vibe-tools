# VibeTools — guide for coding agents

A self-hosted toolbox: a Go (Echo) API with a React single-page app embedded in the binary. 32 tools; most run only in the browser, the AI tools call an LLM through the API. Details are in [docs/TECHNICAL.md](docs/TECHNICAL.md).

## Layout

- `cmd/api` — server entry point. `config/config.go` — every environment variable and its default.
- `internal/api/{router,handler,service}` — routes, HTTP handlers, business logic. `internal/di` — Wire setup; `wire_gen.go` is generated.
- `pkg/llm` — LLM providers (`openai`, `genai`) behind the `Provider` interface.
- `fontend/` — the React app. The folder name is spelled this way everywhere; do not "fix" it.
  - `pages/` one file per tool, `components/` shared UI, `lib/` logic without UI, `locales/` translations, `tests/` unit tests.
- The database, auth, user, and country code is disabled (commented out in `wire.go` and `router.go`). Do not rely on it.

## Commands

| Task | Command |
| --- | --- |
| Install frontend dependencies | `make fe.install` |
| Run everything on port 8080 | `make dev` |
| Frontend only, port 3000 (`/api` goes to 8080) | `make fe.dev` |
| Check types / test the frontend | `make fe.check` / `make fe.test` |
| Test the backend | `go test ./...` (`make test` adds race detection and coverage) |
| Production frontend build | `make fe.build` |
| Regenerate dependency injection | `make wire` |

Go embeds `fontend/dist`, which is not in git: run `make fe.build.dev` once before Go commands in a fresh clone.

Before finishing a change, run the type check and the tests of the side you touched. After changing `vite.config.ts`, `App.tsx`, or dynamic imports, also check a **production** build in a browser: it is obfuscated and split into chunks, so it can break when the dev server works.

## Conventions

- Code, comments, and commit messages are in English. Commits follow Conventional Commits, e.g. `fix(markdown): …`.
- `main` is protected: work on a branch and open a pull request.
- Every UI text goes through `t()` with keys in both `locales/en.json` and `locales/vi.json`; a test compares the two.
- Pages must work from 320px wide, in light and dark themes, without horizontal page scrolling.
- Tailwind runs from its CDN and creates styles after elements appear. Code that measures elements must handle a first layout without styles.
- `.gitignore` skips `*.md` files except the ones it lists.

### Adding a tool

1. `fontend/data/internalTools.json` — entry with a unique `id`, `url`, and `order`.
2. `fontend/pages/YourTool.tsx`, then a `lazy()` import and a route in `App.tsx`.
3. Icon in `ICON_MAP` of both `components/Sidebar.tsx` and `pages/Dashboard.tsx`.
4. Translations: `tools.<id>` for the name and description, `tools.<camelCaseName>` for the page.
5. Logic in `lib/` with tests in `tests/`.
6. Tool lists and counts in `README.MD`, `README_VN.MD`, and `docs/TECHNICAL.md`.

### Helpers to reuse

- `useToolState` saves the inputs of a tool in localStorage.
- `copyText` copies text, also on plain HTTP where `navigator.clipboard` is missing. For the same reason use `crypto-js` instead of `crypto.subtle`.
- `formatJson` and `parseJsonExact` keep big integers exact; `JSON.parse` followed by `JSON.stringify` does not.
- `postStream` calls the AI endpoints that stream. On the backend, use `respond` in the handler and `completeText` in the service.
- `MarkdownRenderer` sanitizes HTML. Pass `streaming` while the text is incomplete.

## Security

- Never print or commit values from `.env*` files.
- `/runtime-config.js` is public. Do not add secrets to it; call external APIs that need a key through the backend.
- `X-App-Id` is public too, so it does not protect an endpoint.
- Never save passwords, tokens, or keys in localStorage. `redactHeaders` and `redactRequest` remove them from HTTP requests.
