package api

import (
	"errors"
	"html"
	"io/fs"
	"net/http"
	"os"
	"path"
	"strings"

	"github.com/gin-gonic/gin"

	"portfolio/internal/store"
)

// spa serves the built frontend. Page requests get index.html with the page's own title and
// description filled in, because link previews (LinkedIn, Slack) don't run JavaScript.
func (s *server) spa() gin.HandlerFunc {
	var files fs.FS
	if s.cfg.WebDir != "" {
		files = os.DirFS(s.cfg.WebDir)
	}
	return func(c *gin.Context) {
		p := c.Request.URL.Path
		if files == nil || p == "/api" || strings.HasPrefix(p, "/api/") {
			fail(c, http.StatusNotFound, "Not found")
			return
		}
		if c.Request.Method != http.MethodGet && c.Request.Method != http.MethodHead {
			fail(c, http.StatusMethodNotAllowed, "Method not allowed")
			return
		}
		name := strings.TrimPrefix(path.Clean("/"+p), "/")
		if name != "" && name != "index.html" {
			if info, err := fs.Stat(files, name); err == nil && !info.IsDir() {
				if strings.HasPrefix(name, "assets/") { // names include a content hash
					c.Header("Cache-Control", "public, max-age=31536000, immutable")
				}
				c.FileFromFS(name, http.FS(files))
				return
			}
			if path.Ext(name) != "" {
				fail(c, http.StatusNotFound, "Not found")
				return
			}
		}
		s.page(c, files, name)
	}
}

type meta struct{ title, description, image string }

func (s *server) page(c *gin.Context, files fs.FS, name string) {
	index, err := fs.ReadFile(files, "index.html")
	if err != nil {
		respond(c, err, 0, nil)
		return
	}
	code := http.StatusOK
	m := meta{title: "Portfolio"}
	if p, err := s.store.Profile(c); err == nil {
		m.title, m.description = p.Name+" · "+p.Headline, p.Intro
		if p.Headline == "" {
			m.title = p.Name
		}
	}
	if slug, ok := strings.CutPrefix(name, "projects/"); ok {
		p, err := s.store.ProjectBySlug(c, slug)
		switch {
		case err == nil:
			m.title, m.description = p.Name+" · case study", p.Tagline
			if len(p.Screenshots) > 0 {
				m.image = p.Screenshots[0].URL
			}
		case errors.Is(err, store.ErrNotFound):
			code = http.StatusNotFound
			m.title = "Project not found"
		}
	}
	c.Header("Cache-Control", "no-cache")
	c.Data(code, "text/html; charset=utf-8", []byte(strings.Replace(string(index), "<!--meta-->", s.metaTags(m, name), 1)))
}

func (s *server) metaTags(m meta, name string) string {
	e := html.EscapeString
	var b strings.Builder
	b.WriteString("<title>" + e(m.title) + "</title>\n")
	b.WriteString(`<meta name="description" content="` + e(m.description) + `">` + "\n")
	b.WriteString(`<meta property="og:type" content="website">` + "\n")
	b.WriteString(`<meta property="og:title" content="` + e(m.title) + `">` + "\n")
	b.WriteString(`<meta property="og:description" content="` + e(m.description) + `">` + "\n")
	b.WriteString(`<meta property="og:url" content="` + e(s.cfg.SiteURL+"/"+name) + `">` + "\n")
	if m.image != "" {
		if strings.HasPrefix(m.image, "/") {
			m.image = s.cfg.SiteURL + m.image
		}
		b.WriteString(`<meta property="og:image" content="` + e(m.image) + `">` + "\n")
		b.WriteString(`<meta name="twitter:card" content="summary_large_image">` + "\n")
	}
	return b.String()
}
