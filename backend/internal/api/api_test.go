package api

import (
	"bytes"
	"context"
	"encoding/json"
	"mime/multipart"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"github.com/gin-gonic/gin"
	"github.com/jackc/pgx/v5"

	"portfolio/internal/config"
	"portfolio/internal/store"
	"portfolio/migrations"
	"portfolio/seed"
)

const password = "test-password-123"

type client struct {
	t      *testing.T
	h      http.Handler
	st     *store.Store
	cookie *http.Cookie
}

func (c *client) do(method, path string, body any) *httptest.ResponseRecorder {
	c.t.Helper()
	raw, _ := json.Marshal(body)
	return c.send(httptest.NewRequest(method, path, bytes.NewReader(raw)))
}

func (c *client) send(req *http.Request) *httptest.ResponseRecorder {
	if c.cookie != nil {
		req.AddCookie(c.cookie)
	}
	w := httptest.NewRecorder()
	c.h.ServeHTTP(w, req)
	return w
}

func (c *client) want(code int, method, path string, body any) *httptest.ResponseRecorder {
	c.t.Helper()
	w := c.do(method, path, body)
	if w.Code != code {
		c.t.Fatalf("%s %s = %d, want %d: %s", method, path, w.Code, code, w.Body)
	}
	return w
}

// setup needs TEST_DATABASE_URL. Each test works in its own schema, dropped afterwards.
func setup(t *testing.T) *client {
	url := os.Getenv("TEST_DATABASE_URL")
	if url == "" {
		t.Skip("TEST_DATABASE_URL is not set")
	}
	gin.SetMode(gin.TestMode)
	ctx := context.Background()
	schema := "test_" + strings.ToLower(t.Name())
	conn, err := pgx.Connect(ctx, url)
	if err != nil {
		t.Fatal(err)
	}
	exec := func(sql string) {
		if _, err := conn.Exec(ctx, sql); err != nil {
			t.Fatal(err)
		}
	}
	exec("DROP SCHEMA IF EXISTS " + schema + " CASCADE")
	exec("CREATE SCHEMA " + schema)
	sep := "?"
	if strings.Contains(url, "?") {
		sep = "&"
	}
	st, err := store.Open(ctx, url+sep+"search_path="+schema)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() {
		st.Close()
		exec("DROP SCHEMA " + schema + " CASCADE")
		conn.Close(ctx)
	})
	for range 2 { // the second run must change nothing
		if err := st.Migrate(ctx, migrations.FS); err != nil {
			t.Fatal(err)
		}
	}
	if loaded, err := st.Seed(ctx, seed.FS); err != nil || !loaded {
		t.Fatalf("seed: loaded=%v err=%v", loaded, err)
	}
	if loaded, err := st.Seed(ctx, seed.FS); err != nil || loaded {
		t.Fatalf("second seed: loaded=%v err=%v", loaded, err)
	}

	web := t.TempDir()
	if err := os.WriteFile(filepath.Join(web, "index.html"), []byte("<head><!--meta--></head>"), 0o600); err != nil {
		t.Fatal(err)
	}
	h, err := New(config.Config{
		AdminPassword: password, SessionSecret: strings.Repeat("s", 32), SiteURL: "https://example.com",
		WebDir: web, UploadDir: t.TempDir(),
	}, st)
	if err != nil {
		t.Fatal(err)
	}
	return &client{t: t, h: h, st: st}
}

func (c *client) login() {
	c.t.Helper()
	c.cookie = c.want(200, "POST", "/api/admin/login", gin.H{"password": password}).Result().Cookies()[0]
	if !c.cookie.HttpOnly || !c.cookie.Secure || c.cookie.SameSite != http.SameSiteStrictMode {
		c.t.Fatalf("weak cookie: %+v", c.cookie)
	}
}

func decode[T any](t *testing.T, w *httptest.ResponseRecorder) T {
	t.Helper()
	var v T
	if err := json.Unmarshal(w.Body.Bytes(), &v); err != nil {
		t.Fatalf("%v: %s", err, w.Body)
	}
	return v
}

func TestPublicReads(t *testing.T) {
	c := setup(t)
	list := decode[[]store.Summary](t, c.want(200, "GET", "/api/projects", nil))
	if len(list) != 1 || list[0].Slug != "askbuddy" || list[0].Cover == "" || len(list[0].Tech) == 0 {
		t.Fatalf("unexpected list: %+v", list)
	}
	p := decode[store.Project](t, c.want(200, "GET", "/api/projects/askbuddy", nil))
	if len(p.Workflows) != 2 || len(p.Workflows[0].Nodes) != 9 || len(p.Decisions) != 5 || p.Tech[0].Name != "Claude" {
		t.Fatalf("parts missing or out of order: %+v", p)
	}
	for _, item := range decode[[]store.ToolboxItem](t, c.want(200, "GET", "/api/toolbox", nil)) {
		if item.Name == "React" && len(item.Projects) != 1 {
			t.Fatalf("React should list AskBuddy: %+v", item)
		}
	}
	c.want(404, "GET", "/api/projects/nope", nil)
	c.want(404, "GET", "/api/nope", nil)
	c.want(200, "GET", "/api/health", nil)
}

func TestAdminRequiresSignIn(t *testing.T) {
	c := setup(t)
	for _, r := range [][2]string{
		{"GET", "/me"}, {"GET", "/projects"}, {"GET", "/projects/1"}, {"POST", "/projects"}, {"PUT", "/projects/1"},
		{"DELETE", "/projects/1"}, {"PUT", "/profile"}, {"GET", "/messages"}, {"PATCH", "/messages/1"},
		{"DELETE", "/messages/1"}, {"POST", "/uploads"},
	} {
		c.want(401, r[0], "/api/admin"+r[1], gin.H{})
	}
	c.want(401, "POST", "/api/admin/login", gin.H{"password": "wrong"})
}

func TestProjectLifecycle(t *testing.T) {
	c := setup(t)
	c.login()
	draft := store.Project{Name: "New Thing", Tech: []store.Tech{{Name: "Rust"}}, Features: []store.Feature{{Title: "One"}, {Title: "Two"}}}
	id := decode[struct{ ID int64 }](t, c.want(201, "POST", "/api/admin/projects", draft)).ID
	path := "/api/admin/projects/" + jsonInt(id)

	c.want(404, "GET", "/api/projects/new-thing", nil) // drafts stay private
	c.want(404, "GET", "/projects/new-thing", nil)
	c.want(409, "POST", "/api/admin/projects", draft)
	c.want(422, "POST", "/api/admin/projects", gin.H{"name": ""})

	p := decode[store.Project](t, c.want(200, "GET", path, nil))
	p.Published, p.Features, p.Tech = true, p.Features[1:], nil
	c.want(200, "PUT", path, p)
	p = decode[store.Project](t, c.want(200, "GET", "/api/projects/new-thing", nil))
	if len(p.Features) != 1 || p.Features[0].Title != "Two" || len(p.Tech) != 0 || p.Decisions == nil {
		t.Fatalf("replace failed: %+v", p)
	}
	c.want(204, "DELETE", path, nil)
	c.want(404, "DELETE", path, nil)
}

func TestMessages(t *testing.T) {
	c := setup(t)
	c.want(422, "POST", "/api/messages", gin.H{"name": "A", "email": "nope", "body": "hi"})
	c.want(201, "POST", "/api/messages", gin.H{"name": "Bot", "email": "b@example.com", "body": "spam", "website": "x"})
	c.want(201, "POST", "/api/messages", gin.H{"name": "Ana", "email": "ana@example.com", "subject": " A role ", "body": "Hello"})
	c.want(422, "POST", "/api/messages", gin.H{})
	c.want(422, "POST", "/api/messages", gin.H{})
	c.want(429, "POST", "/api/messages", gin.H{})
	c.login()
	list := decode[[]store.Message](t, c.want(200, "GET", "/api/admin/messages", nil))
	if len(list) != 1 || list[0].Name != "Ana" || list[0].Subject != "A role" {
		t.Fatalf("want only Ana's message: %+v", list)
	}
	path := "/api/admin/messages/" + jsonInt(list[0].ID)
	c.want(204, "PATCH", path, gin.H{"read": true})
	c.want(204, "DELETE", path, nil)
}

func TestProfileSections(t *testing.T) {
	c := setup(t)
	c.login()
	job := gin.H{"role": "Engineer", "company": "Acme", "period": "2024 to now", "tech": "Go, React", "points": "One\nTwo"}
	cert := gin.H{"title": "Go", "url": "https://example.com/go"}
	good := gin.H{"name": "Ana", "photo": "/uploads/a.png", "roles": "One\nTwo", "experience": []gin.H{job}, "certificates": []gin.H{cert}}
	c.want(200, "PUT", "/api/admin/profile", good)
	p := decode[store.Profile](t, c.want(200, "GET", "/api/profile", nil))
	if p.Photo != "/uploads/a.png" || p.Roles != "One\nTwo" || len(p.Experience) != 1 || p.Experience[0].Points != "One\nTwo" ||
		len(p.Certificates) != 1 || p.Certificates[0].URL != "https://example.com/go" {
		t.Fatalf("not saved: %+v", p)
	}
	for _, bad := range []gin.H{
		{"photo": "javascript:alert(1)"},
		{"experience": []gin.H{{"company": "Acme"}}},
		{"certificates": []gin.H{{"title": "Go", "url": "javascript:alert(1)"}}},
		{"certificates": []gin.H{{"title": "Go", "image": "//example.com/x.png"}}},
	} {
		bad["name"] = "Ana"
		c.want(422, "PUT", "/api/admin/profile", bad)
	}
}

func TestUploads(t *testing.T) {
	c := setup(t)
	c.login()
	send := func(name string, data []byte) *httptest.ResponseRecorder {
		var b bytes.Buffer
		w := multipart.NewWriter(&b)
		part, _ := w.CreateFormFile("file", name)
		_, _ = part.Write(data)
		w.Close()
		req := httptest.NewRequest("POST", "/api/admin/uploads", &b)
		req.Header.Set("Content-Type", w.FormDataContentType())
		return c.send(req)
	}
	png := []byte("\x89PNG\r\n\x1a\nrest")
	w := send("../../x.html", png)
	if w.Code != 201 {
		t.Fatalf("upload = %d: %s", w.Code, w.Body)
	}
	url := decode[struct{ URL string }](t, w).URL
	if !strings.HasSuffix(url, ".png") || strings.Contains(url, "..") {
		t.Fatalf("bad name %q", url)
	}
	if got := c.want(200, "GET", url, nil).Body.Bytes(); !bytes.Equal(got, png) {
		t.Fatalf("got %q", got)
	}
	if w := send("a.png", []byte("<svg><script>alert(1)</script></svg>")); w.Code != 415 {
		t.Fatalf("svg = %d", w.Code)
	}
	if w := send("big.png", append(png, make([]byte, maxUpload)...)); w.Code != 413 {
		t.Fatalf("big file = %d", w.Code)
	}
	c.want(404, "GET", "/uploads/..", nil)
}

func TestPageMeta(t *testing.T) {
	c := setup(t)
	body := c.want(200, "GET", "/projects/askbuddy", nil).Body.String()
	if !strings.Contains(body, "<title>AskBuddy") || !strings.Contains(body, "https://example.com/seed/askbuddy/") {
		t.Fatalf("meta missing: %s", body)
	}
	c.want(404, "GET", "/projects/nope", nil)
	c.want(200, "GET", "/admin/projects/3", nil)
	c.want(404, "GET", "/missing.js", nil)

	c.login()
	c.want(200, "PUT", "/api/admin/profile", gin.H{"name": `<script>"x`})
	if body := c.want(200, "GET", "/", nil).Body.String(); strings.Contains(body, "<script>") {
		t.Fatalf("name not escaped: %s", body)
	}
}

func TestDemoContent(t *testing.T) {
	c := setup(t)
	ctx := context.Background()
	c.login()
	before := c.want(200, "GET", "/api/profile", nil).Body.String()
	c.want(201, "POST", "/api/messages", gin.H{"name": "Ana", "email": "ana@example.com", "body": "Hello"})

	for i, want := range []store.DemoCount{{Projects: 15, Messages: 23}, {}} { // the second run must add nothing
		if n, err := c.st.AddDemo(ctx); err != nil || n != want {
			t.Fatalf("run %d: %+v, %v", i+1, n, err)
		}
	}
	list := decode[[]store.Summary](t, c.want(200, "GET", "/api/projects", nil))
	if len(list) != 14 || list[0].Slug != "askbuddy" { // 13 published test projects, after the real one
		t.Fatalf("got %d projects, first %q", len(list), list[0].Slug)
	}

	// A test project turned into a real one is kept.
	id := jsonInt(list[2].ID)
	p := decode[store.Project](t, c.want(200, "GET", "/api/admin/projects/"+id, nil))
	p.Name = "Real project"
	c.want(200, "PUT", "/api/admin/projects/"+id, p)

	if n, err := c.st.RemoveDemo(ctx); err != nil || n != (store.DemoCount{Projects: 14, Messages: 23}) {
		t.Fatalf("remove: %+v, %v", n, err)
	}
	if list = decode[[]store.Summary](t, c.want(200, "GET", "/api/admin/projects", nil)); len(list) != 2 {
		t.Fatalf("want AskBuddy and the renamed project: %+v", list)
	}
	if m := decode[[]store.Message](t, c.want(200, "GET", "/api/admin/messages", nil)); len(m) != 1 || m[0].Name != "Ana" {
		t.Fatalf("want only Ana's message: %+v", m)
	}
	if after := c.want(200, "GET", "/api/profile", nil).Body.String(); after != before {
		t.Fatalf("profile changed: %s", after)
	}
}

func jsonInt(n int64) string { b, _ := json.Marshal(n); return string(b) }
