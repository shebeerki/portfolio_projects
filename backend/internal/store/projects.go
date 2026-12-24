package store

import (
	"context"
	"errors"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
)

// Projects lists cards, featured first. Drafts are included only for the admin.
func (s *Store) Projects(ctx context.Context, drafts bool) ([]Summary, error) {
	rows, _ := s.pool.Query(ctx, `
		SELECT p.id, p.slug, p.name, p.tagline, p.category, p.status, p.accent, p.timeline,
		       p.featured, p.published, p.sort_order,
		       coalesce(c.url, '') AS cover, coalesce(c.alt, '') AS cover_alt,
		       ARRAY(SELECT t.name FROM project_technologies pt JOIN technologies t ON t.id = pt.technology_id
		             WHERE pt.project_id = p.id ORDER BY pt.position) AS tech
		FROM projects p
		LEFT JOIN LATERAL (
			SELECT url, alt FROM screenshots WHERE project_id = p.id
			ORDER BY (device = 'desktop') DESC, position LIMIT 1
		) c ON true
		WHERE p.published OR $1
		ORDER BY p.featured DESC, p.sort_order, p.id`, drafts)
	return pgx.CollectRows(rows, pgx.RowToStructByName[Summary])
}

// Toolbox lists every technology used by a published project, with those projects.
type ToolboxItem struct {
	Name     string   `json:"name" db:"name"`
	Category string   `json:"category" db:"category"`
	Projects []string `json:"projects" db:"projects"`
}

func (s *Store) Toolbox(ctx context.Context) ([]ToolboxItem, error) {
	rows, _ := s.pool.Query(ctx, `
		SELECT t.name, t.category, array_agg(p.slug ORDER BY p.sort_order, p.id) AS projects
		FROM technologies t
		JOIN project_technologies pt ON pt.technology_id = t.id
		JOIN projects p ON p.id = pt.project_id AND p.published
		GROUP BY t.id
		ORDER BY t.category, count(*) DESC, lower(t.name)`)
	return pgx.CollectRows(rows, pgx.RowToStructByName[ToolboxItem])
}

func (s *Store) ProjectBySlug(ctx context.Context, slug string) (*Project, error) {
	return s.project(ctx, `slug = $1 AND published`, slug)
}

func (s *Store) ProjectByID(ctx context.Context, id int64) (*Project, error) {
	return s.project(ctx, `id = $1`, id)
}

func (s *Store) project(ctx context.Context, where string, arg any) (*Project, error) {
	var p Project
	// One snapshot, so a save in the middle can't mix two versions of a project.
	err := pgx.BeginTxFunc(ctx, s.pool, pgx.TxOptions{IsoLevel: pgx.RepeatableRead, AccessMode: pgx.ReadOnly}, func(tx pgx.Tx) error {
		rows, _ := tx.Query(ctx, `
			SELECT id, slug, name, tagline, category, status, accent, role, team, timeline, repo_url, live_url,
			       description, problem, solution, limitations, roadmap, featured, published, sort_order, updated_at
			FROM projects WHERE `+where, arg)
		var err error
		if p, err = pgx.CollectExactlyOneRow(rows, pgx.RowToStructByName[Project]); err != nil {
			return notFound(err)
		}
		return errors.Join(
			children(ctx, tx, &p.Tech, p.ID, `SELECT t.name, t.category, pt.purpose FROM project_technologies pt
				JOIN technologies t ON t.id = pt.technology_id WHERE pt.project_id = $1 ORDER BY pt.position`),
			children(ctx, tx, &p.Highlights, p.ID, `SELECT value, label FROM highlights WHERE project_id = $1 ORDER BY position`),
			children(ctx, tx, &p.Features, p.ID, `SELECT title, description FROM features WHERE project_id = $1 ORDER BY position`),
			children(ctx, tx, &p.UseCases, p.ID, `SELECT title, actor, description FROM use_cases WHERE project_id = $1 ORDER BY position`),
			children(ctx, tx, &p.Screenshots, p.ID, `SELECT url, alt, caption, device FROM screenshots WHERE project_id = $1 ORDER BY position`),
			children(ctx, tx, &p.Decisions, p.ID, `SELECT title, context, choice, alternatives, tradeoff FROM decisions WHERE project_id = $1 ORDER BY position`),
			children(ctx, tx, &p.Challenges, p.ID, `SELECT title, problem, solution FROM challenges WHERE project_id = $1 ORDER BY position`),
			children(ctx, tx, &p.Workflows, p.ID, `SELECT title, description, nodes, edges FROM workflows WHERE project_id = $1 ORDER BY position`),
		)
	})
	if err != nil {
		return nil, err
	}
	return &p, nil
}

func children[T any](ctx context.Context, tx pgx.Tx, dst *[]T, id int64, sql string) error {
	rows, _ := tx.Query(ctx, sql, id)
	list, err := pgx.CollectRows(rows, pgx.RowToStructByName[T])
	*dst = orEmpty(list)
	return err
}

// SaveProject inserts when p.ID is 0 and otherwise replaces the project and all its parts.
func (s *Store) SaveProject(ctx context.Context, p *Project) error {
	return pgx.BeginFunc(ctx, s.pool, func(tx pgx.Tx) error { return saveProject(ctx, tx, p) })
}

func saveProject(ctx context.Context, tx pgx.Tx, p *Project) error {
	if err := p.Validate(); err != nil {
		return err
	}
	args := []any{p.Slug, p.Name, p.Tagline, p.Category, p.Status, p.Accent, p.Role, p.Team, p.Timeline,
		p.RepoURL, p.LiveURL, p.Description, p.Problem, p.Solution, orEmpty(p.Limitations), orEmpty(p.Roadmap),
		p.Featured, p.Published, p.SortOrder}

	var err error
	if p.ID == 0 {
		err = tx.QueryRow(ctx, `
			INSERT INTO projects (slug, name, tagline, category, status, accent, role, team, timeline, repo_url,
				live_url, description, problem, solution, limitations, roadmap, featured, published, sort_order)
			VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19)
			RETURNING id`, args...).Scan(&p.ID)
	} else {
		err = tx.QueryRow(ctx, `
			UPDATE projects SET slug=$1, name=$2, tagline=$3, category=$4, status=$5, accent=$6, role=$7, team=$8,
				timeline=$9, repo_url=$10, live_url=$11, description=$12, problem=$13, solution=$14, limitations=$15,
				roadmap=$16, featured=$17, published=$18, sort_order=$19, updated_at=now()
			WHERE id=$20 RETURNING id`, append(args, p.ID)...).Scan(&p.ID)
	}
	var pg *pgconn.PgError
	if errors.As(err, &pg) && pg.Code == "23505" {
		return ErrSlugTaken
	}
	if err != nil {
		return notFound(err)
	}

	b := &pgx.Batch{}
	for _, table := range []string{"project_technologies", "highlights", "features", "use_cases", "screenshots",
		"decisions", "challenges", "workflows"} {
		b.Queue(`DELETE FROM `+table+` WHERE project_id = $1`, p.ID)
	}
	for i, t := range p.Tech {
		b.Queue(`WITH t AS (
				INSERT INTO technologies (name, category) VALUES ($2, $3)
				ON CONFLICT (lower(name)) DO UPDATE SET category = excluded.category RETURNING id)
			INSERT INTO project_technologies (project_id, technology_id, purpose, position)
			SELECT $1, id, $4, $5 FROM t`, p.ID, t.Name, t.Category, t.Purpose, i)
	}
	for i, h := range p.Highlights {
		b.Queue(`INSERT INTO highlights (project_id, position, value, label) VALUES ($1,$2,$3,$4)`, p.ID, i, h.Value, h.Label)
	}
	for i, f := range p.Features {
		b.Queue(`INSERT INTO features (project_id, position, title, description) VALUES ($1,$2,$3,$4)`, p.ID, i, f.Title, f.Description)
	}
	for i, u := range p.UseCases {
		b.Queue(`INSERT INTO use_cases (project_id, position, title, actor, description) VALUES ($1,$2,$3,$4,$5)`, p.ID, i, u.Title, u.Actor, u.Description)
	}
	for i, sh := range p.Screenshots {
		b.Queue(`INSERT INTO screenshots (project_id, position, url, alt, caption, device) VALUES ($1,$2,$3,$4,$5,$6)`, p.ID, i, sh.URL, sh.Alt, sh.Caption, sh.Device)
	}
	for i, d := range p.Decisions {
		b.Queue(`INSERT INTO decisions (project_id, position, title, context, choice, alternatives, tradeoff) VALUES ($1,$2,$3,$4,$5,$6,$7)`,
			p.ID, i, d.Title, d.Context, d.Choice, d.Alternatives, d.Tradeoff)
	}
	for i, c := range p.Challenges {
		b.Queue(`INSERT INTO challenges (project_id, position, title, problem, solution) VALUES ($1,$2,$3,$4,$5)`, p.ID, i, c.Title, c.Problem, c.Solution)
	}
	for i, w := range p.Workflows {
		b.Queue(`INSERT INTO workflows (project_id, position, title, description, nodes, edges) VALUES ($1,$2,$3,$4,$5,$6)`,
			p.ID, i, w.Title, w.Description, orEmpty(w.Nodes), orEmpty(w.Edges))
	}
	b.Queue(`DELETE FROM technologies t WHERE NOT EXISTS (SELECT FROM project_technologies WHERE technology_id = t.id)`)
	return tx.SendBatch(ctx, b).Close()
}

func (s *Store) DeleteProject(ctx context.Context, id int64) error {
	return affected(s.pool.Exec(ctx, `DELETE FROM projects WHERE id = $1`, id))
}
