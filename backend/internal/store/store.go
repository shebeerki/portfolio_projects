// Package store is the only code that talks to PostgreSQL.
package store

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io/fs"
	"path"
	"sort"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgxpool"
)

var (
	ErrNotFound  = errors.New("not found")
	ErrSlugTaken = errors.New("slug already used")
)

type Store struct{ pool *pgxpool.Pool }

func Open(ctx context.Context, url string) (*Store, error) {
	pool, err := pgxpool.New(ctx, url)
	if err != nil {
		return nil, err
	}
	if err := pool.Ping(ctx); err != nil {
		pool.Close()
		return nil, fmt.Errorf("connect to PostgreSQL: %w", err)
	}
	return &Store{pool}, nil
}

func (s *Store) Close()                         { s.pool.Close() }
func (s *Store) Ping(ctx context.Context) error { return s.pool.Ping(ctx) }

// Migrate applies the .sql files that have not run yet, in name order. The advisory lock
// keeps two servers starting together from applying the same file twice.
func (s *Store) Migrate(ctx context.Context, files fs.FS) error {
	names, err := fs.Glob(files, "*.sql")
	if err != nil {
		return err
	}
	sort.Strings(names)
	return pgx.BeginFunc(ctx, s.pool, func(tx pgx.Tx) error {
		if _, err := tx.Exec(ctx, `SELECT pg_advisory_xact_lock(727274)`); err != nil {
			return err
		}
		if _, err := tx.Exec(ctx, `CREATE TABLE IF NOT EXISTS schema_migrations (
			name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())`); err != nil {
			return err
		}
		for _, name := range names {
			var done bool
			if err := tx.QueryRow(ctx, `SELECT EXISTS (SELECT FROM schema_migrations WHERE name = $1)`, name).Scan(&done); err != nil {
				return err
			}
			if done {
				continue
			}
			sql, err := fs.ReadFile(files, name)
			if err != nil {
				return err
			}
			if _, err := tx.Exec(ctx, string(sql)); err != nil {
				return fmt.Errorf("migration %s: %w", name, err)
			}
			if _, err := tx.Exec(ctx, `INSERT INTO schema_migrations (name) VALUES ($1)`, name); err != nil {
				return err
			}
		}
		return nil
	})
}

// Seed loads profile.json and the project files, but only into a database with no profile,
// so content you delete later does not come back on restart.
func (s *Store) Seed(ctx context.Context, files fs.FS) (bool, error) {
	var exists bool
	if err := s.pool.QueryRow(ctx, `SELECT EXISTS (SELECT FROM profile)`).Scan(&exists); err != nil || exists {
		return false, err
	}
	names, err := fs.Glob(files, "*.json")
	if err != nil {
		return false, err
	}
	err = pgx.BeginFunc(ctx, s.pool, func(tx pgx.Tx) error {
		for _, name := range names {
			raw, err := fs.ReadFile(files, name)
			if err != nil {
				return err
			}
			if path.Base(name) == "profile.json" {
				var p Profile
				if err := json.Unmarshal(raw, &p); err != nil {
					return fmt.Errorf("%s: %w", name, err)
				}
				if err := saveProfile(ctx, tx, &p); err != nil {
					return fmt.Errorf("%s: %w", name, err)
				}
				continue
			}
			var p Project
			if err := json.Unmarshal(raw, &p); err != nil {
				return fmt.Errorf("%s: %w", name, err)
			}
			if err := saveProject(ctx, tx, &p); err != nil {
				return fmt.Errorf("%s: %w", name, err)
			}
		}
		return nil
	})
	return err == nil, err
}

func (s *Store) Profile(ctx context.Context) (Profile, error) {
	rows, _ := s.pool.Query(ctx, `SELECT name, headline, intro, about, location, email, available, resume_url, links, photo, roles, experience, certificates FROM profile`)
	p, err := pgx.CollectExactlyOneRow(rows, pgx.RowToStructByName[Profile])
	return p, notFound(err)
}

func (s *Store) SaveProfile(ctx context.Context, p *Profile) error {
	return pgx.BeginFunc(ctx, s.pool, func(tx pgx.Tx) error { return saveProfile(ctx, tx, p) })
}

func saveProfile(ctx context.Context, tx pgx.Tx, p *Profile) error {
	if err := p.Validate(); err != nil {
		return err
	}
	_, err := tx.Exec(ctx, `
		INSERT INTO profile (id, name, headline, intro, about, location, email, available, resume_url, links, photo, roles, experience, certificates)
		VALUES (1, $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
		ON CONFLICT (id) DO UPDATE SET name = $1, headline = $2, intro = $3, about = $4, location = $5,
			email = $6, available = $7, resume_url = $8, links = $9, photo = $10, roles = $11,
			experience = $12, certificates = $13, updated_at = now()`,
		p.Name, p.Headline, p.Intro, p.About, p.Location, p.Email, p.Available, p.ResumeURL, orEmpty(p.Links),
		p.Photo, p.Roles, orEmpty(p.Experience), orEmpty(p.Certificates))
	return err
}

func (s *Store) AddMessage(ctx context.Context, m *Message) error {
	if err := m.Validate(); err != nil {
		return err
	}
	_, err := s.pool.Exec(ctx, `INSERT INTO messages (name, email, subject, body) VALUES ($1, $2, $3, $4)`, m.Name, m.Email, m.Subject, m.Body)
	return err
}

func (s *Store) Messages(ctx context.Context) ([]Message, error) {
	rows, _ := s.pool.Query(ctx, `SELECT id, name, email, subject, body, read, created_at FROM messages ORDER BY created_at DESC LIMIT 200`)
	return pgx.CollectRows(rows, pgx.RowToStructByName[Message])
}

func (s *Store) MarkMessage(ctx context.Context, id int64, read bool) error {
	return affected(s.pool.Exec(ctx, `UPDATE messages SET read = $2 WHERE id = $1`, id, read))
}

func (s *Store) DeleteMessage(ctx context.Context, id int64) error {
	return affected(s.pool.Exec(ctx, `DELETE FROM messages WHERE id = $1`, id))
}

func affected(tag pgconn.CommandTag, err error) error {
	if err == nil && tag.RowsAffected() == 0 {
		return ErrNotFound
	}
	return err
}

func notFound(err error) error {
	if errors.Is(err, pgx.ErrNoRows) {
		return ErrNotFound
	}
	return err
}

// orEmpty stores and returns [] rather than null.
func orEmpty[T any](s []T) []T {
	if s == nil {
		return []T{}
	}
	return s
}
