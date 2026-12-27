package kits

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"log/slog"
	"net/http"
	"net/url"
	"path/filepath"
	"regexp"
	"slices"
	"strings"
	"sync"
	"time"

	"edbox/backend/internal/account"
	"edbox/backend/internal/ai"
	"edbox/backend/internal/jobs"
	"edbox/backend/internal/limit"
	"edbox/backend/internal/supabase"
	"edbox/backend/internal/web"
)

const (
	table      = "study_kit_content"
	jobLimit   = 15 * time.Minute
	atOnce     = 6
	uploadSize = 16 << 20
	moreCount  = 10
	adsPerDay  = 3
	sorry      = "Genie couldn’t finish that study kit. Try again."
)

var validID = regexp.MustCompile(`^[0-9a-fA-F]{8}(-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}$`)

type Service struct {
	db       *supabase.Client
	writer   ai.Writer
	limit    *limit.Limiter
	ads      *limit.Limiter
	jobs     *jobs.Queue
	patience time.Duration
}

func New(db *supabase.Client, writer ai.Writer, limiter, ads *limit.Limiter) *Service {
	return &Service{db: db, writer: writer, limit: limiter, ads: ads, jobs: jobs.New(), patience: 3 * time.Minute}
}

func NewAdLimit(url, token string) *limit.Limiter {
	return limit.New("ad-reward", url, token, adsPerDay, 24*time.Hour)
}

func (s *Service) Finish(ctx context.Context) { s.jobs.Finish(ctx) }

func (s *Service) Routes(mux *http.ServeMux) {
	mux.Handle("GET /api/study-kit/list", account.SignedIn(s.db, s.list))
	mux.Handle("GET /api/study-kit/{id}", web.Handler(s.show))
	mux.Handle("DELETE /api/study-kit/{id}", account.SignedIn(s.db, s.remove))
	mux.Handle("POST /api/study-kit/chapters", account.SignedIn(s.db, s.chapters))
	mux.Handle("POST /api/study-kit/generate", account.SignedIn(s.db, s.generate))
	mux.Handle("POST /api/study-kit/generate-more", account.SignedIn(s.db, s.generateMore))
	mux.Handle("POST /api/study-kit/explain", account.SignedIn(s.db, s.explain))
}

type Kit struct {
	ID        string          `json:"id"`
	Title     string          `json:"title"`
	Source    string          `json:"source_type"`
	FileName  *string         `json:"file_name,omitempty"`
	Types     []string        `json:"content_types"`
	Content   json.RawMessage `json:"generated_content,omitempty"`
	Contents  []string        `json:"contents,omitempty"`
	CreatedAt time.Time       `json:"created_at"`
	Material  *string         `json:"source_content,omitempty"`
}

func missing() error { return web.Fail(http.StatusNotFound, "We can’t find that study kit", nil) }

func (s *Service) list(w http.ResponseWriter, r *http.Request, user supabase.User) error {
	kits := []Kit{}
	query := url.Values{"user_id": {"eq." + user.ID}, "select": {"id,title,source_type,file_name,content_types,generated_content,created_at"}, "order": {"created_at.desc"}, "limit": {"200"}}
	if err := s.db.Rows(r.Context(), user, http.MethodGet, table, query, nil, &kits); err != nil {
		return web.Fail(http.StatusInternalServerError, "Could not load your study kits", err)
	}
	for i := range kits {
		kits[i].Contents, kits[i].Content = describe(kits[i].Content), nil
	}
	web.JSON(w, http.StatusOK, map[string]any{"studyKits": kits})
	return nil
}

func (s *Service) find(ctx context.Context, reader supabase.User, query url.Values) (Kit, error) {
	var kits []Kit
	if err := s.db.Rows(ctx, reader, http.MethodGet, table, query, nil, &kits); err != nil {
		return Kit{}, err
	}
	if len(kits) == 0 {
		return Kit{}, missing()
	}
	return kits[0], nil
}

func (s *Service) show(w http.ResponseWriter, r *http.Request) error {
	id := r.PathValue("id")
	if !validID.MatchString(id) {
		return missing()
	}
	kit, err := s.find(r.Context(), s.db.Trusted(supabase.User{}), url.Values{"id": {"eq." + id}, "select": {"id,title,source_type,content_types,generated_content,created_at"}})
	if err != nil {
		return err
	}
	web.JSON(w, http.StatusOK, map[string]any{"studyKit": kit})
	return nil
}

func (s *Service) remove(w http.ResponseWriter, r *http.Request, user supabase.User) error {
	id := r.PathValue("id")
	if !validID.MatchString(id) {
		return missing()
	}
	var gone []struct {
		ID string `json:"id"`
	}
	query := url.Values{"id": {"eq." + id}, "user_id": {"eq." + user.ID}, "select": {"id"}}
	if err := s.db.Rows(r.Context(), user, http.MethodDelete, table, query, map[string]any{}, &gone); err != nil {
		return web.Fail(http.StatusInternalServerError, "That study kit wasn’t deleted. Try again.", err)
	}
	if len(gone) == 0 {
		return missing()
	}
	web.JSON(w, http.StatusOK, map[string]bool{"success": true})
	return nil
}

func (s *Service) chapters(w http.ResponseWriter, r *http.Request, user supabase.User) error {
	var doc Document
	if err := json.NewDecoder(http.MaxBytesReader(w, r.Body, uploadSize)).Decode(&doc); err != nil {
		var tooBig *http.MaxBytesError
		if errors.As(err, &tooBig) {
			return web.Fail(http.StatusRequestEntityTooLarge, "That file is too big. Try one under 10 MB.", nil)
		}
		return web.Fail(http.StatusBadRequest, "That file didn’t arrive in one piece. Try again.", err)
	}
	if doc.Text == "" && doc.Data == "" {
		return web.Fail(http.StatusBadRequest, "Choose a file first", nil)
	}
	if err := account.Allow(r.Context(), s.limit, user); err != nil {
		return err
	}
	key := fmt.Sprintf("chapters:%s:%s:%d:%d", user.ID, doc.Name, len(doc.Text), len(doc.Data))
	s.jobs.Join(r.Context(), key, jobLimit, func(ctx context.Context, _ func(any)) (map[string]any, error) {
		text, err := s.read(ctx, doc)
		if err != nil {
			return nil, err
		}
		return map[string]any{"chapters": s.split(ctx, text, doc.Name)}, nil
	}).Stream(w, r, "Genie couldn’t read that file. Try again.")
	return nil
}

type order struct {
	Prompt   string    `json:"prompt"`
	Types    []string  `json:"contentTypes"`
	Count    int       `json:"itemCount"`
	Depth    string    `json:"notesDepth"`
	FileName string    `json:"fileName"`
	Chapters []Chapter `json:"chapters"`
}

func (s *Service) generate(w http.ResponseWriter, r *http.Request, user supabase.User) error {
	var o order
	if err := json.NewDecoder(http.MaxBytesReader(w, r.Body, uploadSize)).Decode(&o); err != nil {
		return web.Fail(http.StatusBadRequest, "That didn’t arrive in one piece. Try again.", err)
	}
	o.Prompt = clip(strings.TrimSpace(o.Prompt), 20000)
	o.Chapters = slices.DeleteFunc(o.Chapters, func(c Chapter) bool { return strings.TrimSpace(c.Text) == "" })
	o.Types = slices.DeleteFunc(o.Types, func(t string) bool { return !slices.Contains(contentTypes, t) })
	slices.Sort(o.Types)
	o.Types = slices.Compact(o.Types)
	o.Count = max(1, min(50, o.Count))
	if len(o.Types) == 0 {
		return web.Fail(http.StatusBadRequest, "Pick at least one thing to make", nil)
	}
	if o.Prompt == "" && len(o.Chapters) == 0 {
		return web.Fail(http.StatusBadRequest, "Type a topic or add a file first", nil)
	}
	if len(o.Chapters) > maxChapters {
		return web.Fail(http.StatusBadRequest, fmt.Sprintf("Choose up to %d chapters at a time", maxChapters), nil)
	}
	if err := account.Allow(r.Context(), s.limit, user); err != nil {
		return err
	}
	key := fmt.Sprintf("kit:%s:%s:%s:%d:%v:%d:%s", user.ID, o.Prompt, o.FileName, len(o.Chapters), o.Types, o.Count, o.Depth)
	s.jobs.Join(r.Context(), key, jobLimit, func(ctx context.Context, report func(any)) (map[string]any, error) {
		if err := account.Spend(ctx, s.db, user, account.StudyKit); err != nil {
			return nil, err
		}
		id, err := s.make(ctx, user, o, report)
		return map[string]any{"id": id}, err
	}).Stream(w, r, sorry)
	return nil
}

func (s *Service) make(ctx context.Context, user supabase.User, o order, report func(any)) (string, error) {
	sources := []source{{topic: o.Prompt}}
	var material strings.Builder
	if len(o.Chapters) > 0 {
		sources = nil
		for _, chapter := range o.Chapters {
			topic := chapter.Title
			if len(chapter.Objectives) > 0 {
				topic += "\nThey should be able to: " + strings.Join(chapter.Objectives, "; ")
			}
			sources = append(sources, source{topic: topic, material: chapter.Text, wish: o.Prompt})
			fmt.Fprintf(&material, "# %s\n%s\n\n", chapter.Title, clip(chapter.Text, 40000/len(o.Chapters)))
		}
	} else {
		material.WriteString(o.Prompt)
	}

	parts, err := s.write(ctx, sources, o, report)
	if err != nil {
		return "", err
	}
	types := slices.DeleteFunc(slices.Clone(o.Types), func(t string) bool {
		return !slices.ContainsFunc(parts, func(part map[string]any) bool { return part[t] != nil })
	})

	var content any = parts[0]
	if len(o.Chapters) > 1 {
		for i, chapter := range o.Chapters {
			parts[i]["id"], parts[i]["title"], parts[i]["summary"] = chapter.ID, chapter.Title, chapter.Summary
		}
		content = map[string]any{"chapters": parts}
	}
	row := map[string]any{
		"user_id": user.ID, "title": titleFor(o.Prompt, o.FileName), "source_type": "text", "source_content": material.String(),
		"content_types": types, "generated_content": content,
	}
	if o.FileName != "" {
		row["source_type"], row["file_name"] = "file", clip(o.FileName, 300)
	}
	var added []struct {
		ID string `json:"id"`
	}
	if err := s.db.Rows(ctx, s.db.Trusted(user), http.MethodPost, table, url.Values{"select": {"id"}}, row, &added); err != nil {
		return "", err
	}
	if len(added) == 0 {
		return "", errors.New("the kit was not saved")
	}
	return added[0].ID, nil
}

type task struct {
	part int
	name string
	run  func(ctx context.Context) (any, error)
}

type progress struct {
	Done  int      `json:"done"`
	Total int      `json:"total"`
	Ready []string `json:"ready"`
}

func (s *Service) write(ctx context.Context, sources []source, o order, report func(any)) ([]map[string]any, error) {
	var tasks []task
	for i, from := range sources {
		for _, kind := range o.Types {
			if kind != "notes" {
				tasks = append(tasks, task{i, kind, func(ctx context.Context) (any, error) { return s.one(ctx, kind, from, o.Count) }})
				continue
			}
			for _, note := range noteTypes {
				tasks = append(tasks, task{i, "notes/" + note, func(ctx context.Context) (any, error) { return s.note(ctx, from, prompt(note), o.Depth) }})
			}
		}
	}

	var mu sync.Mutex
	var wait sync.WaitGroup
	slots := make(chan struct{}, atOnce)
	parts := make([]map[string]any, len(sources))
	for i := range parts {
		parts[i] = map[string]any{}
	}
	state := progress{Total: len(tasks), Ready: []string{}}
	report(state)
	made := 0
	var lastErr error
	for _, t := range tasks {
		wait.Go(func() {
			slots <- struct{}{}
			defer func() { <-slots }()
			result, err := t.run(ctx)
			mu.Lock()
			defer mu.Unlock()
			state.Done++
			if err != nil {
				lastErr = err
				slog.Error("part of a study kit failed", "part", t.name, "error", err)
			} else {
				made++
				state.Ready = append(slices.Clone(state.Ready), t.name)
				if note, ok := strings.CutPrefix(t.name, "notes/"); ok {
					notes, _ := parts[t.part]["notes"].(map[string]any)
					if notes == nil {
						notes = map[string]any{}
						for _, name := range noteTypes {
							notes[name] = ""
						}
						parts[t.part]["notes"] = notes
					}
					notes[note] = result
				} else {
					parts[t.part][t.name] = result
				}
			}
			report(state)
		})
	}
	wait.Wait()
	if made == 0 {
		return nil, lastErr
	}
	return parts, nil
}

func (s *Service) one(ctx context.Context, kind string, from source, count int) (result any, err error) {
	request := ai.Request{System: voice, JSON: true, MaxTokens: 16000, Fast: true}
	switch kind {
	case "mindmaps":
		request.Prompt = from.prompt(prompt(kind))
	default:
		request.Prompt = from.prompt(counted(kind, count))
	}
	err = ai.Twice(ctx, s.writer, s.patience, request, nil, func(answer string) (err error) {
		switch kind {
		case "quizzes":
			result, err = parseQuizzes(answer, count)
		case "flashcards":
			result, err = parseFlashcards(answer, count)
		case "mindmaps":
			result, err = parseMindMap(answer)
		}
		return err
	})
	return result, err
}

func (s *Service) note(ctx context.Context, from source, ask, depth string) (text string, err error) {
	if how := depths[depth]; how != "" {
		ask += "\n" + how
	}
	request := ai.Request{System: voice, Prompt: from.prompt(ask), MaxTokens: 10000, Fast: true}
	err = ai.Twice(ctx, s.writer, s.patience, request, nil, func(answer string) (err error) {
		text, err = parseNotes(answer)
		return err
	})
	return text, err
}

func titleFor(topic, fileName string) string {
	name := strings.TrimSpace(strings.TrimSuffix(fileName, filepath.Ext(fileName)))
	for _, title := range []string{name, strings.TrimSpace(topic)} {
		if len([]rune(title)) >= 3 {
			return clip(title, 100)
		}
	}
	return "My study kit"
}

func (s *Service) generateMore(w http.ResponseWriter, r *http.Request, user supabase.User) error {
	var body struct {
		KitID string `json:"studyKitId"`
		Type  string `json:"contentType"`
		Wish  string `json:"notesSpecification"`
		Ad    bool   `json:"isAdReward"`
	}
	if err := web.Read(w, r, &body, false); err != nil {
		return web.Fail(http.StatusBadRequest, "That request isn’t valid", err)
	}
	body.Wish = clip(strings.TrimSpace(body.Wish), 2000)
	if !validID.MatchString(body.KitID) {
		return missing()
	}
	if !slices.Contains([]string{"quizzes", "flashcards", "notes"}, body.Type) {
		return web.Fail(http.StatusBadRequest, "Genie can’t make more of that", nil)
	}
	if body.Type == "notes" && body.Wish == "" {
		return web.Fail(http.StatusBadRequest, "Say what you’d like in your notes", nil)
	}
	kit, err := s.find(r.Context(), user, url.Values{"id": {"eq." + body.KitID}, "user_id": {"eq." + user.ID}, "select": {"id,title,source_type,content_types,generated_content,created_at,source_content"}})
	if err != nil {
		return err
	}
	if !account.IsPremium(r.Context(), s.db, user) {
		if !body.Ad {
			return web.Fail(http.StatusForbidden, "Go Premium or watch an ad to make more", nil)
		}
		if !s.ads.Allow(r.Context(), user.ID) {
			return web.Fail(http.StatusTooManyRequests, "You have used all your ad rewards for today", nil)
		}
	}
	if err := account.Allow(r.Context(), s.limit, user); err != nil {
		return err
	}
	s.jobs.Join(r.Context(), "more:"+user.ID+":"+kit.ID+":"+body.Type, jobLimit, func(ctx context.Context, _ func(any)) (map[string]any, error) {
		return s.addMore(ctx, user, kit, body.Type, body.Wish)
	}).Stream(w, r, "Genie couldn’t make more. Try again.")
	return nil
}

type fields = map[string]json.RawMessage

func (s *Service) addMore(ctx context.Context, user supabase.User, kit Kit, kind, wish string) (map[string]any, error) {
	content := fields{}
	if err := json.Unmarshal(kit.Content, &content); err != nil {
		return nil, err
	}
	var chapters []fields
	_ = json.Unmarshal(content["chapters"], &chapters)
	target := content
	if len(chapters) > 0 {
		last := chapters[len(chapters)-1]
		if string(last["id"]) != `"extra"` {
			last = fields{"id": json.RawMessage(`"extra"`), "title": json.RawMessage(`"Extra"`), "summary": json.RawMessage(`"More that you asked for"`)}
			chapters = append(chapters, last)
		}
		target = last
	}

	from := source{topic: kit.Title, wish: wish}
	if kit.Material != nil && len(*kit.Material) > 200 {
		from.material = *kit.Material
	}
	added, err := 1, error(nil)
	if kind == "notes" {
		err = s.moreNotes(ctx, from, target)
	} else {
		from.covered = covered(kind, append([]fields{content}, chapters...))
		added, err = s.moreItems(ctx, from, kind, target)
	}
	if err != nil {
		return nil, err
	}

	if len(chapters) > 0 {
		if content["chapters"], err = json.Marshal(chapters); err != nil {
			return nil, err
		}
	}
	types := kit.Types
	if !slices.Contains(types, kind) {
		types = append(types, kind)
	}
	query := url.Values{"id": {"eq." + kit.ID}, "user_id": {"eq." + user.ID}, "select": {"id"}}
	if err := s.db.Rows(ctx, s.db.Trusted(user), http.MethodPatch, table, query, map[string]any{"generated_content": content, "content_types": types}, nil); err != nil {
		return nil, err
	}
	return map[string]any{"added": added}, nil
}

func (s *Service) moreNotes(ctx context.Context, from source, target fields) error {
	text, err := s.note(ctx, from, "Write the notes they asked for, in Markdown with clear headings.", "")
	if err != nil {
		return err
	}
	notes := map[string]any{}
	if json.Unmarshal(target["notes"], &notes) != nil || notes == nil {
		var plain string
		_ = json.Unmarshal(target["notes"], &plain)
		notes = map[string]any{"deepExplanation": plain}
	}
	existing, _ := notes["deepExplanation"].(string)
	notes["deepExplanation"] = strings.TrimSpace(existing + "\n\n" + text)
	target["notes"], err = json.Marshal(notes)
	return err
}

func (s *Service) moreItems(ctx context.Context, from source, kind string, target fields) (int, error) {
	fresh, err := s.one(ctx, kind, from, moreCount)
	if err != nil {
		return 0, err
	}
	encoded, err := json.Marshal(fresh)
	if err != nil {
		return 0, err
	}
	var existing, items []json.RawMessage
	_ = json.Unmarshal(target[kind], &existing)
	if err := json.Unmarshal(encoded, &items); err != nil {
		return 0, err
	}
	target[kind], err = json.Marshal(append(existing, items...))
	return len(items), err
}

func covered(kind string, places []fields) string {
	var lines []string
	for _, place := range places {
		var existing []struct {
			Question string `json:"question"`
			Front    string `json:"front"`
		}
		_ = json.Unmarshal(place[kind], &existing)
		for _, item := range existing {
			if text := item.Question + item.Front; text != "" {
				lines = append(lines, "- "+clip(text, 160))
			}
		}
	}
	return strings.Join(lines[max(0, len(lines)-120):], "\n")
}

func (s *Service) explain(w http.ResponseWriter, r *http.Request, user supabase.User) error {
	var body struct {
		Text string `json:"text"`
	}
	_ = web.Read(w, r, &body, false)
	text := clip(strings.TrimSpace(body.Text), 2000)
	if text == "" {
		return web.Fail(http.StatusBadRequest, "Highlight something first", nil)
	}
	if err := account.Allow(r.Context(), s.limit, user); err != nil {
		return err
	}
	if err := account.Spend(r.Context(), s.db, user, account.GenieMessage); err != nil {
		return err
	}
	answer, err := s.writer.Write(r.Context(), ai.Request{System: explainSystem, Prompt: "They highlighted:\n<<<\n" + text + "\n>>>", MaxTokens: 3000, Fast: true}, nil)
	if err != nil {
		return web.Fail(http.StatusBadGateway, "Genie couldn’t explain that. Try again.", err)
	}
	web.JSON(w, http.StatusOK, map[string]string{"answer": strings.TrimSpace(answer)})
	return nil
}
