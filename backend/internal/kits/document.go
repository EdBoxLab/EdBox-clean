package kits

import (
	"archive/zip"
	"bytes"
	"context"
	"encoding/base64"
	"encoding/xml"
	"errors"
	"fmt"
	"io"
	"net/http"
	"path"
	"slices"
	"strconv"
	"strings"
	"unicode/utf8"

	"edbox/backend/internal/ai"
	"edbox/backend/internal/web"
)

const (
	maxUnzipped = 64 << 20
	maxText     = 1_500_000
)

type Document struct {
	Name string `json:"fileName"`
	MIME string `json:"fileType"`
	Text string `json:"text"`
	Data string `json:"fileContent"`
}

var errUnreadable = web.Fail(http.StatusUnprocessableEntity, "We couldn’t read any words in that file. Try a PDF, Word, PowerPoint or text file.", nil)

func (s *Service) read(ctx context.Context, doc Document) (string, error) {
	if text := tidy(doc.Text); text != "" {
		return text, nil
	}
	data := doc.Data
	if strings.HasPrefix(data, "data:") {
		_, data, _ = strings.Cut(data, ",")
	}
	raw, err := base64.StdEncoding.DecodeString(data)
	if err != nil || len(raw) == 0 {
		return "", errUnreadable
	}

	var text string
	switch kind := http.DetectContentType(raw); {
	case kind == "application/pdf" || kind == "image/png" || kind == "image/jpeg" || kind == "image/webp":
		text, err = s.transcribe(ctx, ai.File{MIME: kind, Data: base64.StdEncoding.EncodeToString(raw)})
		if err != nil {
			return "", err
		}
	case kind == "application/zip":
		text, err = readOffice(raw)
	case utf8.Valid(raw):
		text = string(raw)
	}
	if err != nil {
		return "", web.Fail(errUnreadable.Status, errUnreadable.Message, err)
	}
	if text = tidy(text); text == "" {
		return "", errUnreadable
	}
	return text, nil
}

func (s *Service) transcribe(ctx context.Context, file ai.File) (string, error) {
	request := ai.Request{System: readSystem, Prompt: "Write out everything in this file.", Files: []ai.File{file}, MaxTokens: 60000, Fast: true}
	var text string
	err := ai.Twice(ctx, s.writer, s.patience, request, nil, func(answer string) error {
		text = answer
		return nil
	})
	return text, err
}

func tidy(text string) string {
	text = strings.ToValidUTF8(strings.ReplaceAll(text, "\r\n", "\n"), "")
	text = strings.Map(func(r rune) rune {
		if r < ' ' && r != '\n' && r != '\t' || r == '\u007f' {
			return -1
		}
		return r
	}, text)
	return strings.TrimSpace(clip(text, maxText))
}

func readOffice(raw []byte) (string, error) {
	archive, err := zip.NewReader(bytes.NewReader(raw), int64(len(raw)))
	if err != nil {
		return "", err
	}
	var parts []*zip.File
	for _, file := range archive.File {
		inSlides, _ := path.Match("ppt/slides/slide*.xml", file.Name)
		if file.Name == "word/document.xml" || file.Name == "xl/sharedStrings.xml" || inSlides {
			parts = append(parts, file)
		}
	}
	if len(parts) == 0 {
		return "", errors.New("not a Word, PowerPoint or Excel file")
	}
	slices.SortFunc(parts, func(a, b *zip.File) int { return slideNumber(a.Name) - slideNumber(b.Name) })

	var text strings.Builder
	budget := int64(maxUnzipped)
	for _, part := range parts {
		reader, err := part.Open()
		if err != nil {
			return "", err
		}
		limited := &io.LimitedReader{R: reader, N: budget}
		err = readXML(limited, &text)
		reader.Close()
		budget = limited.N
		if budget <= 0 {
			return "", errors.New("the file is too big once opened")
		}
		if err != nil {
			return "", fmt.Errorf("%s: %w", part.Name, err)
		}
		text.WriteString("\n\n")
	}
	return text.String(), nil
}

func slideNumber(name string) int {
	number, _ := strconv.Atoi(strings.TrimSuffix(strings.TrimPrefix(path.Base(name), "slide"), ".xml"))
	return number
}

func readXML(source io.Reader, text *strings.Builder) error {
	decoder := xml.NewDecoder(source)
	inText := false
	for {
		token, err := decoder.Token()
		if err == io.EOF {
			return nil
		}
		if err != nil {
			return err
		}
		switch token := token.(type) {
		case xml.StartElement:
			switch token.Name.Local {
			case "t":
				inText = true
			case "tab":
				text.WriteString("\t")
			case "br":
				text.WriteString("\n")
			}
		case xml.EndElement:
			switch token.Name.Local {
			case "t":
				inText = false
			case "p", "si":
				text.WriteString("\n\n")
			}
		case xml.CharData:
			if inText {
				text.Write(token)
			}
		}
	}
}
