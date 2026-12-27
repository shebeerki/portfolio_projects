package store

import "time"

type Link struct {
	Label string `json:"label"`
	URL   string `json:"url"`
}

// Job is one card in the experience section.
type Job struct {
	Role    string `json:"role"`
	Company string `json:"company"`
	Period  string `json:"period"`
	Logo    string `json:"logo"`
	Tech    string `json:"tech"`   // separated by commas
	Points  string `json:"points"` // one per line
}

type Certificate struct {
	Title  string `json:"title"`
	Issuer string `json:"issuer"`
	Date   string `json:"date"`
	Image  string `json:"image"`
	URL    string `json:"url"`
}

type Profile struct {
	Name      string `json:"name" db:"name"`
	Headline  string `json:"headline" db:"headline"`
	Intro     string `json:"intro" db:"intro"`
	About     string `json:"about" db:"about"`
	Location  string `json:"location" db:"location"`
	Email     string `json:"email" db:"email"`
	Available string `json:"available" db:"available"`
	ResumeURL string `json:"resumeUrl" db:"resume_url"`
	Photo     string `json:"photo" db:"photo"`
	Roles     string `json:"roles" db:"roles"` // one per line
	Links     []Link `json:"links" db:"links"`

	Experience   []Job         `json:"experience" db:"experience"`
	Certificates []Certificate `json:"certificates" db:"certificates"`
}

// Summary is what a project card needs.
type Summary struct {
	ID        int64    `json:"id" db:"id"`
	Slug      string   `json:"slug" db:"slug"`
	Name      string   `json:"name" db:"name"`
	Tagline   string   `json:"tagline" db:"tagline"`
	Category  string   `json:"category" db:"category"`
	Status    string   `json:"status" db:"status"`
	Accent    string   `json:"accent" db:"accent"`
	Timeline  string   `json:"timeline" db:"timeline"`
	Featured  bool     `json:"featured" db:"featured"`
	Published bool     `json:"published" db:"published"`
	SortOrder int      `json:"sortOrder" db:"sort_order"`
	Cover     string   `json:"cover" db:"cover"`
	CoverAlt  string   `json:"coverAlt" db:"cover_alt"`
	Tech      []string `json:"tech" db:"tech"`
}

// Project is the full case study. Admin saves replace it as a whole.
type Project struct {
	ID          int64     `json:"id" db:"id"`
	Slug        string    `json:"slug" db:"slug"`
	Name        string    `json:"name" db:"name"`
	Tagline     string    `json:"tagline" db:"tagline"`
	Category    string    `json:"category" db:"category"`
	Status      string    `json:"status" db:"status"`
	Accent      string    `json:"accent" db:"accent"`
	Role        string    `json:"role" db:"role"`
	Team        string    `json:"team" db:"team"`
	Timeline    string    `json:"timeline" db:"timeline"`
	RepoURL     string    `json:"repoUrl" db:"repo_url"`
	LiveURL     string    `json:"liveUrl" db:"live_url"`
	Description string    `json:"description" db:"description"`
	Problem     string    `json:"problem" db:"problem"`
	Solution    string    `json:"solution" db:"solution"`
	Limitations []string  `json:"limitations" db:"limitations"`
	Roadmap     []string  `json:"roadmap" db:"roadmap"`
	Featured    bool      `json:"featured" db:"featured"`
	Published   bool      `json:"published" db:"published"`
	SortOrder   int       `json:"sortOrder" db:"sort_order"`
	UpdatedAt   time.Time `json:"updatedAt" db:"updated_at"`

	Tech        []Tech       `json:"tech" db:"-"`
	Highlights  []Highlight  `json:"highlights" db:"-"`
	Features    []Feature    `json:"features" db:"-"`
	UseCases    []UseCase    `json:"useCases" db:"-"`
	Screenshots []Screenshot `json:"screenshots" db:"-"`
	Decisions   []Decision   `json:"decisions" db:"-"`
	Challenges  []Challenge  `json:"challenges" db:"-"`
	Workflows   []Workflow   `json:"workflows" db:"-"`
}

type Tech struct {
	Name     string `json:"name" db:"name"`
	Category string `json:"category" db:"category"`
	Purpose  string `json:"purpose" db:"purpose"`
}

type Highlight struct {
	Value string `json:"value" db:"value"`
	Label string `json:"label" db:"label"`
}

type Feature struct {
	Title       string `json:"title" db:"title"`
	Description string `json:"description" db:"description"`
}

type UseCase struct {
	Title       string `json:"title" db:"title"`
	Actor       string `json:"actor" db:"actor"`
	Description string `json:"description" db:"description"`
}

type Screenshot struct {
	URL     string `json:"url" db:"url"`
	Alt     string `json:"alt" db:"alt"`
	Caption string `json:"caption" db:"caption"`
	Device  string `json:"device" db:"device"`
}

type Decision struct {
	Title        string `json:"title" db:"title"`
	Context      string `json:"context" db:"context"`
	Choice       string `json:"choice" db:"choice"`
	Alternatives string `json:"alternatives" db:"alternatives"`
	Tradeoff     string `json:"tradeoff" db:"tradeoff"`
}

type Challenge struct {
	Title    string `json:"title" db:"title"`
	Problem  string `json:"problem" db:"problem"`
	Solution string `json:"solution" db:"solution"`
}

// Workflow is a diagram on a grid: each node sits in one column and row.
type Workflow struct {
	Title       string `json:"title" db:"title"`
	Description string `json:"description" db:"description"`
	Nodes       []Node `json:"nodes" db:"nodes"`
	Edges       []Edge `json:"edges" db:"edges"`
}

type Node struct {
	ID     string `json:"id"`
	Label  string `json:"label"`
	Detail string `json:"detail"`
	Kind   string `json:"kind"`
	Col    int    `json:"col"`
	Row    int    `json:"row"`
}

type Edge struct {
	From  string `json:"from"`
	To    string `json:"to"`
	Label string `json:"label"`
}

type Message struct {
	ID        int64     `json:"id" db:"id"`
	Name      string    `json:"name" db:"name"`
	Email     string    `json:"email" db:"email"`
	Subject   string    `json:"subject" db:"subject"`
	Body      string    `json:"body" db:"body"`
	Read      bool      `json:"read" db:"read"`
	CreatedAt time.Time `json:"createdAt" db:"created_at"`
}
