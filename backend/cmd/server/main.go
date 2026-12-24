package main

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"portfolio/internal/api"
	"portfolio/internal/config"
	"portfolio/internal/store"
	"portfolio/migrations"
	"portfolio/seed"
)

func main() {
	// "server healthcheck" lets the container check itself without curl in the image.
	if len(os.Args) > 1 && os.Args[1] == "healthcheck" {
		client := http.Client{Timeout: 3 * time.Second}
		res, err := client.Get("http://127.0.0.1:8080/api/health")
		if err != nil || res.StatusCode != http.StatusOK {
			os.Exit(1)
		}
		return
	}
	command := ""
	if len(os.Args) > 1 {
		command = os.Args[1]
	}
	if err := run(command); err != nil {
		slog.Error("server stopped", "err", err)
		os.Exit(1)
	}
}

// run starts the site. "demo" and "demo-remove" change the test content and exit instead.
func run(command string) error {
	if command != "" && command != "demo" && command != "demo-remove" {
		return fmt.Errorf("unknown command %q; use demo, demo-remove or healthcheck", command)
	}
	cfg, err := config.Load()
	if err != nil {
		return err
	}
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()

	st, err := store.Open(ctx, cfg.DatabaseURL)
	if err != nil {
		return err
	}
	defer st.Close()
	if err := st.Migrate(ctx, migrations.FS); err != nil {
		return err
	}
	if cfg.Seed {
		loaded, err := st.Seed(ctx, seed.FS)
		if err != nil {
			return err
		}
		if loaded {
			slog.Info("loaded starter content into the empty database")
		}
	}
	switch command {
	case "demo":
		n, err := st.AddDemo(ctx)
		if err == nil {
			slog.Info("added test content", "projects", n.Projects, "messages", n.Messages)
		}
		return err
	case "demo-remove":
		n, err := st.RemoveDemo(ctx)
		if err == nil {
			slog.Info("removed test content", "projects", n.Projects, "messages", n.Messages)
		}
		return err
	}

	handler, err := api.New(cfg, st)
	if err != nil {
		return err
	}
	srv := &http.Server{
		Addr: cfg.Addr, Handler: handler,
		ReadHeaderTimeout: 5 * time.Second, ReadTimeout: 60 * time.Second,
		WriteTimeout: 60 * time.Second, IdleTimeout: 2 * time.Minute,
	}
	done := make(chan error, 1)
	go func() { done <- srv.ListenAndServe() }()
	slog.Info("listening", "addr", cfg.Addr, "site", cfg.SiteURL)

	select {
	case err := <-done:
		if !errors.Is(err, http.ErrServerClosed) {
			return err
		}
		return nil
	case <-ctx.Done():
		shutdown, cancel := context.WithTimeout(context.Background(), 10*time.Second)
		defer cancel()
		return srv.Shutdown(shutdown)
	}
}
