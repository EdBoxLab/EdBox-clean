package lessons

import (
	"encoding/json"
	"regexp"
	"strings"
)

type Progress struct {
	Title    string   `json:"title,omitempty"`
	Headings []string `json:"headings,omitempty"`
	Marks    int      `json:"marks,omitempty"`
}

var (
	titlePattern   = regexp.MustCompile(`"title"\s*:\s*("(?:[^"\\]|\\.)*")`)
	headingPattern = regexp.MustCompile(`"heading"\s*:\s*("(?:[^"\\]|\\.)*")`)
)

func readProgress(soFar string) Progress {
	var progress Progress
	if match := titlePattern.FindStringSubmatch(soFar); match != nil {
		_ = json.Unmarshal([]byte(match[1]), &progress.Title)
	}
	for _, match := range headingPattern.FindAllStringSubmatch(soFar, 5) {
		var heading string
		if json.Unmarshal([]byte(match[1]), &heading) == nil {
			progress.Headings = append(progress.Headings, heading)
		}
	}
	progress.Marks = strings.Count(soFar, `"kind"`)
	return progress
}

func (p Progress) same(other Progress) bool {
	return p.Title == other.Title && len(p.Headings) == len(other.Headings) && p.Marks == other.Marks
}
