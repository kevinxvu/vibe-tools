<div align="center">

<img src="fontend/public/logo.png" alt="VibeTools Logo" width="120" />

# VibeTools

**An all-in-one developer toolbox. AI-powered utilities and classic dev tools, in one self-hosted app.**

[![Go](https://img.shields.io/badge/Go-1.24+-00ADD8?style=flat&logo=go)](https://go.dev)
[![License](https://img.shields.io/badge/license-MIT-blue?style=flat)](LICENSE)
[![Docker](https://img.shields.io/badge/Docker-ready-2496ED?style=flat&logo=docker)](https://www.docker.com)

[Demo](https://tool.genzdev.net) · [Getting Started](#getting-started) · [AI Tools](#ai-tools) · [Dev Tools](#dev-tools) · [Self-Hosting](#self-hosting) · [Docs](docs/TECHNICAL.md)

</div>

---

VibeTools replaces the 32 browser tabs you open every day — JSON formatter, JWT decoder, AI summarizer, HTTP client, QR generator, and more — with a single self-hosted app. No accounts, no telemetry.

**Live demo:** [https://tool.genzdev.net](https://tool.genzdev.net)

![VibeTools demo](docs/demo_pic.png)

> Vietnamese: [README_VN.MD](README_VN.MD)

## Features

- **32 tools** across AI and developer categories
- **AI tools** powered by OpenAI, Google Gemini, or Vertex AI
- **Dev tools** run in the browser — your data stays on your machine
- **Single binary** — Go backend with the React SPA embedded inside
- **Self-hostable** in minutes via Docker or from source
- **Multilingual UI** — English and Vietnamese

---

## Getting Started

### Docker

The fastest way to get started:

```sh
docker run -p 8080:8080 ghcr.io/kevinxvu/vibe-tools:latest
```

Open **http://localhost:8080**

### From Source

**Prerequisites:** Go 1.24+, Node.js 20+, [`air`](https://github.com/air-verse/air)

```sh
git clone git@github.com:kevinxvu/vibe-tools.git
cd vibe-tools

make fe.install  # Install frontend dependencies
make dev         # Build the frontend and start the server with hot reload
```

No database is needed. See [docs/TECHNICAL.md](docs/TECHNICAL.md#getting-started-development) for frontend development and tests.

---

## AI Tools

AI tools call your configured LLM provider. See [LLM (AI Features)](docs/TECHNICAL.md#llm-ai-features) to set one up. Answers appear while they are written, except for Email Generator and Smart Chat Reply, which show the finished result.

| Tool | Description |
| --- | --- |
| **Chat to Article** | Turn a chat log or Slack thread into a structured technical article. |
| **Text Summarizer** | Summarize long content in five styles: shortest, key points, concise, detailed, or professional. |
| **Email Generator** | Draft professional emails in different tones from a short brief. |
| **Smart Chat Reply** | Get reply suggestions from a conversation thread or a screenshot. |
| **AI Transcriber** | Transcribe audio or video files to `text`, `json`, or `srt`. |
| **AI Translator** | Context-aware translation with configurable source/target language and a free-text context for tone and terms. |
| **OCR Tool** | Extract text from images — screenshots, scanned documents, whiteboard photos. |
| **Markdown Format** | Clean up messy or malformed markdown (the *Auto Format* button of Markdown Viewer). |
| **Markdown Parser** | Convert HTML, plain text, URLs, or files (DOC, XLSX, PDF) to clean Markdown. Needs an external [Markdown Parser API](docs/TECHNICAL.md#frontend-runtime-config). |
| **Mermaid Generator & Live Preview** | Generate Mermaid diagrams from descriptions, then edit source beside a live preview. |

---

## Dev Tools

All dev tools run locally in the browser. Only HTTP Client sends data out, to the address you enter.

| Tool | Description |
| --- | --- |
| **HTTP Client** | Send REST requests, inspect the response body, headers, and status, import/export cURL, and reopen past requests. Requests come from the browser, so CORS applies. |
| **JSON Formatter** | Pretty-print, minify, and validate JSON, search it as a tree, copy the path of a node, and convert to or from CSV. |
| **JWT Tool** | Decode a JWT, see when it expires, and verify or create tokens signed with HS256, HS384, or HS512. |
| **Markdown Viewer** | Live editor and preview with synchronized scrolling, Mermaid diagrams, and HTML inside tables. |
| **HTML Viewer** | Edit and preview HTML with live rendering, tree view, and beautify. |
| **CSV Viewer** | View CSV/TSV data as a searchable, sortable table. |
| **XML Formatter** | Format, minify, and explore XML as an interactive tree. |
| **String Hash** | Hash text or files with MD5, RIPEMD-160, SHA-1, SHA-256, and SHA-512 (text also with Keccak), optionally as HMAC. |
| **Bcrypt Tool** | Hash a password with bcrypt, or verify a password against a hash. |
| **String Length Calculator** | Count characters, words, lines, and tokens. Useful for sizing LLM prompts. |
| **Multiline Converter** | Join, quote, deduplicate, filter, or clean multi-line text. |
| **Text Case Converter** | Convert between camelCase, PascalCase, snake_case, kebab-case, slug, and more. |
| **String Escaper** | Escape and unescape for HTML, XML, JS, JSON, CSV, and SQL. |
| **Text Replacer** | Template replacement with `{{variable}}` placeholders. |
| **HTML Encoder** | Encode and decode HTML entities. |
| **Base64 Converter** | Encode and decode Base64 — text or file content. |
| **URL Converter** | URL-encode and decode strings and query parameters. |
| **Password Generator** | Generate strong passwords with configurable length; every chosen character set is always used. |
| **UUID Generator** | Generate `v4` and `v7` UUIDs and inspect the fields of any UUID. |
| **Snowflake Generator** | Generate Snowflake IDs and decode the embedded timestamp and machine ID. |
| **Timestamp Converter** | Convert between Unix time (s, ms, µs, ns, detected automatically) and RFC3339 dates, in UTC and local time, down to the nanosecond. |
| **Log Analyzer** | View and filter structured JSON logs (SQL, API) in a clean table layout. |
| **QR Generator & Reader** | Generate customizable QR codes with logo/watermark, and decode QR codes from images via upload or paste. |

---

## Self-Hosting

### Docker

```sh
docker run -d \
  --name vibe-tools \
  -p 8080:8080 \
  -e LLM_TEXT_MODEL=openai/gpt-5.5 \
  -e LLM_AUDIO_MODEL=openai/gpt-5.5 \
  -e LLM_PROVIDER=openai \
  -e LLM_MAX_INPUT_TOKENS=12000 \
  -e LLM_LIMIT_TOKEN_USAGE=10000000 \
  -e API_BASE_URL="http://localhost:8080" \
  -e OPENAI_API_KEY="your_openai_api_key" \
  -e OPENAI_BASE_URL="your_openai_base_url" \
  ghcr.io/kevinxvu/vibe-tools:latest
```

Open **http://localhost:8080** after the container starts.

### Docker Compose

Create `docker-compose.yml`:

```yaml
services:
  vibe-tools:
    image: ghcr.io/kevinxvu/vibe-tools:latest
    container_name: vibe-tools
    ports:
      - "8080:8080"
    environment:
      LLM_TEXT_MODEL: openai/gpt-5.5
      LLM_AUDIO_MODEL: openai/gpt-5.5
      LLM_PROVIDER: openai
      LLM_MAX_INPUT_TOKENS: "12000"
      LLM_LIMIT_TOKEN_USAGE: "10000000"
      API_BASE_URL: "http://localhost:8080"
      OPENAI_API_KEY: "your_openai_api_key"
      OPENAI_BASE_URL: "your_openai_base_url"
    restart: unless-stopped
```

Start the app:

```sh
docker compose up -d
```

Replace `OPENAI_API_KEY`, `OPENAI_BASE_URL`, `LLM_TEXT_MODEL`, `LLM_AUDIO_MODEL` with your actual values before exposing the app. Keep `API_BASE_URL` empty when the embedded frontend and backend share the same origin.

For all available options, see the [Configuration Reference](docs/TECHNICAL.md#configuration-reference).

---

## Documentation

| Document | Description |
| --- | --- |
| [docs/TECHNICAL.md](docs/TECHNICAL.md) | Architecture, API reference, development guide, deployment |

---

## Contributing

Contributions are welcome. Please open an issue to discuss a change before submitting a pull request.

1. Fork the repository
2. Create a feature branch: `git checkout -b feat/your-feature`
3. Commit your changes
4. Open a pull request

See [docs/TECHNICAL.md](docs/TECHNICAL.md) for architecture details and development setup.

---

## License

[MIT](LICENSE)
