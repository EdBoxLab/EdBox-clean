package ai

import (
	"bytes"
	"context"
	"encoding/base64"
	"errors"
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"time"
)

type Command struct {
	args  []string
	slots chan struct{}
}

func NewCommand(args []string) *Command {
	return &Command{args: args, slots: make(chan struct{}, 3)}
}

type typed struct {
	text   []byte
	onText func(string)
}

func (t *typed) Write(data []byte) (int, error) {
	t.text = append(t.text, data...)
	if t.onText != nil {
		t.onText(strings.ToValidUTF8(string(t.text), ""))
	}
	return len(data), nil
}

func (c *Command) Write(ctx context.Context, request Request, onText func(string)) (string, error) {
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

	prompt := "Follow these instructions and print only the answer itself. Don't use tools, except to look at files named below.\n\n" + request.System
	if request.JSON {
		prompt += "\n\nReturn only valid JSON with no markdown fences or commentary."
	}
	for index, file := range request.Files {
		_, kind, _ := strings.Cut(file.MIME, "/")
		name := fmt.Sprintf("file-%d.%s", index+1, filepath.Base(kind))
		data, err := base64.StdEncoding.DecodeString(file.Data)
		if err != nil {
			return "", err
		}
		if err := os.WriteFile(filepath.Join(workspace, name), data, 0o600); err != nil {
			return "", err
		}
		prompt += "\n\nLook at the file " + name + " in the current folder."
	}

	command := exec.CommandContext(ctx, c.args[0], c.args[1:]...)
	command.Dir = workspace
	command.WaitDelay = 5 * time.Second
	command.Stdin = strings.NewReader(prompt + "\n\n---\n\n" + request.Prompt)
	answer := &typed{onText: onText}
	var failure bytes.Buffer
	command.Stdout, command.Stderr = answer, &failure
	err = command.Run()
	if ctx.Err() != nil {
		return "", ctx.Err()
	}
	if err != nil {
		return "", fmt.Errorf("%s failed: %w: %s", c.args[0], err, strings.TrimSpace(failure.String()))
	}
	if text := strings.TrimSpace(string(answer.text)); text != "" {
		return text, nil
	}
	return "", errors.New(c.args[0] + " gave no answer")
}
