package store

import (
	"context"
	"fmt"

	"github.com/jackc/pgx/v5"
)

// Test content fills every part of the site. All of it is named test_…, and RemoveDemo deletes
// only rows that still carry those names.
const (
	demoProjects = 15
	demoMessages = 23

	demoLocation  = "test_location"
	demoEmail     = "test-user@example.com"
	demoAvailable = "test_availability: shown here when you are open to work"
	demoResume    = "https://example.com/test_resume"
)

const demoRoles = "test_role_1\ntest_role_2\ntest_role_3"

func demoJobs() []Job {
	var jobs []Job
	for i := 1; i <= 3; i++ {
		jobs = append(jobs, Job{Role: fmt.Sprintf("test_job_%d", i), Company: fmt.Sprintf("test_company_%d", i),
			Period: "test_start to test_end", Tech: "Python, PostgreSQL, Docker, React",
			Points: "test_result_1: one line about what you did\ntest_result_2: and what came of it\ntest_result_3: with a number, if you have one"})
	}
	return jobs
}

func demoCertificates() []Certificate {
	var list []Certificate
	for i := 1; i <= 3; i++ {
		list = append(list, Certificate{Title: fmt.Sprintf("test_certificate_%d", i), Issuer: "test_issuer", Date: "test_date",
			Image: fmt.Sprintf("/seed/test/test_screenshot_%d.webp", i), URL: "https://example.com/test_certificate"})
	}
	return list
}

type DemoCount struct{ Projects, Messages int64 }

func demoSlug(n int) string        { return fmt.Sprintf("test-project-%d", n) }
func demoName(n int) string        { return fmt.Sprintf("test_project_%d", n) }
func demoSender(n int) string      { return fmt.Sprintf("test_user_%d", n) }
func demoSenderEmail(n int) string { return fmt.Sprintf("test-user-%d@example.com", n) }

// AddDemo adds whatever test content is missing, so running it twice changes nothing.
func (s *Store) AddDemo(ctx context.Context) (DemoCount, error) {
	var n DemoCount
	err := pgx.BeginFunc(ctx, s.pool, func(tx pgx.Tx) error {
		for i := 1; i <= demoProjects; i++ {
			p := demoProject(i)
			var exists bool
			if err := tx.QueryRow(ctx, `SELECT EXISTS (SELECT FROM projects WHERE slug = $1)`, p.Slug).Scan(&exists); err != nil {
				return err
			}
			if exists {
				continue
			}
			if err := saveProject(ctx, tx, &p); err != nil {
				return fmt.Errorf("%s: %w", p.Name, err)
			}
			n.Projects++
		}
		for i := 1; i <= demoMessages; i++ {
			tag, err := tx.Exec(ctx, `
				INSERT INTO messages (name, email, body, read, created_at, subject)
				SELECT $1, $2, $3, $4, now() - $5 * interval '7 hours', 'test_subject'
				WHERE NOT EXISTS (SELECT FROM messages WHERE name = $1 AND email = $2)`,
				demoSender(i), demoSenderEmail(i),
				fmt.Sprintf("test_message_%d\n\nSample text from the contact form.", i), i > 4, i)
			if err != nil {
				return err
			}
			n.Messages += tag.RowsAffected()
		}
		// Only blank profile fields are filled.
		_, err := tx.Exec(ctx, `
			UPDATE profile SET location = coalesce(nullif(location, ''), $1), email = coalesce(nullif(email, ''), $2),
				available = coalesce(nullif(available, ''), $3), resume_url = coalesce(nullif(resume_url, ''), $4),
				roles = coalesce(nullif(roles, ''), $5), experience = coalesce(nullif(experience, '[]'), $6),
				certificates = coalesce(nullif(certificates, '[]'), $7)`,
			demoLocation, demoEmail, demoAvailable, demoResume, demoRoles, demoJobs(), demoCertificates())
		return err
	})
	return n, err
}

func (s *Store) RemoveDemo(ctx context.Context) (DemoCount, error) {
	var n DemoCount
	err := pgx.BeginFunc(ctx, s.pool, func(tx pgx.Tx) error {
		// The slug and name must both match, so a test entry renamed into a real one is kept.
		for i := 1; i <= demoProjects; i++ {
			tag, err := tx.Exec(ctx, `DELETE FROM projects WHERE slug = $1 AND name = $2`, demoSlug(i), demoName(i))
			if err != nil {
				return err
			}
			n.Projects += tag.RowsAffected()
		}
		for i := 1; i <= demoMessages; i++ {
			tag, err := tx.Exec(ctx, `DELETE FROM messages WHERE name = $1 AND email = $2`, demoSender(i), demoSenderEmail(i))
			if err != nil {
				return err
			}
			n.Messages += tag.RowsAffected()
		}
		if _, err := tx.Exec(ctx, `
			DELETE FROM technologies t WHERE NOT EXISTS (SELECT FROM project_technologies WHERE technology_id = t.id)`); err != nil {
			return err
		}
		_, err := tx.Exec(ctx, `
			UPDATE profile SET location = CASE WHEN location = $1 THEN '' ELSE location END,
				email = CASE WHEN email = $2 THEN '' ELSE email END,
				available = CASE WHEN available = $3 THEN '' ELSE available END,
				resume_url = CASE WHEN resume_url = $4 THEN '' ELSE resume_url END,
				roles = CASE WHEN roles = $5 THEN '' ELSE roles END,
				experience = CASE WHEN experience = $6 THEN '[]' ELSE experience END,
				certificates = CASE WHEN certificates = $7 THEN '[]' ELSE certificates END`,
			demoLocation, demoEmail, demoAvailable, demoResume, demoRoles, demoJobs(), demoCertificates())
		return err
	})
	return n, err
}

// demoProject varies colour, status and tools. 1 is featured, 3 has only the basics (to show how
// a short entry looks), and the last two are drafts.
func demoProject(n int) Project {
	p := Project{
		Slug: demoSlug(n), Name: demoName(n),
		Tagline:   "Test entry with sample text. Replace it with a real project.",
		Category:  fmt.Sprintf("test_category_%d", n%3+1),
		Status:    Statuses[n%len(Statuses)],
		Accent:    Accents[(n+1)%len(Accents)], // 1 follows the coral AskBuddy, so it starts at sun
		Timeline:  "test_timeline",
		Featured:  n == 1,
		Published: n <= demoProjects-2,
		SortOrder: 1000 + n, // after your own projects
		Description: "test_description. This paragraph shows where a project's summary goes.\n\n" +
			"A second paragraph shows the spacing between paragraphs.",
	}
	tools := []Tech{
		{Name: "test_language", Category: "test_backend", Purpose: "Says what this tool does in the project."},
		{Name: "test_framework", Category: "test_frontend", Purpose: "Says why this tool was picked."},
		{Name: "test_database", Category: "test_data", Purpose: "Says what is stored here."},
		{Name: "test_library", Category: "test_frontend", Purpose: "Says which part of the interface uses it."},
		{Name: "test_queue", Category: "test_backend", Purpose: "Says which jobs run in the background."},
		{Name: "test_cloud", Category: "test_infrastructure", Purpose: "Says where the project runs."},
	}
	for i, t := range tools {
		if i == 0 || (n+i)%3 != 0 {
			p.Tech = append(p.Tech, t)
		}
	}
	if n == 3 {
		return p
	}

	p.Role, p.Team = "test_role", "test_team"
	p.RepoURL = "https://example.com/" + p.Slug + "/code"
	p.LiveURL = "https://example.com/" + p.Slug
	p.Problem = "test_problem. Explains who had the problem and what it cost them."
	p.Solution = "test_solution. Explains what was built and how it solves the problem."
	p.Limitations = []string{"test_limitation_1", "test_limitation_2"}
	p.Roadmap = []string{"test_plan_1", "test_plan_2"}
	p.Highlights = []Highlight{{"000", "test_metric_1"}, {"00%", "test_metric_2"}, {"0.0s", "test_metric_3"}}
	for i := 1; i <= 3; i++ {
		p.Features = append(p.Features, Feature{fmt.Sprintf("test_feature_%d", i), "One or two sentences about what this feature does."})
		p.UseCases = append(p.UseCases, UseCase{fmt.Sprintf("test_use_case_%d", i), fmt.Sprintf("test_user_%d", i),
			"Describes what this person wants to do and how the project helps."})
		p.Decisions = append(p.Decisions, Decision{fmt.Sprintf("test_decision_%d", i), "Sample context for the decision.",
			"test_option_a, with the reason for choosing it.", "test_option_b and test_option_c, with the reason for not choosing them.",
			"What this choice makes harder."})
	}
	for i := 1; i <= 2; i++ {
		p.Challenges = append(p.Challenges, Challenge{fmt.Sprintf("test_challenge_%d", i), "Sample text about what went wrong.", "Sample text about the fix."})
	}
	// Start from a different image each time, so neighbouring cards differ.
	for i := range 4 {
		k := (n+i)%4 + 1
		p.Screenshots = append(p.Screenshots, Screenshot{fmt.Sprintf("/seed/test/test_screenshot_%d.webp", k),
			fmt.Sprintf("Placeholder desktop screen %d", k), fmt.Sprintf("test_caption_%d", k), "desktop"})
	}
	for k := 1; k <= 2; k++ {
		p.Screenshots = append(p.Screenshots, Screenshot{fmt.Sprintf("/seed/test/test_phone_%d.webp", k),
			fmt.Sprintf("Placeholder phone screen %d", k), fmt.Sprintf("test_phone_caption_%d", k), "phone"})
	}
	p.Workflows = []Workflow{
		{
			Title: "test_workflow_1", Description: "One step of every type, with a branch.",
			Nodes: []Node{
				{"start", "test_input", "What starts the process.", "input", 0, 0},
				{"check", "test_decision", "A check with two outcomes.", "decision", 1, 0},
				{"stop", "test_rejected", "What happens when the check fails.", "output", 1, 1},
				{"work", "test_process", "What the code does in this step.", "process", 2, 0},
				{"data", "test_store", "What is saved, and where.", "store", 2, 1},
				{"model", "test_model", "What the AI model is asked to do.", "model", 3, 0},
				{"end", "test_result", "What the user gets.", "output", 4, 0},
			},
			Edges: []Edge{{"start", "check", ""}, {"check", "stop", "no"}, {"check", "work", "yes"},
				{"work", "data", ""}, {"work", "model", ""}, {"model", "end", ""}},
		},
		{
			Title: "test_workflow_2", Description: "A short, straight flow.",
			Nodes: []Node{
				{"a", "test_step_1", "Details for the first step.", "input", 0, 0},
				{"b", "test_step_2", "Details for the second step.", "process", 1, 0},
				{"c", "test_step_3", "Details for the third step.", "output", 2, 0},
			},
			Edges: []Edge{{"a", "b", ""}, {"b", "c", ""}},
		},
	}
	return p
}
