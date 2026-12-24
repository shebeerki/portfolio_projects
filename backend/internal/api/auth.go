package api

import (
	"crypto/hmac"
	"crypto/sha256"
	"crypto/subtle"
	"encoding/base64"
	"net/http"
	"strconv"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
)

const (
	cookieName = "portfolio_session"
	sessionTTL = 12 * time.Hour
)

// auth signs a session that is only an expiry time: there is one admin, so there is nothing
// else to remember. The password is part of the key, so changing it signs everyone out.
type auth struct {
	key      []byte
	password [32]byte
	secure   bool
	now      func() time.Time
}

func newAuth(secret, password string, secure bool) *auth {
	mac := hmac.New(sha256.New, []byte(secret))
	mac.Write([]byte(password))
	return &auth{key: mac.Sum(nil), password: sha256.Sum256([]byte(password)), secure: secure, now: time.Now}
}

func (a *auth) check(password string) bool {
	got := sha256.Sum256([]byte(password))
	return subtle.ConstantTimeCompare(got[:], a.password[:]) == 1
}

func (a *auth) sign(expiry string) string {
	mac := hmac.New(sha256.New, a.key)
	mac.Write([]byte(expiry))
	return base64.RawURLEncoding.EncodeToString(mac.Sum(nil))
}

func (a *auth) issue() string {
	expiry := strconv.FormatInt(a.now().Add(sessionTTL).Unix(), 10)
	return expiry + "." + a.sign(expiry)
}

func (a *auth) valid(token string) bool {
	expiry, sig, ok := strings.Cut(token, ".")
	if !ok || !hmac.Equal([]byte(sig), []byte(a.sign(expiry))) {
		return false
	}
	unix, err := strconv.ParseInt(expiry, 10, 64)
	return err == nil && a.now().Unix() < unix
}

func (a *auth) setCookie(c *gin.Context, value string, maxAge int) {
	http.SetCookie(c.Writer, &http.Cookie{
		Name: cookieName, Value: value, Path: "/api", MaxAge: maxAge,
		HttpOnly: true, Secure: a.secure, SameSite: http.SameSiteStrictMode,
	})
}

func (a *auth) require(c *gin.Context) {
	token, err := c.Cookie(cookieName)
	if err != nil || !a.valid(token) {
		fail(c, http.StatusUnauthorized, "Sign in to continue")
		return
	}
	c.Header("Cache-Control", "no-store")
	c.Next()
}
