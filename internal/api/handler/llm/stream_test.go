package llm

import (
	"bytes"
	"context"
	"errors"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/kevinxvu/vibe-tools/internal/api/service/llm"
	llmpkg "github.com/kevinxvu/vibe-tools/pkg/llm"
	"github.com/kevinxvu/vibe-tools/pkg/server/apperr"
	"github.com/kevinxvu/vibe-tools/pkg/server/binder"
	"github.com/labstack/echo/v4"
)

// streamProvider sends its chunks, then fails if err is set.
type streamProvider struct {
	fakeProvider
	chunks []string
	err    error
}

func (p *streamProvider) ChatCompletionStream(_ context.Context, _ llmpkg.ChatRequest, handler llmpkg.StreamHandler) (*llmpkg.ChatResponse, error) {
	for _, chunk := range p.chunks {
		if err := handler(chunk, false); err != nil {
			return nil, err
		}
	}
	if p.err != nil {
		return nil, p.err
	}
	return &llmpkg.ChatResponse{Content: strings.Join(p.chunks, "")}, handler("", true)
}

func postStream(p llmpkg.Provider, path, body string) *httptest.ResponseRecorder {
	e := echo.New()
	e.Validator = binder.NewValidator()
	e.Binder = binder.NewBinder()
	e.HTTPErrorHandler = apperr.NewErrorHandler(e).Handle
	NewHTTP(llm.New(p), fakeAuth{}, e.Group("/llm"))

	req := httptest.NewRequest(http.MethodPost, "/llm/"+path, bytes.NewBufferString(body))
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Accept", "text/event-stream")
	rec := httptest.NewRecorder()
	e.ServeHTTP(rec, req)
	return rec
}

const mermaidBody = `{"description":"d","diagram_type":"auto"}`

func TestStreamSendsPiecesThenCleanResult(t *testing.T) {
	rec := postStream(&streamProvider{chunks: []string{"```mermaid\n", "flowchart TD\n", "```"}}, "mermaid-generator", mermaidBody)
	want := "event: delta\ndata: {\"text\":\"```mermaid\\n\"}\n\n" +
		"event: delta\ndata: {\"text\":\"flowchart TD\\n\"}\n\n" +
		"event: delta\ndata: {\"text\":\"```\"}\n\n" +
		"event: done\ndata: {\"content\":\"flowchart TD\"}\n\n"
	if rec.Code != http.StatusOK || rec.Body.String() != want {
		t.Fatalf("got %d:\n%s", rec.Code, rec.Body)
	}
	if got := rec.Header().Get("Content-Type"); got != eventStream {
		t.Fatalf("got content type %q", got)
	}
}

func TestStreamFallsBackWhenStreamingIsUnsupported(t *testing.T) {
	p := &streamProvider{fakeProvider: fakeProvider{reply: "full"}, err: errors.New("unsupported")}
	rec := postStream(p, "mermaid-generator", mermaidBody)
	if want := "event: done\ndata: {\"content\":\"full\"}\n\n"; rec.Body.String() != want {
		t.Fatalf("got %d: %s", rec.Code, rec.Body)
	}
}

func TestStreamReportsInterruption(t *testing.T) {
	p := &streamProvider{fakeProvider: fakeProvider{reply: "full"}, chunks: []string{"a"}, err: errors.New("cut")}
	rec := postStream(p, "mermaid-generator", mermaidBody)
	if body := rec.Body.String(); !strings.Contains(body, "event: error") || strings.Contains(body, "event: done") {
		t.Fatalf("got %d: %s", rec.Code, body)
	}
}

func TestStreamErrorBeforeFirstPieceKeepsItsStatus(t *testing.T) {
	if rec := postStream(llmpkg.NewDisabledProvider(""), "mermaid-generator", mermaidBody); rec.Code != http.StatusServiceUnavailable {
		t.Fatalf("got %d: %s", rec.Code, rec.Body)
	}
	if rec := postStream(&streamProvider{}, "mermaid-generator", `{}`); rec.Code != http.StatusBadRequest {
		t.Fatalf("got %d: %s", rec.Code, rec.Body)
	}
}
