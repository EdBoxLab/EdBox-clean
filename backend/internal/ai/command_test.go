package ai

import (
	"context"
	"io"
	"os"
	"strings"
	"testing"
)

func TestMain(m *testing.M) {
	switch os.Getenv("FAKE_AGENT") {
	case "answer":
		prompt, _ := io.ReadAll(os.Stdin)
		file, _ := os.ReadFile("file-1.png")
		os.Stdout.WriteString("  " + string(file) + "|" + string(prompt) + "\n")
		os.Stderr.WriteString("progress")
		os.Exit(0)
	case "fail":
		os.Stderr.WriteString("not signed in")
		os.Exit(1)
	}
	os.Exit(m.Run())
}

func TestAnyAgentCanAnswer(t *testing.T) {
	t.Setenv("FAKE_AGENT", "answer")
	var last string
	text, err := NewCommand([]string{os.Args[0]}).Write(context.Background(), Request{
		System: "Be kind.", Prompt: "Why do ships float?", JSON: true, Files: []File{{MIME: "image/png", Data: "cGljdHVyZQ=="}},
	}, func(soFar string) { last = soFar })
	if err != nil {
		t.Fatal(err)
	}
	for _, want := range []string{"picture|", "Be kind.", "Why do ships float?", "only valid JSON", "file-1.png"} {
		if !strings.Contains(text, want) {
			t.Errorf("missing %q in %q", want, text)
		}
	}
	if strings.Contains(text, "progress") || !strings.Contains(last, "ships") {
		t.Errorf("text %q last %q", text, last)
	}
}

func TestAgentFailureIsExplained(t *testing.T) {
	t.Setenv("FAKE_AGENT", "fail")
	if _, err := NewCommand([]string{os.Args[0]}).Write(context.Background(), Request{Prompt: "hi"}, nil); err == nil || !strings.Contains(err.Error(), "not signed in") {
		t.Fatal(err)
	}
}
