package config

import (
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"strings"
)

type Config struct {
	Addr         string
	AppURL       string
	SupabaseURL  string
	AnonKey      string
	ServiceKey   string
	GeminiKeys   []string
	GeminiModel  string
	GeminiFast   string
	GroqKeys     []string
	RedisURL     string
	RedisToken   string
	LocalAI      bool
	LocalCommand []string
	LocalAIModel string
}

func Load() (Config, error) {
	c := Config{
		Addr:         ":" + either(os.Getenv("PORT"), "8787"),
		AppURL:       strings.TrimRight(either(os.Getenv("NEXT_PUBLIC_APP_URL"), "http://localhost:3000"), "/"),
		SupabaseURL:  strings.TrimRight(os.Getenv("NEXT_PUBLIC_SUPABASE_URL"), "/"),
		AnonKey:      os.Getenv("NEXT_PUBLIC_SUPABASE_ANON_KEY"),
		ServiceKey:   os.Getenv("SUPABASE_SERVICE_ROLE_KEY"),
		GeminiKeys:   numbered("GEMINI_API_KEY", 15),
		GeminiModel:  either(os.Getenv("GEMINI_MODEL"), "gemini-3.1-pro-preview"),
		GeminiFast:   either(os.Getenv("GEMINI_FAST_MODEL"), "gemini-3.1-flash-lite-preview"),
		GroqKeys:     numbered("GROQ_API_KEY", 38),
		RedisURL:     strings.TrimRight(os.Getenv("UPSTASH_REDIS_REST_URL"), "/"),
		RedisToken:   os.Getenv("UPSTASH_REDIS_REST_TOKEN"),
		LocalAI:      os.Getenv("LOCAL_AI") != "" && os.Getenv("APP_ENV") == "development",
		LocalAIModel: either(os.Getenv("LOCAL_AI_MODEL"), "sonnet"),
	}
	if c.LocalAI {
		c.Addr = "127.0.0.1" + c.Addr
	}
	if c.LocalAI && os.Getenv("LOCAL_AI") == "command" {
		if err := json.Unmarshal([]byte(os.Getenv("LOCAL_AI_COMMAND")), &c.LocalCommand); err != nil || len(c.LocalCommand) == 0 {
			return c, errors.New("LOCAL_AI_COMMAND must be a JSON list, such as [\"codex\",\"exec\",\"-\"]")
		}
	}
	if c.SupabaseURL == "" || c.AnonKey == "" || c.ServiceKey == "" {
		return c, errors.New("set NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY")
	}
	if !c.LocalAI && len(c.GeminiKeys)+len(c.GroqKeys) == 0 {
		return c, errors.New("set at least one GEMINI_API_KEY or GROQ_API_KEY")
	}
	return c, nil
}

func either(value, fallback string) string {
	if value != "" {
		return value
	}
	return fallback
}

func numbered(name string, count int) []string {
	names := []string{name}
	for i := 1; i <= count; i++ {
		names = append(names, fmt.Sprintf("%s_%d", name, i))
	}
	var keys []string
	for _, name := range names {
		if key := strings.TrimSpace(os.Getenv(name)); key != "" {
			keys = append(keys, key)
		}
	}
	return keys
}
