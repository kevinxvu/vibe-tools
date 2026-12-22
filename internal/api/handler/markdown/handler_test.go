package markdown

import (
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/kevinxvu/vibe-tools/pkg/server/apperr"
	"github.com/labstack/echo/v4"
)

func serve(baseURL string) *httptest.ResponseRecorder {
	e := echo.New()
	e.HTTPErrorHandler = apperr.NewErrorHandler(e).Handle
	NewHTTP(baseURL, "test-key", e.Group("/markdown"))

	req := httptest.NewRequest(http.MethodPost, "/markdown/convert/url", strings.NewReader(`{"url":"https://example.com"}`))
	req.Header.Set("Content-Type", "application/json")
	rec := httptest.NewRecorder()
	e.ServeHTTP(rec, req)
	return rec
}

func TestConvertForwardsRequestWithAPIKey(t *testing.T) {
	upstream := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		body, _ := io.ReadAll(r.Body)
		if r.URL.Path != "/v1/markdown/convert/url" || r.Header.Get("x-api-key") != "test-key" || string(body) != `{"url":"https://example.com"}` {
			t.Errorf("unexpected upstream request: %s %q", r.URL.Path, body)
		}
		w.WriteHeader(http.StatusUnprocessableEntity)
		_, _ = w.Write([]byte(`{"success":false,"message":"bad url"}`))
	}))
	defer upstream.Close()

	rec := serve(upstream.URL + "/")
	if rec.Code != http.StatusUnprocessableEntity || !strings.Contains(rec.Body.String(), "bad url") {
		t.Fatalf("upstream response not relayed: %d %s", rec.Code, rec.Body)
	}
}

func TestConvertWithoutConfiguration(t *testing.T) {
	if rec := serve(""); rec.Code != http.StatusServiceUnavailable {
		t.Fatalf("got %d, want 503", rec.Code)
	}
}
