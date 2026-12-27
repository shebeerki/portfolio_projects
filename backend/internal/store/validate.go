package store

import (
	"fmt"
	"net/mail"
	"net/url"
	"regexp"
	"slices"
	"strings"
	"unicode/utf8"
)

// ValidationError is safe to show to the person who sent the data.
type ValidationError struct{ Msg string }

func (e ValidationError) Error() string { return e.Msg }

func invalid(format string, args ...any) error {
	return ValidationError{fmt.Sprintf(format, args...)}
}

var (
	Statuses  = []string{"live", "completed", "in-progress", "prototype", "archived"}
	Accents   = []string{"cobalt", "coral", "sun", "mint", "pink", "plum"}
	NodeKinds = []string{"input", "process", "store", "model", "decision", "output"}

	slugRe    = regexp.MustCompile(`^[a-z0-9]+(-[a-z0-9]+)*$`)
	nonSlugRe = regexp.MustCompile(`[^a-z0-9]+`)
)

const (
	maxCol = 11
	maxRow = 5
)

func Slugify(s string) string {
	return strings.Trim(nonSlugRe.ReplaceAllString(strings.ToLower(s), "-"), "-")
}

// webURL accepts empty values and http(s) links, which keeps javascript: out of hrefs.
func webURL(field, v string) error {
	if v == "" {
		return nil
	}
	u, err := url.Parse(v)
	if err != nil || (u.Scheme != "http" && u.Scheme != "https") || u.Host == "" {
		return invalid("%s must be a full http(s) link", field)
	}
	return nil
}

func imageURL(field, v string) error {
	// "/x" is a file on this site; "//x" and "/\x" would be another host.
	if strings.HasPrefix(v, "/") && !strings.HasPrefix(v, "//") && !strings.Contains(v, `\`) {
		return nil
	}
	if v == "" {
		return invalid("%s needs an image", field)
	}
	return webURL(field, v)
}

func optionalImage(field, v string) error {
	if v == "" {
		return nil
	}
	return imageURL(field, v)
}

func Email(v string) error {
	a, err := mail.ParseAddress(v)
	if err != nil || a.Address != v {
		return invalid("Enter a valid email address")
	}
	return nil
}

func (p *Project) Validate() error {
	p.Name = strings.TrimSpace(p.Name)
	if p.Name == "" {
		return invalid("Name is required")
	}
	if p.Slug == "" {
		p.Slug = Slugify(p.Name)
	}
	if !slugRe.MatchString(p.Slug) {
		return invalid("Slug can use lowercase letters, numbers and single hyphens")
	}
	if p.Status == "" {
		p.Status = "in-progress"
	}
	if !slices.Contains(Statuses, p.Status) {
		return invalid("Unknown status %q", p.Status)
	}
	if p.Accent == "" {
		p.Accent = "cobalt"
	}
	if !slices.Contains(Accents, p.Accent) {
		return invalid("Unknown colour %q", p.Accent)
	}
	if err := webURL("Repository", p.RepoURL); err != nil {
		return err
	}
	if err := webURL("Live link", p.LiveURL); err != nil {
		return err
	}

	seen := map[string]bool{}
	for i := range p.Tech {
		t := &p.Tech[i]
		t.Name = strings.TrimSpace(t.Name)
		key := strings.ToLower(t.Name)
		if key == "" {
			return invalid("Technology %d needs a name", i+1)
		}
		if seen[key] {
			return invalid("%s is listed twice in the tech stack", t.Name)
		}
		seen[key] = true
		if t.Category == "" {
			t.Category = "Other"
		}
	}
	for i, h := range p.Highlights {
		if h.Value == "" || h.Label == "" {
			return invalid("Key figure %d needs a value and a label", i+1)
		}
	}
	for i, f := range p.Features {
		if f.Title == "" {
			return invalid("Feature %d needs a title", i+1)
		}
	}
	for i, u := range p.UseCases {
		if u.Title == "" {
			return invalid("Use case %d needs a title", i+1)
		}
	}
	for i, d := range p.Decisions {
		if d.Title == "" {
			return invalid("Decision %d needs a title", i+1)
		}
	}
	for i, c := range p.Challenges {
		if c.Title == "" {
			return invalid("Challenge %d needs a title", i+1)
		}
	}
	for i := range p.Screenshots {
		s := &p.Screenshots[i]
		if err := imageURL(fmt.Sprintf("Screenshot %d", i+1), s.URL); err != nil {
			return err
		}
		if strings.TrimSpace(s.Alt) == "" {
			return invalid("Screenshot %d needs a description for screen readers", i+1)
		}
		if s.Device == "" {
			s.Device = "desktop"
		}
		if s.Device != "desktop" && s.Device != "phone" {
			return invalid("Screenshot %d: device must be desktop or phone", i+1)
		}
	}
	for i := range p.Workflows {
		if err := p.Workflows[i].validate(); err != nil {
			return err
		}
	}
	return nil
}

func (w *Workflow) validate() error {
	if w.Title == "" {
		return invalid("Every workflow needs a title")
	}
	ids := map[string]bool{}
	cells := map[[2]int]string{}
	for i := range w.Nodes {
		n := &w.Nodes[i]
		if n.ID == "" || n.Label == "" {
			return invalid("%s: step %d needs an id and a label", w.Title, i+1)
		}
		if ids[n.ID] {
			return invalid("%s: two steps use the id %q", w.Title, n.ID)
		}
		ids[n.ID] = true
		if n.Kind == "" {
			n.Kind = "process"
		}
		if !slices.Contains(NodeKinds, n.Kind) {
			return invalid("%s: unknown step type %q", w.Title, n.Kind)
		}
		if n.Col < 0 || n.Col > maxCol || n.Row < 0 || n.Row > maxRow {
			return invalid("%s: %q is off the grid", w.Title, n.Label)
		}
		cell := [2]int{n.Col, n.Row}
		if other, taken := cells[cell]; taken {
			return invalid("%s: %q and %q are in the same place", w.Title, other, n.Label)
		}
		cells[cell] = n.Label
	}
	for _, e := range w.Edges {
		if !ids[e.From] || !ids[e.To] {
			return invalid("%s: an arrow points to a step that doesn't exist (%s to %s)", w.Title, e.From, e.To)
		}
		if e.From == e.To {
			return invalid("%s: an arrow can't start and end at %q", w.Title, e.From)
		}
	}
	return nil
}

func (p *Profile) Validate() error {
	p.Name = strings.TrimSpace(p.Name)
	if p.Name == "" {
		return invalid("Name is required")
	}
	if p.Email != "" {
		if err := Email(p.Email); err != nil {
			return err
		}
	}
	// A résumé can be a file on this site or an external link.
	if err := optionalImage("Résumé", p.ResumeURL); err != nil {
		return err
	}
	if err := optionalImage("Photo", p.Photo); err != nil {
		return err
	}
	for i, j := range p.Experience {
		if j.Role == "" {
			return invalid("Job %d needs a role", i+1)
		}
		if err := optionalImage(j.Role, j.Logo); err != nil {
			return err
		}
	}
	for i, c := range p.Certificates {
		if c.Title == "" {
			return invalid("Certificate %d needs a title", i+1)
		}
		if err := optionalImage(c.Title, c.Image); err != nil {
			return err
		}
		if err := webURL(c.Title, c.URL); err != nil {
			return err
		}
	}
	for _, l := range p.Links {
		if l.Label == "" || l.URL == "" {
			return invalid("Every link needs a label and an address")
		}
		if err := webURL(l.Label, l.URL); err != nil {
			return err
		}
	}
	return nil
}

func (m *Message) Validate() error {
	m.Name, m.Email = strings.TrimSpace(m.Name), strings.TrimSpace(m.Email)
	m.Subject, m.Body = strings.TrimSpace(m.Subject), strings.TrimSpace(m.Body)
	switch {
	case m.Name == "":
		return invalid("Enter your name")
	case utf8.RuneCountInString(m.Name) > 100:
		return invalid("Keep the name under 100 characters")
	case len(m.Email) > 254:
		return invalid("Enter a valid email address")
	case utf8.RuneCountInString(m.Subject) > 150:
		return invalid("Keep the subject under 150 characters")
	case m.Body == "":
		return invalid("Write a message")
	case utf8.RuneCountInString(m.Body) > 5000:
		return invalid("Keep the message under 5,000 characters")
	}
	return Email(m.Email)
}
