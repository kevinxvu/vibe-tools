# VibeTools — Technical Documentation

> This document covers architecture, project structure, development setup, API reference, and deployment details for contributors and self-hosters.

---

## Table of Contents

- [Tech Stack](#tech-stack)
- [Architecture Overview](#architecture-overview)
- [Project Structure](#project-structure)
- [Getting Started (Development)](#getting-started-development)
- [Configuration Reference](#configuration-reference)
- [API Reference](#api-reference)
- [LLM Provider System](#llm-provider-system)
- [Dependency Injection (Wire)](#dependency-injection-wire)
- [Frontend (Embedded SPA)](#frontend-embedded-spa)
- [Docker & Deployment](#docker--deployment)
- [Development Commands](#development-commands)

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| Backend Framework | Echo v4 |
| Dependency Injection | Google Wire |
| Logging | Uber Zap (structured JSON) |
| API Docs | Swaggo (Swagger / OpenAPI) |
| AI Integration | OpenAI Go SDK (chat + audio), Google GenAI / Vertex AI |
| Frontend Framework | React 19 + TypeScript 5.8 + Vite 6 |
| Frontend Styling | Tailwind CSS, loaded from its CDN at runtime |
| Tests | Go `testing`, Vitest |
| Frontend Delivery | Embedded SPA via `//go:embed` |

---

## Architecture Overview

VibeTools follows a clean architecture pattern with three main layers:

```
cmd/  →  internal/  →  pkg/
```

- **`cmd/api`** — HTTP server entrypoint + dependency injection bootstrap
- **`internal/`** — Application-specific code (handlers, services, repositories, models)
- **`pkg/`** — Reusable infrastructure packages (database, logging, LLM, AWS, etc.)

> The app currently runs **without a database**. The auth, user, and country modules, their models and repositories, and the migration tooling are kept in the code but disabled in `internal/di/wire.go` and `internal/api/router/router.go`.

### Request Flow

```
HTTP Request
  → Echo Router (internal/api/router/)
  → Middleware (Logger, Security, X-App-Id check on /api/v1)
  → Handler (internal/api/handler/{module}/)
  → Service (internal/api/service/{module}/)
  → LLM provider (pkg/llm/)
```

---

## Project Structure

```text
.
├── cmd/
│   ├── api/                    # HTTP server entrypoint
│   └── migration/              # Migration CLI entrypoint
├── config/
│   └── config.go               # Runtime configuration struct
├── docs/                       # Technical documentation
├── fontend/
│   ├── App.tsx                 # Routes; every page is loaded on demand
│   ├── index.tsx               # React entry point
│   ├── static.go               # //go:embed all:dist
│   ├── vite.config.ts
│   ├── components/             # Shared UI components
│   ├── context/                # React context providers
│   ├── data/
│   │   └── internalTools.json  # Tool definitions (id, name, url, icon, order)
│   ├── lib/
│   │   ├── apiClient.ts        # Axios instance
│   │   ├── streamClient.ts     # Client for streamed AI answers
│   │   ├── *.ts                # Tool logic without UI (csv, json, jwt, hash, timestamp, …)
│   │   ├── localStorage.ts     # Tool state persistence helpers
│   │   ├── useToolState.ts     # Auto-save hook (500ms debounce)
│   │   └── services/           # LLM + markdown service clients
│   ├── locales/
│   │   ├── en.json             # English translations
│   │   └── vi.json             # Vietnamese translations
│   ├── pages/                  # One file per tool (32 tools)
│   └── tests/                  # Vitest unit tests
├── internal/
│   ├── api/
│   │   ├── docs/               # Swagger/OpenAPI output (generated)
│   │   ├── handler/            # HTTP handlers per module
│   │   ├── router/             # Route registration
│   │   └── service/            # Business logic per module
│   ├── di/
│   │   ├── wire.go             # Wire provider definitions (build tag: wireinject)
│   │   └── wire_gen.go         # Generated DI wiring — do NOT edit manually
│   ├── migrations/             # SQL migration files (Goose format)
│   ├── model/                  # GORM models (embed model.Base, not gorm.Model)
│   └── repository/             # Data access layer (flat structure)
└── pkg/
    ├── aws/
    │   ├── email/              # SES email sending
    │   ├── s3/                 # S3 file storage
    │   ├── sns/                # SNS notifications
    │   └── sqs/                # SQS messaging
    ├── database/               # Base repository CRUD (Create, View, List, Update, Delete)
    ├── llm/
    │   ├── factory.go          # Provider factory (selects openai or genai)
    │   ├── provider.go         # Provider interface
    │   ├── types.go            # Shared types
    │   ├── openai/             # OpenAI-compatible client
    │   └── genai/              # Google GenAI / Vertex AI client
    ├── logging/                # Uber Zap wrapper + GORM adapter
    └── server/
        ├── server.go           # Echo server setup
        ├── apperr/             # HTTP error helpers
        ├── binder/             # Request binding + custom validators
        └── middleware/         # JWT, logger, security middleware
```

---

## Getting Started (Development)

### Prerequisites

- Go `1.24+`
- Node.js `20+`
- `air` — hot reload: `go install github.com/air-verse/air@latest`
- `wire` — DI codegen, only to change providers: `go install github.com/google/wire/cmd/wire@latest`
- `swag` — Swagger codegen, only to update the API docs: `go install github.com/swaggo/swag/cmd/swag@latest`

### First Time Setup

```bash
# Clone and enter the repo
git clone git@github.com:kevinxvu/vibe-tools.git
cd vibe-tools

# Install frontend dependencies
make fe.install

# Build the frontend and start the server with hot reload
make dev
```

- App: `http://localhost:8080`
- Swagger UI: `http://localhost:8080/docs/index.html` (requires `IS_ENABLE_API_DOCS=true`)

To work on the frontend with instant updates, also run `make fe.dev` and open `http://localhost:3000`; it forwards `/api` to port 8080.

### Tests

```bash
make test       # Go tests with race detector and coverage
make fe.test    # Frontend unit tests
make fe.check   # TypeScript type check
```

Go embeds `fontend/dist`, so build the frontend once (`make fe.build.dev`) before running Go commands in a fresh clone.

### Adding a New Module

Follow the **Service → Handler → Router** pattern:

1. Create `internal/api/service/{module}/service.go` — DTOs, Service interface, DB interface, business logic
2. Create `internal/api/handler/{module}/handler.go` — HTTP handlers, route registration via `NewHTTP()`
3. Add `ProvideXXX()` function to `internal/di/wire.go` and add field to `Application` struct
4. Register routes in `internal/api/router/router.go`
5. Run `make wire`

---

## Configuration Reference

Environment variable priority: **OS env > `.env` > `.env.local`**

### Server

| Variable | Default | Description |
| --- | --- | --- |
| `STAGE` | `production` | Runtime stage (`development`, `production`). Affects logging behavior. |
| `HOST` | — | Host name shown in the Swagger docs. The server always listens on all interfaces. |
| `PORT` | `8080` | TCP port. |
| `READ_TIMEOUT` | `30` | HTTP read timeout in **minutes**. |
| `WRITE_TIMEOUT` | `30` | HTTP write timeout in **minutes**. Must be longer than `LLM_TIMEOUT`. |
| `ALLOW_ORIGINS` | `*` | Comma-separated CORS allowed origins. Use `*` in development only. |
| `DEBUG` | `true` | Verbose logging, **including request and response bodies**. Set to `false` in production. |
| `DB_LOG` | `false` | Enable GORM SQL query logging. Unused while the database is disabled. |
| `APP_ID` | `vibe-tools` | Value required in the `X-App-Id` header of `/api/v1` requests. It is public, so it is not access control. |

### Frontend Runtime Config

The embedded React SPA does not use `fontend/.env.*` files. Frontend deployment config is loaded at runtime from the Go backend route `/runtime-config.js`, which serializes selected values from `config.Configuration`.

| Variable | Default | Description |
| --- | --- | --- |
| `API_BASE_URL` | `http://localhost:8080` | API base URL used by the browser. Set it to an empty value (`API_BASE_URL=`) to use the address the page was opened at, or to the public URL of the API. |
| `APP_ID` | `vibe-tools` | Sent by the frontend as `X-App-Id` for protected API routes. |
| `MARKDOWN_API_URL` | empty | Optional external Markdown Parser API base URL. Used by the backend proxy only. |
| `MARKDOWN_API_KEY` | empty | Optional external Markdown Parser API key. Sent by the backend proxy (`/api/v1/markdown/convert/*`) and never exposed to the browser. |

`fontend/public/runtime-config.js` contains an empty fallback config for standalone Vite/dev usage. If `/runtime-config.js` cannot be loaded, the SPA still boots with empty config values; API-dependent features may fail only when used. In Vite dev, `/api` is proxied to `http://localhost:8080`, while `/runtime-config.js` is served from the local fallback file.

### API Docs

| Variable | Default | Description |
| --- | --- | --- |
| `IS_ENABLE_API_DOCS` | `false` | Enable Swagger UI at `/docs/index.html`. Disable in production. |
| `API_DOCS_PATH` | `docs` | Path prefix for Swagger files. |

### LLM (AI Features)

| Variable | Default | Description |
| --- | --- | --- |
| `LLM_PROVIDER` | `openai` | Active provider: `openai` or `genai`. |
| `LLM_TEXT_MODEL` | `gpt-5.5` | Model name for text/chat completions. |
| `LLM_AUDIO_MODEL` | `whisper-1` | Model name for audio transcription. Names that do not start with `whisper` receive the audio through a chat request. |
| `LLM_TIMEOUT` | `300` | Request timeout in seconds. |
| `LLM_MAX_RETRIES` | `0` | Automatic retries on transient errors. |
| `LLM_MAX_INPUT_TOKENS` | `0` | Max input tokens per request. `0` = unlimited. |
| `LLM_MAX_OUTPUT_TOKENS` | `0` | Max output tokens per request. `0` = unlimited. |
| `LLM_LIMIT_TOKEN_USAGE` | `0` | Cumulative token budget. `0` = unlimited. |

### OpenAI Provider

| Variable | Default | Description |
| --- | --- | --- |
| `OPENAI_API_KEY` | — | API key. Required when `LLM_PROVIDER=openai`. |
| `OPENAI_BASE_URL` | — | Base URL override for Azure OpenAI, local proxies, or Gemini OpenAI-compatible endpoint. |

### Google GenAI Provider

| Variable | Default | Description |
| --- | --- | --- |
| `GENAI_API_KEY` | — | Gemini Developer API key. Used when `GENAI_BACKEND=1`. |
| `GENAI_BACKEND` | `2` | Backend: `0` = auto, `1` = Gemini Developer API, `2` = Vertex AI. |
| `GENAI_PROJECT` | — | GCP project ID. Required for Vertex AI. |
| `GENAI_LOCATION` | — | GCP region (e.g. `us-central1`). |
| `GENAI_CREDENTIALS_FILE` | — | Path to GCP service account JSON. Omit for Application Default Credentials. |

---

## API Reference

### Endpoints

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/health` | Health check |
| `GET` | `/runtime-config.js` | Frontend config |

The endpoints below start with `/api/v1` and require the `X-App-Id` header.

**LLM / AI Tools**

| Method | Path | Description |
| --- | --- | --- |
| `POST` | `/llm/chat-to-article` | Convert chat to structured article |
| `POST` | `/llm/ai-transcriber` | Transcribe audio/video |
| `POST` | `/llm/ai-translator` | Translate text with context |
| `POST` | `/llm/email-generator` | Generate emails |
| `POST` | `/llm/markdown-format` | Clean and format markdown |
| `POST` | `/llm/mermaid-generator` | Generate Mermaid source from a description |
| `POST` | `/llm/ocr` | Extract text from images |
| `POST` | `/llm/smart-chat-reply` | Suggest chat replies |
| `POST` | `/llm/text-summarizer` | Summarize long content |

**Markdown Parser** (proxy to `MARKDOWN_API_URL`)

| Method | Path | Description |
| --- | --- | --- |
| `POST` | `/markdown/convert/html` | Convert HTML or text to Markdown |
| `POST` | `/markdown/convert/url` | Convert a web page to Markdown |
| `POST` | `/markdown/convert/file` | Convert a document to Markdown |

#### Streaming

With `Accept: text/event-stream`, the LLM endpoints send their answer as server-sent events while it is written. `email-generator` and `smart-chat-reply` always answer with JSON.

| Event | Data | Meaning |
| --- | --- | --- |
| `delta` | `{"text": "..."}` | Next piece of the answer |
| `done` | Same JSON as the normal response | Full answer; replaces the pieces |
| `error` | Same JSON as the normal error | The answer failed after it had started |

Errors before the first piece use the normal HTTP status. If the provider does not support streaming, the backend falls back to a normal request and sends only `done`. A reverse proxy in front of the app must not buffer these responses.

Full interactive API docs available at `/docs/index.html` (requires `IS_ENABLE_API_DOCS=true`).

---

## LLM Provider System

The LLM layer uses a factory pattern. All services receive a `llm.Provider` interface — never a concrete type.

```go
type Provider interface {
    ChatCompletion(ctx context.Context, req ChatRequest) (*ChatResponse, error)
    ChatCompletionStream(ctx context.Context, req ChatRequest, handler StreamHandler) (*ChatResponse, error)
    TranscribeAudio(ctx context.Context, req AudioRequest) (*AudioResponse, error)
    TranscribeAudioWithPrompt(ctx context.Context, req AudioWithPromptRequest) (*ChatResponse, error)
    TranslateAudio(ctx context.Context, req AudioRequest) (*AudioResponse, error)
    GetTotalTokensUsed() int64
    ModelNames() ModelNames
}
```

**Provider selection** is controlled by `LLM_PROVIDER`:
- `openai` — uses `pkg/llm/openai`, compatible with OpenAI API, Azure OpenAI, and Gemini OpenAI-compatible endpoint
- `genai` — uses `pkg/llm/genai`, supports Gemini Developer API and Vertex AI

Without credentials the app still starts, and LLM endpoints answer `503`.

**DI wiring** (`internal/di/wire.go`):
```
ProvideOpenAIService(cfg) → *openaiPkg.Service
ProvideGenAIService(cfg)  → *genaiPkg.Service
ProvideLLMFactory(cfg, openAI, genAI) → llm.Provider
ProvideLLMService(p) → llmSvc.Service
```

---

## Dependency Injection (Wire)

All DI is defined in `internal/di/wire.go` (build tag: `wireinject`).  
Generated code lives in `wire_gen.go` — **never edit manually**.

```bash
make wire   # Regenerate wire_gen.go after changing providers
```

**Steps to add a new provider:**
1. Create a `ProvideXXX(deps...) *YourService` function in `wire.go`
2. Add it to `wire.Build(...)` call
3. Add corresponding field to the `Application` struct
4. Run `make wire`

---

## Frontend (Embedded SPA)

The React frontend is built into `fontend/dist/` and embedded into the Go binary via:

```go
//go:embed all:dist
var DistFS embed.FS
```

> **Critical**: Use `all:dist`, not `dist`. Without `all:`, files starting with `_` or `.` are excluded — Vite outputs chunks like `_basePickBy-*.js` that would silently go missing.

The SPA fallback route is registered **last** in `internal/api/router/router.go` so API routes are not shadowed.

Runtime frontend config is served before the SPA catch-all via `/runtime-config.js`. Keep this route registered before `serveFrontend()` and keep deployment config in backend env keys (`API_BASE_URL`, `APP_ID`), not in `fontend/.env.*` files. Everything in this route is public, so never add secrets to it.

### Frontend Dev Commands

```bash
cd fontend
make install        # npm install
make dev            # Dev server → http://localhost:3000
make build          # Build production bundle
make check          # TypeScript type check
npm test            # Unit tests
```

Or from project root:

```bash
make fe.install
make fe.dev
make fe.build
make fe.check
make fe.test
```

### Adding a New Tool (Frontend)

1. Add entry to `fontend/data/internalTools.json` (`id`, `name`, `categories`, `url`, `iconName`, `isEnable`, `order`)
2. Create `fontend/pages/YourTool.tsx`
3. Add a `lazy()` import and a route in `fontend/App.tsx`
4. Add the icon to `ICON_MAP` in both `fontend/components/Sidebar.tsx` and `fontend/pages/Dashboard.tsx`
5. Add translation keys to `fontend/locales/en.json` and `fontend/locales/vi.json`
6. Put logic that needs no UI in `fontend/lib/` and test it in `fontend/tests/`
7. Update the tool lists in `README.MD` and `README_VN.MD`

---

## Docker & Deployment

```bash
make fe.build       # Required first: the image embeds fontend/dist
make docker.build   # Build Docker image
make docker.run     # Run container
make docker.stop    # Stop and remove container
make docker.logs    # Tail container logs
make docker.export  # Export image as tar
```

**Health check:** `GET /health`

---

## Development Commands

```bash
make fe.install             # Install frontend dependencies
make dev                    # Start app with hot reload (air)
make specs                  # Generate Swagger docs (swag)
make wire                   # Regenerate Wire DI code
make test                   # Run Go tests
make test.cover             # Run Go tests and open coverage report
make fe.test                # Run frontend tests

make build.linux            # Cross-compile for Linux (amd64)
make build.windows          # Cross-compile for Windows
make build.arm              # Cross-compile for ARM
make clean                  # Remove build artifacts
make remove                 # Stop server + remove Docker resources
```
