// Package seed embeds the content loaded into an empty database on first start.
package seed

import "embed"

//go:embed *.json
var FS embed.FS
