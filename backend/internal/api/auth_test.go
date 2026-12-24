package api

import (
	"testing"
	"time"
)

func TestSessionToken(t *testing.T) {
	a := newAuth("0123456789abcdef0123456789abcdef", "correct horse", false)
	token := a.issue()
	if !a.valid(token) {
		t.Fatal("fresh token rejected")
	}
	for _, bad := range []string{"", ".", "9999999999.", "9999999999." + a.sign("1"), token + "x"} {
		if a.valid(bad) {
			t.Errorf("accepted %q", bad)
		}
	}
	if newAuth("0123456789abcdef0123456789abcdef", "new password!", false).valid(token) {
		t.Error("token survived a password change")
	}
	a.now = func() time.Time { return time.Now().Add(sessionTTL + time.Minute) }
	if a.valid(token) {
		t.Error("expired token accepted")
	}
	if !a.check("correct horse") || a.check("wrong") {
		t.Error("password check is wrong")
	}
}

func TestLimiter(t *testing.T) {
	now := time.Now()
	l := newLimiter(2, time.Minute)
	l.now = func() time.Time { return now }
	if !l.allow("a") || !l.allow("a") || l.allow("a") {
		t.Fatal("want two allowed, then blocked")
	}
	if !l.allow("b") {
		t.Fatal("one address blocked another")
	}
	now = now.Add(2 * time.Minute)
	if !l.allow("a") {
		t.Fatal("still blocked after the window")
	}
}
