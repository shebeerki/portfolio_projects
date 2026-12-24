package store

import (
	"encoding/json"
	"errors"
	"io/fs"
	"testing"

	"portfolio/seed"
)

func TestProjectValidate(t *testing.T) {
	node := func(id string, col int) Node { return Node{ID: id, Label: id, Col: col} }
	cases := []struct {
		name string
		p    Project
		ok   bool
	}{
		{"minimal", Project{Name: "My App"}, true},
		{"no name", Project{Name: "  "}, false},
		{"bad slug", Project{Name: "A", Slug: "../a"}, false},
		{"script link", Project{Name: "A", RepoURL: "javascript:alert(1)"}, false},
		{"https link", Project{Name: "A", RepoURL: "https://example.com/a"}, true},
		{"bad colour", Project{Name: "A", Accent: "beige"}, false},
		{"duplicate tech", Project{Name: "A", Tech: []Tech{{Name: "Go"}, {Name: "go"}}}, false},
		{"local image", Project{Name: "A", Screenshots: []Screenshot{{URL: "/uploads/a.png", Alt: "a"}}}, true},
		{"other-host image", Project{Name: "A", Screenshots: []Screenshot{{URL: "//evil.example/a.png", Alt: "a"}}}, false},
		{"image without alt", Project{Name: "A", Screenshots: []Screenshot{{URL: "/uploads/a.png"}}}, false},
		{"workflow", Project{Name: "A", Workflows: []Workflow{{Title: "w", Nodes: []Node{node("a", 0), node("b", 1)}, Edges: []Edge{{From: "a", To: "b"}}}}}, true},
		{"arrow to nowhere", Project{Name: "A", Workflows: []Workflow{{Title: "w", Nodes: []Node{node("a", 0)}, Edges: []Edge{{From: "a", To: "x"}}}}}, false},
		{"same cell", Project{Name: "A", Workflows: []Workflow{{Title: "w", Nodes: []Node{node("a", 0), node("b", 0)}}}}, false},
		{"off the grid", Project{Name: "A", Workflows: []Workflow{{Title: "w", Nodes: []Node{node("a", 99)}}}}, false},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			err := c.p.Validate()
			if (err == nil) != c.ok {
				t.Fatalf("ok = %v, want %v (err: %v)", err == nil, c.ok, err)
			}
			var v ValidationError
			if err != nil && !errors.As(err, &v) {
				t.Fatalf("got %T, want ValidationError", err)
			}
		})
	}
}

func TestSlugify(t *testing.T) {
	for in, want := range map[string]string{"My App": "my-app", "  C++ & Go! ": "c-go", "RAG 2.0": "rag-2-0"} {
		if got := Slugify(in); got != want {
			t.Errorf("Slugify(%q) = %q, want %q", in, got, want)
		}
	}
}

func TestSeedFilesAreValid(t *testing.T) {
	names, _ := fs.Glob(seed.FS, "*.json")
	for _, name := range names {
		raw, _ := fs.ReadFile(seed.FS, name)
		var err error
		if name == "profile.json" {
			var p Profile
			if err = json.Unmarshal(raw, &p); err == nil {
				err = p.Validate()
			}
		} else {
			var p Project
			if err = json.Unmarshal(raw, &p); err == nil {
				err = p.Validate()
			}
		}
		if err != nil {
			t.Errorf("%s: %v", name, err)
		}
	}
}
