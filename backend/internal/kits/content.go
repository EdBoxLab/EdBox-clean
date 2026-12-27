package kits

import (
	"encoding/json"
	"errors"
	"fmt"
	"math"
	"slices"
	"strconv"
	"strings"
)

var (
	contentTypes = []string{"quizzes", "flashcards", "mindmaps", "notes"}
	noteTypes    = []string{"deepExplanation", "cheatsheet", "application", "tables"}
)

type Quiz struct {
	Question      string   `json:"question"`
	Options       []string `json:"options"`
	CorrectAnswer int      `json:"correctAnswer"`
	Explanation   string   `json:"explanation"`
	Difficulty    string   `json:"difficulty"`
	BloomLevel    string   `json:"bloomLevel"`
}

type Flashcard struct {
	Front         string `json:"front"`
	Back          string `json:"back"`
	Hint          string `json:"hint"`
	ExamRelevance int    `json:"examRelevance"`
	KeyTakeaway   string `json:"keyTakeaway"`
}

type Branch struct {
	Topic     string   `json:"topic"`
	Subtopics []string `json:"subtopics"`
	Details   string   `json:"details"`
}

type MindMap struct {
	Central  string   `json:"central"`
	Branches []Branch `json:"branches"`
}

type Whole int

func (w *Whole) UnmarshalJSON(data []byte) error {
	value, err := strconv.ParseFloat(strings.Trim(string(data), `" `), 64)
	if err != nil || math.IsNaN(value) || math.Abs(value) > 1000 {
		return errors.New("not a number")
	}
	*w = Whole(value)
	return nil
}

func items[T any](answer string) ([]T, error) {
	start, end := strings.IndexAny(answer, "[{"), strings.LastIndexAny(answer, "]}")
	if start < 0 || end < start {
		return nil, errors.New("no JSON in the answer")
	}
	var raw []json.RawMessage
	body := []byte(answer[start : end+1])
	if json.Unmarshal(body, &raw) != nil {
		var wrapped struct {
			Items []json.RawMessage `json:"items"`
		}
		if err := json.Unmarshal(body, &wrapped); err != nil {
			return nil, err
		}
		raw = wrapped.Items
	}
	kept := make([]T, 0, len(raw))
	for _, item := range raw {
		var value T
		if json.Unmarshal(item, &value) == nil {
			kept = append(kept, value)
		}
	}
	return kept, nil
}

func parseQuizzes(answer string, limit int) ([]Quiz, error) {
	type written struct {
		Question      string   `json:"question"`
		Options       []string `json:"options"`
		CorrectAnswer *Whole   `json:"correctAnswer"`
		Explanation   string   `json:"explanation"`
		Difficulty    string   `json:"difficulty"`
		BloomLevel    string   `json:"bloomLevel"`
	}
	found, err := items[written](answer)
	if err != nil {
		return nil, err
	}
	quizzes := []Quiz{}
	for _, q := range found {
		q.Question = strings.TrimSpace(q.Question)
		if q.Question == "" || q.CorrectAnswer == nil || len(q.Options) < 2 || len(q.Options) > 6 || int(*q.CorrectAnswer) < 0 || int(*q.CorrectAnswer) >= len(q.Options) {
			continue
		}
		quizzes = append(quizzes, Quiz{
			Question: q.Question, Options: q.Options, CorrectAnswer: int(*q.CorrectAnswer), Explanation: strings.TrimSpace(q.Explanation),
			Difficulty: oneOf(q.Difficulty, "Medium", "Easy", "Medium", "Hard"),
			BloomLevel: oneOf(strings.ToLower(q.BloomLevel), "understand", "remember", "understand", "apply", "analyze", "evaluate", "create"),
		})
	}
	return quizzes[:min(len(quizzes), limit)], atLeastOne(len(quizzes), "questions")
}

func parseFlashcards(answer string, limit int) ([]Flashcard, error) {
	type written struct {
		Front         string `json:"front"`
		Back          string `json:"back"`
		Hint          string `json:"hint"`
		ExamRelevance *Whole `json:"examRelevance"`
		KeyTakeaway   string `json:"keyTakeaway"`
	}
	found, err := items[written](answer)
	if err != nil {
		return nil, err
	}
	cards := []Flashcard{}
	for _, c := range found {
		card := Flashcard{Front: strings.TrimSpace(c.Front), Back: strings.TrimSpace(c.Back), Hint: strings.TrimSpace(c.Hint), ExamRelevance: 3, KeyTakeaway: strings.TrimSpace(c.KeyTakeaway)}
		if card.Front == "" || card.Back == "" {
			continue
		}
		if c.ExamRelevance != nil {
			card.ExamRelevance = max(1, min(5, int(*c.ExamRelevance)))
		}
		cards = append(cards, card)
	}
	return cards[:min(len(cards), limit)], atLeastOne(len(cards), "flashcards")
}

func parseMindMap(answer string) (MindMap, error) {
	var found MindMap
	start, end := strings.Index(answer, "{"), strings.LastIndex(answer, "}")
	if start < 0 || end < start {
		return found, errors.New("no JSON in the answer")
	}
	if err := json.Unmarshal([]byte(answer[start:end+1]), &found); err != nil {
		return found, err
	}
	found.Branches = slices.DeleteFunc(found.Branches, func(b Branch) bool { return strings.TrimSpace(b.Topic) == "" })
	for i := range found.Branches {
		if found.Branches[i].Subtopics == nil {
			found.Branches[i].Subtopics = []string{}
		}
	}
	if strings.TrimSpace(found.Central) == "" {
		return found, errors.New("the mind map has no centre")
	}
	return found, atLeastOne(len(found.Branches), "branches")
}

func parseNotes(answer string) (string, error) {
	text := strings.TrimSpace(answer)
	if strings.HasPrefix(text, "```") && strings.HasSuffix(text, "```") {
		if _, rest, ok := strings.Cut(text, "\n"); ok {
			text = strings.TrimSpace(strings.TrimSuffix(rest, "```"))
		}
	}
	if len(text) < 40 {
		return "", errors.New("the notes are empty")
	}
	return text, nil
}

func atLeastOne(count int, what string) error {
	if count == 0 {
		return fmt.Errorf("no usable %s", what)
	}
	return nil
}

func oneOf(value, fallback string, allowed ...string) string {
	if slices.Contains(allowed, value) {
		return value
	}
	return fallback
}

func clip(text string, limit int) string {
	runes := []rune(text)
	if len(runes) <= limit {
		return text
	}
	return string(runes[:limit])
}

func plural(count int, one, many string) string {
	if count == 1 {
		return "1 " + one
	}
	return fmt.Sprintf("%d %s", count, many)
}

func describe(generated json.RawMessage) []string {
	var content struct {
		Chapters   []json.RawMessage `json:"chapters"`
		Flashcards json.RawMessage   `json:"flashcards"`
		Quizzes    json.RawMessage   `json:"quizzes"`
		Notes      json.RawMessage   `json:"notes"`
		MindMaps   json.RawMessage   `json:"mindmaps"`
	}
	contents := []string{}
	if json.Unmarshal(generated, &content) != nil {
		return contents
	}
	if len(content.Chapters) > 0 {
		return append(contents, plural(len(content.Chapters), "chapter", "chapters"))
	}
	count := func(raw json.RawMessage, one, many string) {
		var list []json.RawMessage
		if json.Unmarshal(raw, &list) == nil && len(list) > 0 {
			contents = append(contents, plural(len(list), one, many))
		}
	}
	count(content.Flashcards, "flashcard", "flashcards")
	count(content.Quizzes, "question", "questions")
	if len(content.Notes) > 0 && string(content.Notes) != "null" {
		contents = append(contents, "notes")
	}
	if len(content.MindMaps) > 0 && string(content.MindMaps) != "null" {
		contents = append(contents, "mind map")
	}
	return contents
}
