CREATE TABLE profile (
  id         smallint PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  name       text NOT NULL,
  headline   text NOT NULL DEFAULT '',
  intro      text NOT NULL DEFAULT '',
  about      text NOT NULL DEFAULT '',
  location   text NOT NULL DEFAULT '',
  email      text NOT NULL DEFAULT '',
  available  text NOT NULL DEFAULT '',
  resume_url text NOT NULL DEFAULT '',
  links      jsonb NOT NULL DEFAULT '[]',
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE projects (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  slug        text NOT NULL UNIQUE,
  name        text NOT NULL,
  tagline     text NOT NULL DEFAULT '',
  category    text NOT NULL DEFAULT '',
  status      text NOT NULL DEFAULT 'in-progress'
              CHECK (status IN ('live', 'completed', 'in-progress', 'prototype', 'archived')),
  accent      text NOT NULL DEFAULT 'cobalt',
  role        text NOT NULL DEFAULT '',
  team        text NOT NULL DEFAULT '',
  timeline    text NOT NULL DEFAULT '',
  repo_url    text NOT NULL DEFAULT '',
  live_url    text NOT NULL DEFAULT '',
  description text NOT NULL DEFAULT '',
  problem     text NOT NULL DEFAULT '',
  solution    text NOT NULL DEFAULT '',
  limitations text[] NOT NULL DEFAULT '{}',
  roadmap     text[] NOT NULL DEFAULT '{}',
  featured    boolean NOT NULL DEFAULT false,
  published   boolean NOT NULL DEFAULT false,
  sort_order  integer NOT NULL DEFAULT 0,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX projects_public_idx ON projects (featured DESC, sort_order, id) WHERE published;

-- One row per technology, shared by all projects, so "where did I use Go?" is one join.
CREATE TABLE technologies (
  id       bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name     text NOT NULL,
  category text NOT NULL DEFAULT 'Other'
);
CREATE UNIQUE INDEX technologies_name_idx ON technologies (lower(name));

CREATE TABLE project_technologies (
  project_id    bigint NOT NULL REFERENCES projects ON DELETE CASCADE,
  technology_id bigint NOT NULL REFERENCES technologies ON DELETE CASCADE,
  purpose       text NOT NULL DEFAULT '',
  position      integer NOT NULL,
  PRIMARY KEY (project_id, technology_id)
);
CREATE INDEX project_technologies_tech_idx ON project_technologies (technology_id);

CREATE TABLE highlights (
  project_id bigint NOT NULL REFERENCES projects ON DELETE CASCADE,
  position   integer NOT NULL,
  value      text NOT NULL,
  label      text NOT NULL,
  PRIMARY KEY (project_id, position)
);

CREATE TABLE features (
  project_id  bigint NOT NULL REFERENCES projects ON DELETE CASCADE,
  position    integer NOT NULL,
  title       text NOT NULL,
  description text NOT NULL DEFAULT '',
  PRIMARY KEY (project_id, position)
);

CREATE TABLE use_cases (
  project_id  bigint NOT NULL REFERENCES projects ON DELETE CASCADE,
  position    integer NOT NULL,
  title       text NOT NULL,
  actor       text NOT NULL DEFAULT '',
  description text NOT NULL DEFAULT '',
  PRIMARY KEY (project_id, position)
);

CREATE TABLE screenshots (
  project_id bigint NOT NULL REFERENCES projects ON DELETE CASCADE,
  position   integer NOT NULL,
  url        text NOT NULL,
  alt        text NOT NULL,
  caption    text NOT NULL DEFAULT '',
  device     text NOT NULL DEFAULT 'desktop' CHECK (device IN ('desktop', 'phone')),
  PRIMARY KEY (project_id, position)
);

CREATE TABLE decisions (
  project_id   bigint NOT NULL REFERENCES projects ON DELETE CASCADE,
  position     integer NOT NULL,
  title        text NOT NULL,
  context      text NOT NULL DEFAULT '',
  choice       text NOT NULL DEFAULT '',
  alternatives text NOT NULL DEFAULT '',
  tradeoff     text NOT NULL DEFAULT '',
  PRIMARY KEY (project_id, position)
);

CREATE TABLE challenges (
  project_id bigint NOT NULL REFERENCES projects ON DELETE CASCADE,
  position   integer NOT NULL,
  title      text NOT NULL,
  problem    text NOT NULL DEFAULT '',
  solution   text NOT NULL DEFAULT '',
  PRIMARY KEY (project_id, position)
);

-- A diagram is always read and written whole, so its nodes and edges are JSON.
CREATE TABLE workflows (
  project_id  bigint NOT NULL REFERENCES projects ON DELETE CASCADE,
  position    integer NOT NULL,
  title       text NOT NULL,
  description text NOT NULL DEFAULT '',
  nodes       jsonb NOT NULL DEFAULT '[]',
  edges       jsonb NOT NULL DEFAULT '[]',
  PRIMARY KEY (project_id, position)
);

CREATE TABLE messages (
  id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name       text NOT NULL,
  email      text NOT NULL,
  body       text NOT NULL,
  read       boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX messages_created_idx ON messages (created_at DESC);
