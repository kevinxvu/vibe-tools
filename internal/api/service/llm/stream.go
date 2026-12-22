package llm

import (
	"context"

	llmpkg "github.com/kevinxvu/vibe-tools/pkg/llm"
	"github.com/kevinxvu/vibe-tools/pkg/logging"
)

// OnText receives the pieces of an answer while the model writes it
type OnText func(text string) error

type onTextKey struct{}

// WithStreaming returns a context that makes the text endpoints report their answer piece by piece.
// The full, post-processed answer is still returned at the end.
func WithStreaming(ctx context.Context, onText OnText) context.Context {
	return context.WithValue(ctx, onTextKey{}, onText)
}

// completeText runs a chat completion whose answer is shown to the user as it is.
// It streams if the caller asked for it with WithStreaming.
func (s *LLMService) completeText(ctx context.Context, req llmpkg.ChatRequest) (*llmpkg.ChatResponse, error) {
	onText, ok := ctx.Value(onTextKey{}).(OnText)
	if !ok {
		return s.llm.ChatCompletion(ctx, req)
	}

	started := false
	resp, err := s.llm.ChatCompletionStream(ctx, req, func(chunk string, _ bool) error {
		if chunk == "" {
			return nil
		}
		started = true
		return onText(chunk)
	})
	if err != nil && !started && ctx.Err() == nil {
		// Some OpenAI-compatible servers do not support streaming
		logging.FromContext(ctx).Sugar().Warnf("streaming failed, retrying without it: %v", err)
		return s.llm.ChatCompletion(ctx, req)
	}
	return resp, err
}
