package llm

import (
	"bytes"
	"context"
	"mime/multipart"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/kevinxvu/vibe-tools/internal/api/service/llm"
	"github.com/kevinxvu/vibe-tools/internal/model"
	llmpkg "github.com/kevinxvu/vibe-tools/pkg/llm"
	"github.com/kevinxvu/vibe-tools/pkg/server/apperr"
	"github.com/kevinxvu/vibe-tools/pkg/server/binder"
	"github.com/labstack/echo/v4"
)

type fakeProvider struct {
	*llmpkg.DisabledProvider
	reply  string
	prompt string
}

func (f *fakeProvider) ChatCompletion(_ context.Context, r llmpkg.ChatRequest) (*llmpkg.ChatResponse, error) {
	f.prompt = r.Messages[0].Content
	return &llmpkg.ChatResponse{Content: f.reply}, nil
}

type fakeAuth struct{}

func (fakeAuth) User(echo.Context) *model.AuthUser { return &model.AuthUser{} }

func post(f *fakeProvider, path, contentType string, body *bytes.Buffer) *httptest.ResponseRecorder {
	e := echo.New()
	e.Validator = binder.NewValidator()
	e.Binder = binder.NewBinder()
	e.HTTPErrorHandler = apperr.NewErrorHandler(e).Handle
	NewHTTP(llm.New(f), fakeAuth{}, e.Group("/llm"))

	req := httptest.NewRequest(http.MethodPost, "/llm/"+path, body)
	req.Header.Set("Content-Type", contentType)
	rec := httptest.NewRecorder()
	e.ServeHTTP(rec, req)
	return rec
}

func chatForm(text string) (string, *bytes.Buffer) {
	body := &bytes.Buffer{}
	w := multipart.NewWriter(body)
	if text != "" {
		_ = w.WriteField("text_input", text)
	}
	_ = w.WriteField("target_lang", "vi")
	_ = w.WriteField("style", "friendly")
	_ = w.Close()
	return w.FormDataContentType(), body
}

func TestSmartChatReplyText(t *testing.T) {
	for _, reply := range []string{`["a","b"]`, "```json\n[\"a\",\"b\"]\n```"} {
		f := &fakeProvider{reply: reply}
		contentType, body := chatForm("Him: free tonight?")
		rec := post(f, "smart-chat-reply", contentType, body)
		if rec.Code != http.StatusOK {
			t.Fatalf("got %d: %s", rec.Code, rec.Body)
		}
		if !strings.Contains(f.prompt, "Him: free tonight?") {
			t.Fatalf("conversation missing from prompt %q", f.prompt)
		}
	}
}

func TestSmartChatReplyRejectsEmptyInput(t *testing.T) {
	contentType, body := chatForm("")
	if rec := post(&fakeProvider{}, "smart-chat-reply", contentType, body); rec.Code != http.StatusBadRequest {
		t.Fatalf("got %d, want 400", rec.Code)
	}
}

// The frontend language picker offers the same list for every tool.
func TestTargetLanguages(t *testing.T) {
	f := &fakeProvider{reply: `{"subject":"s","body":"b"}`}
	for _, lang := range []string{"vi", "en", "th", "zh", "ja", "ko", "fr", "de", "es", "ru"} {
		for path, body := range map[string]string{
			"email-generator": `{"topic":"t","tone":"formal","language":"` + lang + `"}`,
			"text-summarizer": `{"text":"t","mode":"concise","target_lang":"` + lang + `"}`,
			"chat-to-article": `{"chat_log":"t","target_lang":"` + lang + `"}`,
			"ai-translator":   `{"input_text":"t","source_lang":"` + lang + `","target_lang":"` + lang + `"}`,
		} {
			if rec := post(f, path, "application/json", bytes.NewBufferString(body)); rec.Code != http.StatusOK {
				t.Errorf("%s %s: got %d: %s", path, lang, rec.Code, rec.Body)
			}
		}
	}
}
