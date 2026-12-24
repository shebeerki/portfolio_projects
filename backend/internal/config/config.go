// Package config reads settings from the environment.
package config

import (
	"errors"
	"fmt"
	"os"
	"strings"
)

type Config struct {
	Addr           string
	DatabaseURL    string
	AdminPassword  string
	SessionSecret  string
	SiteURL        string // public origin, e.g. https://example.com; used in link previews
	WebDir         string // built frontend; empty in development, where Vite serves it
	UploadDir      string
	TrustedProxies []string
	Seed           bool
}

// Secure reports whether the site runs on HTTPS, which turns on Secure cookies.
func (c Config) Secure() bool { return strings.HasPrefix(c.SiteURL, "https://") }

func Load() (Config, error) {
	c := Config{
		Addr:          env("ADDR", ":8080"),
		DatabaseURL:   os.Getenv("DATABASE_URL"),
		AdminPassword: os.Getenv("ADMIN_PASSWORD"),
		SessionSecret: os.Getenv("SESSION_SECRET"),
		SiteURL:       strings.TrimRight(env("SITE_URL", "http://localhost:8080"), "/"),
		WebDir:        os.Getenv("WEB_DIR"),
		UploadDir:     env("UPLOAD_DIR", "./uploads"),
		Seed:          env("SEED", "true") == "true",
	}
	if v := os.Getenv("TRUSTED_PROXIES"); v != "" {
		c.TrustedProxies = strings.Split(v, ",")
	}

	var errs []error
	if c.DatabaseURL == "" {
		errs = append(errs, errors.New("DATABASE_URL is required"))
	}
	if len(c.AdminPassword) < 12 {
		errs = append(errs, errors.New("ADMIN_PASSWORD must be at least 12 characters"))
	}
	if len(c.SessionSecret) < 32 {
		errs = append(errs, errors.New("SESSION_SECRET must be at least 32 characters"))
	}
	if err := errors.Join(errs...); err != nil {
		return Config{}, fmt.Errorf("invalid settings:\n%w", err)
	}
	return c, nil
}

func env(key, fallback string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return fallback
}
