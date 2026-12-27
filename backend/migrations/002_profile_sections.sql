ALTER TABLE profile
  ADD COLUMN photo        text NOT NULL DEFAULT '',
  ADD COLUMN roles        text NOT NULL DEFAULT '', -- one per line, typed out in turn on the home page
  ADD COLUMN experience   jsonb NOT NULL DEFAULT '[]',
  ADD COLUMN certificates jsonb NOT NULL DEFAULT '[]';

ALTER TABLE messages ADD COLUMN subject text NOT NULL DEFAULT '';
