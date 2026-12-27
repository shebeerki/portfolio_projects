// Package api is the HTTP layer: public reads, the contact form, and the admin.
package api

import (
	"crypto/rand"
	"encoding/hex"
	"errors"
	"io"
	"log/slog"
	"net/http"
	"os"
	"path/filepath"
	"strconv"
	"time"

	"github.com/gin-gonic/gin"

	"portfolio/internal/config"
	"portfolio/internal/store"
)

const (
	maxJSON   = 1 << 20
	maxUpload = 8 << 20
)

type server struct {
	cfg   config.Config
	store *store.Store
	auth  *auth
}

func New(cfg config.Config, st *store.Store) (http.Handler, error) {
	s := &server{cfg: cfg, store: st, auth: newAuth(cfg.SessionSecret, cfg.AdminPassword, cfg.Secure())}

	r := gin.New()
	r.ContextWithFallback = true // queries stop when the visitor leaves
	r.Use(gin.Logger(), gin.Recovery(), securityHeaders)
	if err := r.SetTrustedProxies(cfg.TrustedProxies); err != nil {
		return nil, err
	}

	pub := r.Group("/api", limitBody(maxJSON))
	pub.GET("/health", s.health)
	pub.GET("/profile", s.getProfile)
	pub.GET("/projects", s.listProjects)
	pub.GET("/projects/:slug", s.getProject)
	pub.GET("/toolbox", s.toolbox)
	pub.POST("/messages", newLimiter(5, time.Hour).middleware, s.sendMessage)
	pub.POST("/admin/login", newLimiter(10, 15*time.Minute).middleware, s.login)
	pub.POST("/admin/logout", s.logout)

	admin := r.Group("/api/admin", s.auth.require, limitBody(maxJSON))
	admin.GET("/me", func(c *gin.Context) { c.JSON(http.StatusOK, gin.H{"ok": true}) })
	admin.GET("/projects", s.adminListProjects)
	admin.GET("/projects/:id", s.adminGetProject)
	admin.POST("/projects", s.createProject)
	admin.PUT("/projects/:id", s.updateProject)
	admin.DELETE("/projects/:id", s.deleteProject)
	admin.PUT("/profile", s.saveProfile)
	admin.GET("/messages", s.listMessages)
	admin.PATCH("/messages/:id", s.markMessage)
	admin.DELETE("/messages/:id", s.deleteMessage)
	r.POST("/api/admin/uploads", s.auth.require, limitBody(maxUpload+maxJSON), s.upload)

	r.GET("/uploads/:name", s.serveUpload)
	r.HEAD("/uploads/:name", s.serveUpload)
	r.NoRoute(s.spa())
	return r, nil
}

func securityHeaders(c *gin.Context) {
	h := c.Writer.Header()
	h.Set("X-Content-Type-Options", "nosniff")
	h.Set("Referrer-Policy", "strict-origin-when-cross-origin")
	h.Set("Content-Security-Policy", "default-src 'self'; img-src 'self' https: data:; "+
		"style-src 'self' 'unsafe-inline'; font-src 'self' data:; object-src 'none'; base-uri 'self'; "+
		"form-action 'self'; frame-ancestors 'none'")
	c.Next()
}

func limitBody(n int64) gin.HandlerFunc {
	return func(c *gin.Context) {
		c.Request.Body = http.MaxBytesReader(c.Writer, c.Request.Body, n)
		c.Next()
	}
}

func fail(c *gin.Context, code int, msg string) {
	c.AbortWithStatusJSON(code, gin.H{"error": msg})
}

// respond turns store errors into status codes; anything unexpected is logged, not shown.
func respond(c *gin.Context, err error, code int, body any) {
	var v store.ValidationError
	switch {
	case err == nil && body == nil:
		c.Status(code)
	case err == nil:
		c.JSON(code, body)
	case errors.As(err, &v):
		fail(c, http.StatusUnprocessableEntity, v.Msg)
	case errors.Is(err, store.ErrNotFound):
		fail(c, http.StatusNotFound, "Not found")
	case errors.Is(err, store.ErrSlugTaken):
		fail(c, http.StatusConflict, "Another project already uses this slug")
	default:
		slog.Error("request failed", "path", c.Request.URL.Path, "err", err)
		fail(c, http.StatusInternalServerError, "Something went wrong on the server")
	}
}

func bind(c *gin.Context, dst any) bool {
	if err := c.ShouldBindJSON(dst); err != nil {
		var tooBig *http.MaxBytesError
		if errors.As(err, &tooBig) {
			fail(c, http.StatusRequestEntityTooLarge, "That is too large to save")
		} else {
			fail(c, http.StatusBadRequest, "The request is not valid JSON for this form")
		}
		return false
	}
	return true
}

func idParam(c *gin.Context) (int64, bool) {
	id, err := strconv.ParseInt(c.Param("id"), 10, 64)
	if err != nil || id < 1 {
		fail(c, http.StatusNotFound, "Not found")
		return 0, false
	}
	return id, true
}

func (s *server) health(c *gin.Context) {
	if err := s.store.Ping(c); err != nil {
		fail(c, http.StatusServiceUnavailable, "Database unavailable")
		return
	}
	c.JSON(http.StatusOK, gin.H{"status": "ok"})
}

func (s *server) getProfile(c *gin.Context) {
	p, err := s.store.Profile(c)
	respond(c, err, http.StatusOK, p)
}

func (s *server) listProjects(c *gin.Context) {
	list, err := s.store.Projects(c, false)
	respond(c, err, http.StatusOK, list)
}

func (s *server) getProject(c *gin.Context) {
	p, err := s.store.ProjectBySlug(c, c.Param("slug"))
	respond(c, err, http.StatusOK, p)
}

func (s *server) toolbox(c *gin.Context) {
	list, err := s.store.Toolbox(c)
	respond(c, err, http.StatusOK, list)
}

func (s *server) sendMessage(c *gin.Context) {
	var in struct {
		Name    string `json:"name"`
		Email   string `json:"email"`
		Subject string `json:"subject"`
		Body    string `json:"body"`
		Website string `json:"website"` // hidden field: only bots fill it in
	}
	if !bind(c, &in) {
		return
	}
	if in.Website != "" {
		c.JSON(http.StatusCreated, gin.H{"ok": true})
		return
	}
	err := s.store.AddMessage(c, &store.Message{Name: in.Name, Email: in.Email, Subject: in.Subject, Body: in.Body})
	respond(c, err, http.StatusCreated, gin.H{"ok": true})
}

func (s *server) login(c *gin.Context) {
	var in struct {
		Password string `json:"password"`
	}
	if !bind(c, &in) {
		return
	}
	if !s.auth.check(in.Password) {
		fail(c, http.StatusUnauthorized, "Wrong password")
		return
	}
	s.auth.setCookie(c, s.auth.issue(), int(sessionTTL.Seconds()))
	c.JSON(http.StatusOK, gin.H{"ok": true})
}

func (s *server) logout(c *gin.Context) {
	s.auth.setCookie(c, "", -1)
	c.Status(http.StatusNoContent)
}

func (s *server) adminListProjects(c *gin.Context) {
	list, err := s.store.Projects(c, true)
	respond(c, err, http.StatusOK, list)
}

func (s *server) adminGetProject(c *gin.Context) {
	if id, ok := idParam(c); ok {
		p, err := s.store.ProjectByID(c, id)
		respond(c, err, http.StatusOK, p)
	}
}

func (s *server) createProject(c *gin.Context) {
	var p store.Project
	if bind(c, &p) {
		p.ID = 0
		err := s.store.SaveProject(c, &p)
		respond(c, err, http.StatusCreated, gin.H{"id": p.ID, "slug": p.Slug})
	}
}

func (s *server) updateProject(c *gin.Context) {
	id, ok := idParam(c)
	if !ok {
		return
	}
	var p store.Project
	if bind(c, &p) {
		p.ID = id
		err := s.store.SaveProject(c, &p)
		respond(c, err, http.StatusOK, gin.H{"id": p.ID, "slug": p.Slug})
	}
}

func (s *server) deleteProject(c *gin.Context) {
	if id, ok := idParam(c); ok {
		respond(c, s.store.DeleteProject(c, id), http.StatusNoContent, nil)
	}
}

func (s *server) saveProfile(c *gin.Context) {
	var p store.Profile
	if bind(c, &p) {
		err := s.store.SaveProfile(c, &p)
		respond(c, err, http.StatusOK, p)
	}
}

func (s *server) listMessages(c *gin.Context) {
	list, err := s.store.Messages(c)
	respond(c, err, http.StatusOK, list)
}

func (s *server) markMessage(c *gin.Context) {
	id, ok := idParam(c)
	if !ok {
		return
	}
	var in struct {
		Read bool `json:"read"`
	}
	if bind(c, &in) {
		respond(c, s.store.MarkMessage(c, id, in.Read), http.StatusNoContent, nil)
	}
}

func (s *server) deleteMessage(c *gin.Context) {
	if id, ok := idParam(c); ok {
		respond(c, s.store.DeleteMessage(c, id), http.StatusNoContent, nil)
	}
}

// Extensions come from the file's own bytes, never its name. SVG is left out: it can carry scripts.
var imageTypes = map[string]string{
	"image/png": ".png", "image/jpeg": ".jpg", "image/webp": ".webp", "image/gif": ".gif",
}

func (s *server) upload(c *gin.Context) {
	header, err := c.FormFile("file")
	if err != nil {
		var tooBig *http.MaxBytesError
		if errors.As(err, &tooBig) {
			fail(c, http.StatusRequestEntityTooLarge, "Images can be up to 8 MB")
			return
		}
		fail(c, http.StatusBadRequest, "Choose an image to upload")
		return
	}
	if header.Size > maxUpload {
		fail(c, http.StatusRequestEntityTooLarge, "Images can be up to 8 MB")
		return
	}
	src, err := header.Open()
	if err != nil {
		respond(c, err, 0, nil)
		return
	}
	defer src.Close()

	head := make([]byte, 512)
	n, err := io.ReadFull(src, head)
	if err != nil && !errors.Is(err, io.ErrUnexpectedEOF) && !errors.Is(err, io.EOF) {
		respond(c, err, 0, nil)
		return
	}
	ext, ok := imageTypes[http.DetectContentType(head[:n])]
	if !ok {
		fail(c, http.StatusUnsupportedMediaType, "Use a PNG, JPEG, WebP or GIF image")
		return
	}
	if _, err := src.Seek(0, io.SeekStart); err != nil {
		respond(c, err, 0, nil)
		return
	}
	id := make([]byte, 16)
	_, _ = rand.Read(id) // never fails since Go 1.24
	name := hex.EncodeToString(id) + ext
	if err := writeFile(filepath.Join(s.cfg.UploadDir, name), src); err != nil {
		respond(c, err, 0, nil)
		return
	}
	c.JSON(http.StatusCreated, gin.H{"url": "/uploads/" + name})
}

func writeFile(path string, src io.Reader) error {
	if err := os.MkdirAll(filepath.Dir(path), 0o755); err != nil {
		return err
	}
	dst, err := os.OpenFile(path, os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0o644)
	if err != nil {
		return err
	}
	_, err = io.Copy(dst, src)
	if err := errors.Join(err, dst.Close()); err != nil {
		os.Remove(path)
		return err
	}
	return nil
}

func (s *server) serveUpload(c *gin.Context) {
	name := c.Param("name") // one path segment, so it cannot leave the folder except as ".."
	path := filepath.Join(s.cfg.UploadDir, filepath.Base(name))
	if info, err := os.Stat(path); err != nil || info.IsDir() {
		fail(c, http.StatusNotFound, "Not found")
		return
	}
	c.Header("Cache-Control", "public, max-age=31536000, immutable")
	c.File(path)
}
