package genie

import (
	"slices"
	"strings"
)

type Part struct {
	Kind  string `json:"kind"`
	Title string `json:"title,omitempty"`
	Text  string `json:"text"`
	Done  bool   `json:"done"`
}

var kinds = []string{"say", "lesson", "edit", "code", "output", "activity", "learned"}

func parse(answer string, finished bool) []Part {
	parts := []Part{}
	var body strings.Builder
	open := func(kind, title string) { parts = append(parts, Part{Kind: kind, Title: title}) }
	closePart := func(done bool) {
		if len(parts) > 0 {
			last := &parts[len(parts)-1]
			last.Text, last.Done = clean(last.Kind, body.String(), done), done
		}
		body.Reset()
	}

	for line := range strings.Lines(answer) {
		isWhole := strings.HasSuffix(line, "\n") || finished
		if marker, ok := strings.CutPrefix(line, "@@"); ok || line == "@" {
			if !isWhole {
				break
			}
			kind, rest, _ := strings.Cut(strings.TrimSpace(marker), " ")
			if slices.Contains(kinds, kind) {
				closePart(true)
				rest = strings.TrimSpace(rest)
				if kind == "learned" {
					open(kind, "")
					body.WriteString(rest)
				} else {
					open(kind, strings.Trim(clip(rest, 80), `"*`))
				}
				continue
			}
		}
		if len(parts) == 0 {
			if strings.TrimSpace(line) == "" {
				continue
			}
			open("say", "")
		}
		body.WriteString(line)
	}
	closePart(finished)
	return slices.DeleteFunc(parts, func(p Part) bool { return p.Done && p.Text == "" })
}

func clean(kind, text string, done bool) string {
	text = strings.TrimSpace(text)
	if kind != "code" && kind != "activity" && kind != "output" {
		return text
	}
	if strings.HasPrefix(text, "```") {
		_, text, _ = strings.Cut(text, "\n")
		if done {
			text = strings.TrimSpace(strings.TrimSuffix(strings.TrimSpace(text), "```"))
		}
	}
	return text
}

func clip(text string, limit int) string {
	runes := []rune(text)
	if len(runes) <= limit {
		return text
	}
	return string(runes[:limit])
}
