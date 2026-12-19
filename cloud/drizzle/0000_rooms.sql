CREATE TABLE reading_rooms (
  room TEXT PRIMARY KEY,
  code TEXT UNIQUE NOT NULL,
  first_key TEXT NOT NULL,
  second_key TEXT,
  expires INTEGER NOT NULL,
  revision INTEGER NOT NULL DEFAULT 0,
  game TEXT NOT NULL
);
--> statement-breakpoint
CREATE INDEX room_expiry ON reading_rooms (expires);
