<div align="center">

<img src="fontend/public/logo.png" alt="VibeTools Logo" width="120" />

# VibeTools

**Hộp công cụ all-in-one cho developer. AI utilities và dev tools kinh điển, gói gọn trong một app tự host.**

[![Go](https://img.shields.io/badge/Go-1.24+-00ADD8?style=flat&logo=go)](https://go.dev)
[![License](https://img.shields.io/badge/license-MIT-blue?style=flat)](LICENSE)
[![Docker](https://img.shields.io/badge/Docker-ready-2496ED?style=flat&logo=docker)](https://www.docker.com)

[Demo](https://tool.genzdev.net) · [Bắt Đầu](#bắt-đầu) · [AI Tools](#ai-tools) · [Dev Tools](#dev-tools) · [Tự Host](#tự-host) · [Docs](docs/TECHNICAL.md)

</div>

---

VibeTools thay thế 31 tab trình duyệt bạn mở mỗi ngày — JSON formatter, JWT decoder, AI summarizer, HTTP client, QR generator, v.v. — bằng một app duy nhất tự host. Không tài khoản, không telemetry, không cần internet sau khi cài xong.

**Demo:** [https://tool.genzdev.net](https://tool.genzdev.net)

![VibeTools demo](docs/demo_pic.png)

> English: [README.MD](README.MD)

## Tính Năng

- **32 tools** thuộc hai nhóm AI và developer
- **AI tools** hỗ trợ OpenAI, Google Gemini, hoặc Vertex AI
- **Dev tools** chạy trên trình duyệt — dữ liệu ở lại máy bạn
- **Single binary** — Go backend với React SPA nhúng bên trong
- **Tự host trong vài phút** bằng Docker hoặc từ source
- **Giao diện đa ngôn ngữ** — Tiếng Anh và Tiếng Việt

---

## Bắt Đầu

### Docker

Cách nhanh nhất để chạy:

```sh
docker run -p 8080:8080 ghcr.io/kevinxvu/vibe-tools:latest
```

Mở **http://localhost:8080**

### Từ Source

**Yêu cầu:** Go 1.24+, Node.js 20+, [`air`](https://github.com/air-verse/air)

```sh
git clone git@github.com:kevinxvu/vibe-tools.git
cd vibe-tools

make fe.install  # Cài dependencies cho frontend
make dev         # Build frontend và chạy server với hot reload
```

Không cần database. Xem [docs/TECHNICAL.md](docs/TECHNICAL.md#getting-started-development) để biết cách phát triển frontend và chạy test.

---

## AI Tools

AI tools gọi tới LLM provider bạn đã cấu hình. Xem [LLM (AI Features)](docs/TECHNICAL.md#llm-ai-features) để thiết lập. Kết quả hiện dần trong lúc AI viết, trừ Email Generator và Smart Chat Reply chỉ hiện khi đã xong.

| Tool | Mô tả |
| --- | --- |
| **Chat to Article** | Biến chat log hoặc thread Slack thành bài viết kỹ thuật có cấu trúc. |
| **Text Summarizer** | Tóm tắt nội dung dài theo năm kiểu: ngắn nhất, ý chính, ngắn gọn, chi tiết hoặc chuyên nghiệp. |
| **Email Generator** | Soạn email chuyên nghiệp với nhiều giọng điệu từ một brief ngắn. |
| **Smart Chat Reply** | Gợi ý câu trả lời từ chuỗi hội thoại hoặc ảnh chụp màn hình. |
| **AI Transcriber** | Transcript audio hoặc video sang `text`, `json`, hoặc `srt`. |
| **AI Translator** | Dịch có nhận thức ngữ cảnh với ngôn ngữ nguồn/đích tùy chọn và phần mô tả ngữ cảnh để chỉnh giọng điệu, thuật ngữ. |
| **OCR Tool** | Trích xuất văn bản từ ảnh — screenshot, tài liệu scan, ảnh chụp bảng trắng. |
| **Markdown Format** | Dọn markdown lộn xộn hoặc sai định dạng (nút *Auto Format* trong Markdown Viewer). |
| **Markdown Parser** | Chuyển đổi HTML, plain text, URL, hoặc file (DOC, XLSX, PDF) sang Markdown sạch. Cần một [Markdown Parser API](docs/TECHNICAL.md#frontend-runtime-config) bên ngoài. |
| **Mermaid Generator & Live Preview** | Tạo Mermaid diagram từ mô tả, rồi chỉnh source cạnh live preview. |

---

## Dev Tools

Tất cả dev tools chạy cục bộ trên trình duyệt. Chỉ HTTP Client gửi dữ liệu ra ngoài, tới địa chỉ bạn nhập.

| Tool | Mô tả |
| --- | --- |
| **HTTP Client** | Gửi REST request, xem body, headers và status của response, nhập/xuất cURL và mở lại request cũ. Request gửi từ trình duyệt nên chịu giới hạn CORS. |
| **JSON Formatter** | Pretty-print, minify, validate JSON, tìm kiếm trong dạng cây, copy đường dẫn của node và chuyển qua lại với CSV. |
| **JWT Tool** | Decode JWT, xem thời hạn, xác minh hoặc tạo token ký bằng HS256, HS384, HS512. |
| **Markdown Viewer** | Editor và preview trực tiếp với cuộn đồng bộ, Mermaid diagram và HTML trong bảng. |
| **HTML Viewer** | Edit và preview HTML trực tiếp với tree view và beautify. |
| **CSV Viewer** | Xem dữ liệu CSV/TSV dạng bảng, có tìm kiếm và sắp xếp. |
| **XML Formatter** | Format, minify và khám phá XML dạng cây tương tác. |
| **String Hash** | Tính hash cho văn bản hoặc file bằng MD5, RIPEMD-160, SHA-1, SHA-256, SHA-512 (văn bản có thêm Keccak), hỗ trợ HMAC. |
| **Bcrypt Tool** | Hash mật khẩu bằng bcrypt, hoặc xác minh mật khẩu với hash. |
| **String Length Calculator** | Đếm ký tự, từ, dòng và token. Hữu ích để kiểm tra kích thước LLM prompt. |
| **Multiline Converter** | Nối, quote, bỏ dòng trùng, lọc hoặc dọn văn bản nhiều dòng. |
| **Text Case Converter** | Chuyển đổi giữa camelCase, PascalCase, snake_case, kebab-case, slug và nhiều hơn. |
| **String Escaper** | Escape và unescape cho HTML, XML, JS, JSON, CSV và SQL. |
| **Text Replacer** | Thay thế text theo template với placeholder `{{variable}}`. |
| **HTML Encoder** | Encode và decode HTML entities. |
| **Base64 Converter** | Encode và decode Base64 — text hoặc nội dung file. |
| **URL Converter** | URL-encode và decode chuỗi và query parameters. |
| **Password Generator** | Tạo mật khẩu mạnh với độ dài tùy chỉnh, luôn có đủ mọi bộ ký tự đã chọn. |
| **UUID Generator** | Tạo UUID `v4` và `v7`, kiểm tra các trường của UUID bất kỳ. |
| **Snowflake Generator** | Tạo Snowflake ID và giải mã timestamp cùng machine ID nhúng bên trong. |
| **Timestamp Converter** | Chuyển đổi giữa Unix time (s, ms, µs, ns, tự nhận đơn vị) và ngày RFC3339, theo UTC và giờ địa phương, chính xác tới nano giây. |
| **Log Analyzer** | Xem và lọc structured JSON log (SQL, API) dạng bảng gọn gàng. |
| **QR Generator & Reader** | Tạo mã QR tùy chỉnh với logo/watermark, và đọc mã QR từ hình ảnh qua upload hoặc paste. |

---

## Tự Host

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

Mở **http://localhost:8080** sau khi container khởi động.

### Docker Compose

Tạo file `docker-compose.yml`:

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

Khởi động app:

```sh
docker compose up -d
```

Thay `OPENAI_API_KEY`, `OPENAI_BASE_URL`, `LLM_TEXT_MODEL`, `LLM_AUDIO_MODEL` bằng giá trị thực tế trước khi expose app. Giữ `API_BASE_URL` rỗng khi frontend nhúng và backend dùng cùng origin.

Xem toàn bộ tùy chọn cấu hình tại [Configuration Reference](docs/TECHNICAL.md#configuration-reference).

---

## Tài Liệu

| Tài liệu | Mô tả |
| --- | --- |
| [docs/TECHNICAL.md](docs/TECHNICAL.md) | Kiến trúc, API reference, hướng dẫn phát triển, triển khai |

---

## Đóng Góp

Mọi đóng góp đều được chào đón. Vui lòng mở issue để thảo luận trước khi gửi pull request.

1. Fork repository
2. Tạo feature branch: `git checkout -b feat/your-feature`
3. Commit thay đổi
4. Mở pull request

Xem [docs/TECHNICAL.md](docs/TECHNICAL.md) để biết chi tiết kiến trúc và cách thiết lập môi trường phát triển.

---

## License

[MIT](LICENSE)
