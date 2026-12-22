package llm

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"strings"

	"github.com/kevinxvu/vibe-tools/internal/api/service/llm"
	"github.com/kevinxvu/vibe-tools/pkg/logging"
	"github.com/kevinxvu/vibe-tools/pkg/server/apperr"
	"github.com/labstack/echo/v4"
)

const eventStream = "text/event-stream"

// respond runs a text endpoint and writes its result as JSON.
//
// Clients that accept text/event-stream get server-sent events instead:
//
//	delta: {"text": "..."}   a piece of the answer
//	done:  the JSON result    the full answer, which replaces the pieces
//	error: {"error": {...}}   the answer failed after it had started
//
// Errors before the first piece use the normal error response.
func respond[T any](c echo.Context, run func(ctx context.Context) (T, error)) error {
	ctx := c.Request().Context()
	if !strings.Contains(c.Request().Header.Get(echo.HeaderAccept), eventStream) {
		resp, err := run(ctx)
		if err != nil {
			return err
		}
		return c.JSON(http.StatusOK, resp)
	}

	send := func(event string, data any) error {
		payload, err := json.Marshal(data)
		if err != nil {
			return err
		}
		res := c.Response()
		if !res.Committed {
			res.Header().Set(echo.HeaderContentType, eventStream)
			res.Header().Set(echo.HeaderCacheControl, "no-cache, no-transform")
			res.Header().Set("X-Accel-Buffering", "no") // nginx would hold the pieces back
			res.WriteHeader(http.StatusOK)
		}
		if _, err := fmt.Fprintf(res, "event: %s\ndata: %s\n\n", event, payload); err != nil {
			return err
		}
		res.Flush()
		return nil
	}

	resp, err := run(llm.WithStreaming(ctx, func(text string) error {
		return send("delta", map[string]string{"text": text})
	}))
	if err == nil {
		return send("done", resp)
	}
	if !c.Response().Committed || ctx.Err() != nil {
		return err
	}

	logging.FromContext(ctx).Sugar().Errorf("answer interrupted: %v", err)
	var httpErr *apperr.HTTPError
	if !errors.As(err, &httpErr) {
		httpErr = apperr.NewHTTPInternalError("The answer was interrupted")
	}
	return send("error", apperr.ErrorResponse{Error: httpErr})
}
