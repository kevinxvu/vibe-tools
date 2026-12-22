package markdown

import (
	"io"
	"net/http"
	"strings"
	"time"

	"github.com/kevinxvu/vibe-tools/pkg/server/apperr"
	"github.com/labstack/echo/v4"
)

const (
	// maxBodyBytes allows the 20 MB file limit enforced by the frontend plus multipart overhead.
	maxBodyBytes   = 21 << 20
	requestTimeout = 5 * time.Minute
)

// HTTP proxies conversion requests to the external Markdown Parser API,
// so its API key never leaves the server.
type HTTP struct {
	baseURL string
	apiKey  string
	client  *http.Client
}

// NewHTTP registers the Markdown Parser proxy routes
func NewHTTP(baseURL, apiKey string, eg *echo.Group) {
	h := HTTP{
		baseURL: strings.TrimRight(baseURL, "/"),
		apiKey:  apiKey,
		client:  &http.Client{Timeout: requestTimeout},
	}

	eg.POST("/convert/html", h.convert("html"))
	eg.POST("/convert/url", h.convert("url"))
	eg.POST("/convert/file", h.convert("file"))
}

func (h *HTTP) convert(kind string) echo.HandlerFunc {
	return func(c echo.Context) error {
		if h.baseURL == "" {
			return apperr.NewHTTPError(http.StatusServiceUnavailable, "MARKDOWN_API_NOT_CONFIGURED", "Markdown Parser API is not configured")
		}

		in := c.Request()
		if in.ContentLength > maxBodyBytes {
			return apperr.NewHTTPError(http.StatusRequestEntityTooLarge, "FILE_TOO_LARGE", "File is too large")
		}

		body := http.MaxBytesReader(c.Response(), in.Body, maxBodyBytes)
		out, err := http.NewRequestWithContext(in.Context(), http.MethodPost, h.baseURL+"/v1/markdown/convert/"+kind, body)
		if err != nil {
			return apperr.NewHTTPInternalError("Failed to create Markdown Parser request").SetInternal(err)
		}
		out.ContentLength = in.ContentLength
		out.Header.Set(echo.HeaderContentType, in.Header.Get(echo.HeaderContentType))
		out.Header.Set(echo.HeaderAccept, echo.MIMEApplicationJSON)
		out.Header.Set("x-api-key", h.apiKey)

		resp, err := h.client.Do(out)
		if err != nil {
			return apperr.NewHTTPError(http.StatusBadGateway, "MARKDOWN_API_FAILED", "Failed to reach the Markdown Parser API").SetInternal(err)
		}
		defer resp.Body.Close()

		c.Response().Header().Set(echo.HeaderContentType, echo.MIMEApplicationJSON)
		c.Response().WriteHeader(resp.StatusCode)
		_, err = io.Copy(c.Response(), resp.Body)
		return err
	}
}
