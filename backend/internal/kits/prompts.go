package kits

import (
	"embed"
	"fmt"
	"strings"
)

//go:embed prompts/*.txt
var promptFiles embed.FS

var (
	voice         = prompt("voice")
	outlineSystem = prompt("outline")
	readSystem    = prompt("read")
	explainSystem = voice + "\n" + prompt("explain")
)

var depths = map[string]string{
	"summary":  "Keep it brief: only the points that matter most.",
	"deepdive": "Go deep: include the finer points, exceptions and reasoning.",
	"coverage": "Cover every main topic, with enough detail to understand each one.",
	"shi":      "Be playful and surprising: teach it through stories and unexpected comparisons, and stay accurate.",
}

func prompt(name string) string {
	data, err := promptFiles.ReadFile("prompts/" + name + ".txt")
	if err != nil {
		panic(err)
	}
	return string(data)
}

type source struct {
	topic    string
	material string
	covered  string
	wish     string
}

func (s source) prompt(ask string) string {
	var parts []string
	if s.topic != "" {
		parts = append(parts, "Topic: "+s.topic)
	}
	if s.material != "" {
		parts = append(parts, "Source material:\n<<<\n"+clip(s.material, 40000)+"\n>>>")
	}
	if s.covered != "" {
		parts = append(parts, "They already have these, so make every one different:\n"+s.covered)
	}
	if s.wish != "" {
		parts = append(parts, "What they asked for: "+s.wish)
	}
	return strings.Join(append(parts, ask), "\n\n")
}

func counted(name string, count int) string { return fmt.Sprintf(prompt(name), count) }
