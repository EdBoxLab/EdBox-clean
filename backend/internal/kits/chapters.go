package kits

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"log/slog"
	"slices"
	"strings"

	"edbox/backend/internal/ai"
)

const (
	maxChapters   = 12
	shortDocument = 6000
	blockCount    = 160
	fallbackSize  = 15000
)

type Chapter struct {
	ID         string   `json:"id"`
	Title      string   `json:"title"`
	Summary    string   `json:"summary"`
	KeyTopics  []string `json:"keyTopics"`
	Objectives []string `json:"learningObjectives"`
	Text       string   `json:"sourceContext"`
}

func (s *Service) split(ctx context.Context, text, name string) []Chapter {
	if len(text) <= shortDocument {
		return []Chapter{{ID: "chapter-1", Title: titleFor("", name), KeyTopics: []string{}, Objectives: []string{}, Text: text}}
	}
	blocks := splitBlocks(text)
	var chapters []Chapter
	request := ai.Request{System: outlineSystem, Prompt: outlinePrompt(blocks), JSON: true, MaxTokens: 8000, Fast: true}
	err := ai.Twice(ctx, s.writer, s.patience, request, nil, func(answer string) (err error) {
		chapters, err = parseOutline(answer, blocks)
		return err
	})
	if err != nil {
		slog.Warn("could not outline the document, splitting it evenly", "error", err)
		return splitEvenly(blocks)
	}
	return chapters
}

func splitBlocks(text string) []string {
	size := max(400, len(text)/blockCount)
	var blocks []string
	var current strings.Builder
	flush := func() {
		if strings.TrimSpace(current.String()) != "" {
			blocks = append(blocks, current.String())
		}
		current.Reset()
	}
	for line := range strings.Lines(text) {
		if looksLikeHeading(line) && current.Len() > 0 {
			flush()
		}
		for len(line) > 2*size {
			cut := strings.LastIndex(line[:size], " ") + 1
			if cut == 0 {
				cut = len(strings.ToValidUTF8(line[:size], ""))
			}
			current.WriteString(line[:cut])
			flush()
			line = line[cut:]
		}
		current.WriteString(line)
		if current.Len() >= size {
			flush()
		}
	}
	flush()
	return blocks
}

func looksLikeHeading(line string) bool {
	line = strings.TrimSpace(line)
	if line == "" || len(line) > 90 || strings.HasSuffix(line, ".") {
		return false
	}
	if strings.HasPrefix(line, "#") {
		return true
	}
	first, rest, _ := strings.Cut(strings.ToLower(line), " ")
	return slices.Contains([]string{"chapter", "unit", "module", "part", "section", "lesson", "topic"}, first) && rest != "" && strings.ContainsAny(rest[:1], "0123456789ivx")
}

func outlinePrompt(blocks []string) string {
	var prompt strings.Builder
	prompt.WriteString("Here is a document as numbered blocks. Only the start of each block is shown.\n\n")
	for i, block := range blocks {
		fmt.Fprintf(&prompt, "[%d] %s\n", i, clip(strings.Join(strings.Fields(block), " "), 220))
	}
	return prompt.String()
}

func parseOutline(answer string, blocks []string) ([]Chapter, error) {
	type written struct {
		Start      *Whole   `json:"start"`
		Title      string   `json:"title"`
		Summary    string   `json:"summary"`
		KeyTopics  []string `json:"keyTopics"`
		Objectives []string `json:"learningObjectives"`
	}
	found, err := items[written](answer)
	if err != nil {
		return nil, err
	}
	found = slices.DeleteFunc(found, func(c written) bool {
		return c.Start == nil || int(*c.Start) < 0 || int(*c.Start) >= len(blocks) || strings.TrimSpace(c.Title) == ""
	})
	slices.SortStableFunc(found, func(a, b written) int { return int(*a.Start) - int(*b.Start) })
	found = slices.CompactFunc(found, func(a, b written) bool { return *a.Start == *b.Start })
	if len(found) == 0 {
		return nil, errors.New("the outline has no chapters")
	}
	found = found[:min(len(found), maxChapters)]

	chapters := make([]Chapter, len(found))
	for i, c := range found {
		start, end := int(*c.Start), len(blocks)
		if i == 0 {
			start = 0
		}
		if i+1 < len(found) {
			end = int(*found[i+1].Start)
		}
		chapters[i] = Chapter{
			ID: fmt.Sprintf("chapter-%d", i+1), Title: clip(strings.TrimSpace(c.Title), 120), Summary: clip(strings.TrimSpace(c.Summary), 400),
			KeyTopics: orEmpty(c.KeyTopics), Objectives: orEmpty(c.Objectives), Text: strings.TrimSpace(strings.Join(blocks[start:end], "")),
		}
	}
	return chapters, nil
}

func splitEvenly(blocks []string) []Chapter {
	total := 0
	for _, block := range blocks {
		total += len(block)
	}
	size := max(fallbackSize, total/maxChapters+1)
	var chapters []Chapter
	var current strings.Builder
	for i, block := range blocks {
		current.WriteString(block)
		if current.Len() >= size || i == len(blocks)-1 {
			number := len(chapters) + 1
			chapters = append(chapters, Chapter{ID: fmt.Sprintf("chapter-%d", number), Title: fmt.Sprintf("Part %d", number), KeyTopics: []string{}, Objectives: []string{}, Text: strings.TrimSpace(current.String())})
			current.Reset()
		}
	}
	return chapters
}

func orEmpty(list []string) []string {
	if list == nil {
		return []string{}
	}
	return list[:min(len(list), 8)]
}

func (c *Chapter) UnmarshalJSON(data []byte) error {
	type plain Chapter
	if err := json.Unmarshal(data, (*plain)(c)); err != nil {
		return err
	}
	c.Title, c.Summary = clip(strings.TrimSpace(c.Title), 120), clip(strings.TrimSpace(c.Summary), 400)
	c.KeyTopics, c.Objectives = orEmpty(c.KeyTopics), orEmpty(c.Objectives)
	return nil
}
