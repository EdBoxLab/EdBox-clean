package ai

import (
	"bufio"
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
)

type Claude struct {
	model string
	slots chan struct{}
}

func NewClaude(model string) *Claude {
	return &Claude{model: model, slots: make(chan struct{}, 3)}
}

func (c *Claude) Write(ctx context.Context, request Request, onText func(string)) (string, error) {
	select {
	case c.slots <- struct{}{}:
		defer func() { <-c.slots }()
	case <-ctx.Done():
		return "", ctx.Err()
	}

	workspace, err := os.MkdirTemp("", "edbox-ai-")
	if err != nil {
		return "", err
	}
	defer os.RemoveAll(workspace)

	system := request.System
	if request.JSON {
		system += "\n\nReturn only valid JSON with no markdown fences or commentary."
	}
	systemFile := filepath.Join(workspace, "system.txt")
	if err := os.WriteFile(systemFile, []byte(system), 0o600); err != nil {
		return "", err
	}

	command := exec.CommandContext(ctx, "claude",
		"-p", "--safe-mode", "--strict-mcp-config", "--no-session-persistence", "--verbose", "--include-partial-messages",
		"--tools", "", "--setting-sources", "", "--model", c.model, "--effort", "low",
		"--input-format", "stream-json", "--output-format", "stream-json", "--system-prompt-file", systemFile)
	command.Dir = workspace
	for _, entry := range os.Environ() {
		if !strings.HasPrefix(entry, "CLAUDECODE=") {
			command.Env = append(command.Env, entry)
		}
	}
	content := []any{}
	for _, file := range request.Files {
		kind := "image"
		if file.MIME == "application/pdf" {
			kind = "document"
		}
		content = append(content, map[string]any{"type": kind, "source": map[string]any{"type": "base64", "media_type": file.MIME, "data": file.Data}})
	}
	content = append(content, map[string]any{"type": "text", "text": request.Prompt})
	input, err := json.Marshal(map[string]any{
		"type":    "user",
		"message": map[string]any{"role": "user", "content": content},
	})
	if err != nil {
		return "", err
	}
	command.Stdin = bytes.NewReader(append(input, '\n'))
	var failure bytes.Buffer
	command.Stderr = &failure
	output, err := command.StdoutPipe()
	if err != nil {
		return "", err
	}
	if err := command.Start(); err != nil {
		return "", fmt.Errorf("could not start Claude Code: %w", err)
	}

	var text strings.Builder
	var result string
	finished := false
	lines := bufio.NewScanner(output)
	lines.Buffer(make([]byte, 64<<10), 16<<20)
	for lines.Scan() {
		var event struct {
			Type    string `json:"type"`
			IsError bool   `json:"is_error"`
			Result  string `json:"result"`
			Event   struct {
				Delta struct {
					Type string `json:"type"`
					Text string `json:"text"`
				} `json:"delta"`
			} `json:"event"`
		}
		if json.Unmarshal(lines.Bytes(), &event) != nil {
			continue
		}
		if event.Type == "stream_event" && event.Event.Delta.Type == "text_delta" {
			text.WriteString(event.Event.Delta.Text)
			if onText != nil {
				onText(text.String())
			}
		}
		if event.Type == "result" {
			if event.IsError {
				err = errors.New(event.Result)
			}
			result, finished = event.Result, true
		}
	}
	waitErr := command.Wait()
	switch {
	case ctx.Err() != nil:
		return "", ctx.Err()
	case err != nil:
		return "", err
	case !finished:
		return "", fmt.Errorf("claude gave no answer (%v): %s. Run \"claude\" once to sign in", waitErr, strings.TrimSpace(failure.String()))
	}
	return result, nil
}
