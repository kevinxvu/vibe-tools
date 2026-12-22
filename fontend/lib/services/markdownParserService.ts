import apiClient from '../apiClient';

// The backend proxies these calls to the external Markdown Parser API and adds
// the API key, so the key is never sent to the browser.

// ── Response shape ─────────────────────────────────────────────────────────────

interface MarkdownParserResponse {
  markdown_content: string;
  message: string;
  metadata: Record<string, unknown>;
  success: boolean;
}

// ── Helpers ────────────────────────────────────────────────────────────────────

/** Extracts the content from a successful response, or throws a descriptive error. */
const extractContent = (data: MarkdownParserResponse): string => {
  if (!data.success) {
    throw new Error(data.message || 'Markdown Parser API returned an error.');
  }
  return data.markdown_content;
};

// ── API Functions ──────────────────────────────────────────────────────────────

/**
 * POST /api/v1/markdown/convert/html
 * Converts raw HTML or plain text to Markdown.
 */
export const parseMarkdownFromText = async (html_text: string): Promise<string> => {
  const response = await apiClient.post<MarkdownParserResponse>(
    '/api/v1/markdown/convert/html',
    { html_text }
  );
  return extractContent(response.data);
};

/**
 * POST /api/v1/markdown/convert/url
 * Fetches a public webpage by URL and converts its content to Markdown.
 */
export const parseMarkdownFromUrl = async (url: string): Promise<string> => {
  const response = await apiClient.post<MarkdownParserResponse>(
    '/api/v1/markdown/convert/url',
    { url }
  );
  return extractContent(response.data);
};

/**
 * POST /api/v1/markdown/convert/file
 * Uploads a file (DOC, DOCX, XLS, XLSX, PDF, HTML, TXT, CSV, RTF) and converts it to Markdown.
 * Uses multipart/form-data — axios sets the Content-Type boundary automatically.
 */
export const parseMarkdownFromFile = async (file: File): Promise<string> => {
  const formData = new FormData();
  formData.append('file', file);

  const response = await apiClient.post<MarkdownParserResponse>(
    '/api/v1/markdown/convert/file',
    formData
  );
  return extractContent(response.data);
};
