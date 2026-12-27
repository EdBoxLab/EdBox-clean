package lessons

import (
	_ "embed"
	"fmt"
	"strings"

	"edbox/backend/internal/activity"
)

//go:embed prompts/lesson.txt
var lessonSystem string

//go:embed prompts/ask.txt
var askSystem string

//go:embed prompts/play.txt
var playRules string

var playSystem = playRules + "\n" + activity.Guide

type learner struct {
	subjects    []string
	recent      []string
	favourite   string
	needsSimple bool
	country     string
}

func lessonPrompt(topic string, l learner) string {
	lines := []string{"Teach this: " + topic}
	if l.country != "" {
		lines = append(lines, fmt.Sprintf("They live in %s. Use its money, food, places, weather and names when an example needs them, without making a point of it.", l.country))
	}
	if len(l.recent) > 0 {
		lines = append(lines, fmt.Sprintf("They have already finished: %s. Build on one of these if it truly helps.", strings.Join(l.recent, ", ")))
	}
	if len(l.subjects) > 0 {
		lines = append(lines, fmt.Sprintf("Subjects on their island: %s. If this belongs to one of them, use that exact subject name.", strings.Join(l.subjects, ", ")))
	}
	if l.needsSimple {
		lines = append(lines, "They often ask for simpler words, so start simpler than you normally would.")
	}
	switch l.favourite {
	case "tell":
		lines = append(lines, "They learn best from stories, so make the story especially good.")
	case "try":
		lines = append(lines, "They learn best by trying things, so describe causes and effects they could change.")
	}
	return strings.Join(lines, "\n")
}

func askPrompt(lesson Lesson, at int, question string) string {
	var parts []string
	for i, step := range lesson.Content.Steps {
		parts = append(parts, fmt.Sprintf("%d. %s %s", i+1, step.Heading, step.Body))
	}
	return fmt.Sprintf("Lesson: %s\n%s\nThey are on part %d.\n\nTheir question: %s",
		lesson.Title, strings.Join(parts, "\n"), max(0, min(at, len(lesson.Content.Steps)-1))+1, question)
}

func playPrompt(lesson Lesson) string {
	var parts []string
	for _, step := range lesson.Content.Steps {
		parts = append(parts, step.Heading+" "+step.Body)
	}
	return fmt.Sprintf("Make something to play with for this lesson: %s\n%s", lesson.Title, strings.Join(parts, "\n"))
}
