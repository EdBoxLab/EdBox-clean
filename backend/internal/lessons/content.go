package lessons

import (
	"encoding/json"
	"errors"
	"fmt"
	"math"
	"regexp"
	"strconv"
	"strings"
	"unicode/utf8"
)

const (
	canvasWidth  = 1000
	canvasHeight = 760
)

type Number float64

func (n *Number) UnmarshalJSON(data []byte) error {
	value, err := strconv.ParseFloat(strings.Trim(string(data), `" `), 64)
	if err != nil || math.IsNaN(value) || math.IsInf(value, 0) {
		return errors.New("not a number")
	}
	*n = Number(value)
	return nil
}

func (n Number) within(low, high float64) Number {
	return Number(max(low, min(high, float64(n))))
}

type Step struct {
	Heading string `json:"heading"`
	Body    string `json:"body"`
	Simpler string `json:"simpler"`
}

type Option struct {
	Text    string `json:"text"`
	Reply   string `json:"reply"`
	Correct bool   `json:"correct"`
}

type Quiz struct {
	Question string   `json:"question"`
	Options  []Option `json:"options"`
}

type Story struct {
	Title      string   `json:"title"`
	Paragraphs []string `json:"paragraphs"`
}

type Mark struct {
	Step   Number     `json:"step"`
	Kind   string     `json:"kind"`
	Points [][]Number `json:"points,omitempty"`
	X      *Number    `json:"x,omitempty"`
	Y      *Number    `json:"y,omitempty"`
	RX     *Number    `json:"rx,omitempty"`
	RY     *Number    `json:"ry,omitempty"`
	Fill   string     `json:"fill,omitempty"`
	Sharp  bool       `json:"sharp,omitempty"`
	Bold   bool       `json:"bold,omitempty"`
}

type Label struct {
	Step Number `json:"step"`
	Text string `json:"text"`
	X    Number `json:"x"`
	Y    Number `json:"y"`
}

type Drawing struct {
	Marks  lenient[Mark]  `json:"marks"`
	Labels lenient[Label] `json:"labels"`
}

type Content struct {
	Subject string  `json:"subject"`
	Title   string  `json:"title"`
	Steps   []Step  `json:"steps"`
	Quiz    Quiz    `json:"quiz"`
	Story   Story   `json:"story"`
	Drawing Drawing `json:"drawing"`
	Play    string  `json:"play,omitempty"`
}

type lenient[T any] []T

func (l *lenient[T]) UnmarshalJSON(data []byte) error {
	var items []json.RawMessage
	if err := json.Unmarshal(data, &items); err != nil {
		return err
	}
	kept := make([]T, 0, len(items))
	for _, item := range items {
		var value T
		if json.Unmarshal(item, &value) == nil {
			kept = append(kept, value)
		}
	}
	*l = kept
	return nil
}

var colour = regexp.MustCompile(`^#[0-9a-fA-F]{6}$`)

func ParseContent(answer string) (Content, error) {
	var content Content
	if err := json.Unmarshal([]byte(onlyJSON(answer)), &content); err != nil {
		return content, fmt.Errorf("not valid JSON: %w", err)
	}
	return content, content.tidy()
}

func onlyJSON(text string) string {
	start, end := strings.Index(text, "{"), strings.LastIndex(text, "}")
	if start < 0 || end < start {
		return text
	}
	return text[start : end+1]
}

func (c *Content) tidy() error {
	var missing []string
	text := func(name string, value *string, limit int) {
		*value = clip(strings.TrimSpace(*value), limit)
		if *value == "" {
			missing = append(missing, name)
		}
	}

	c.Play = ""
	text("subject", &c.Subject, 24)
	text("title", &c.Title, 80)
	if len(c.Steps) < 3 {
		return fmt.Errorf("only %d steps", len(c.Steps))
	}
	c.Steps = c.Steps[:min(len(c.Steps), 5)]
	for i := range c.Steps {
		text("step heading", &c.Steps[i].Heading, 90)
		text("step body", &c.Steps[i].Body, 420)
		text("step simpler", &c.Steps[i].Simpler, 260)
	}

	text("quiz question", &c.Quiz.Question, 240)
	correct := 0
	for i := range c.Quiz.Options {
		text("option", &c.Quiz.Options[i].Text, 120)
		text("reply", &c.Quiz.Options[i].Reply, 260)
		if c.Quiz.Options[i].Correct {
			correct++
		}
	}
	if len(c.Quiz.Options) < 2 || len(c.Quiz.Options) > 4 || correct != 1 {
		return fmt.Errorf("quiz has %d options and %d correct answers", len(c.Quiz.Options), correct)
	}

	text("story title", &c.Story.Title, 90)
	if len(c.Story.Paragraphs) < 2 {
		return errors.New("story is too short")
	}
	c.Story.Paragraphs = c.Story.Paragraphs[:min(len(c.Story.Paragraphs), 5)]
	for i := range c.Story.Paragraphs {
		text("story paragraph", &c.Story.Paragraphs[i], 500)
	}
	if len(missing) > 0 {
		return fmt.Errorf("missing %s", strings.Join(missing, ", "))
	}

	last := float64(len(c.Steps) - 1)
	marks := make(lenient[Mark], 0, len(c.Drawing.Marks))
	for _, mark := range c.Drawing.Marks {
		if mark.tidy(last) && len(marks) < 90 {
			marks = append(marks, mark)
		}
	}
	c.Drawing.Marks = marks
	if len(marks) < 6 {
		return fmt.Errorf("drawing has only %d usable marks", len(marks))
	}
	labels := make(lenient[Label], 0, len(c.Drawing.Labels))
	for _, label := range c.Drawing.Labels {
		label.Text = clip(strings.TrimSpace(label.Text), 44)
		label.Step = step(label.Step, last)
		label.X, label.Y = across(label.X), down(label.Y)
		if label.Text != "" && len(labels) < 16 {
			labels = append(labels, label)
		}
	}
	c.Drawing.Labels = labels
	return nil
}

func (m *Mark) tidy(last float64) bool {
	m.Step = step(m.Step, last)
	if !colour.MatchString(m.Fill) {
		m.Fill = ""
	}
	if m.Kind == "ellipse" {
		if m.X == nil || m.Y == nil || m.RX == nil {
			return false
		}
		if m.RY == nil {
			m.RY = m.RX
		}
		x, y, rx, ry := across(*m.X), down(*m.Y), m.RX.within(2, 600), m.RY.within(2, 600)
		m.X, m.Y, m.RX, m.RY, m.Points = &x, &y, &rx, &ry, nil
		return true
	}
	least, known := map[string]int{"line": 2, "arrow": 2, "shape": 3}[m.Kind]
	if !known || len(m.Points) < least || len(m.Points) > 60 {
		return false
	}
	for i, point := range m.Points {
		if len(point) != 2 {
			return false
		}
		m.Points[i] = []Number{across(point[0]), down(point[1])}
	}
	m.X, m.Y, m.RX, m.RY = nil, nil, nil, nil
	return true
}

func across(n Number) Number { return n.within(-40, canvasWidth+40) }
func down(n Number) Number   { return n.within(-40, canvasHeight+40) }
func step(n Number, last float64) Number {
	return Number(math.Trunc(float64(n.within(0, last))))
}

func clip(text string, limit int) string {
	if utf8.RuneCountInString(text) <= limit {
		return text
	}
	return string([]rune(text)[:limit])
}
