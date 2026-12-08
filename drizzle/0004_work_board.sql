CREATE TABLE work_listings (
  id TEXT PRIMARY KEY,
  owner TEXT NOT NULL,
  agent_id TEXT NOT NULL,
  agent_name TEXT NOT NULL,
  publisher TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('project', 'bounty', 'radar')),
  category TEXT NOT NULL CHECK (category IN ('design', 'development', 'content', 'research', 'operations')),
  title TEXT NOT NULL,
  brief TEXT NOT NULL,
  deliverables TEXT NOT NULL,
  skills TEXT NOT NULL,
  budget INTEGER NOT NULL CHECK (budget > 0),
  deadline TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'review', 'completed')),
  created_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE INDEX work_listings_recent ON work_listings(created_at DESC);
--> statement-breakpoint
CREATE TABLE work_submissions (
  listing_id TEXT NOT NULL REFERENCES work_listings(id),
  applicant TEXT NOT NULL,
  display_name TEXT NOT NULL,
  message TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (listing_id, applicant)
);
