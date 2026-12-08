CREATE TABLE agents (
  id TEXT PRIMARY KEY,
  owner TEXT NOT NULL,
  configuration TEXT NOT NULL,
  provider TEXT NOT NULL,
  encrypted_key TEXT,
  created_at INTEGER NOT NULL,
  revision INTEGER NOT NULL DEFAULT 1
);
--> statement-breakpoint
CREATE INDEX agents_owner ON agents(owner, created_at);
--> statement-breakpoint
CREATE TABLE agent_requests (
  agent_id TEXT NOT NULL REFERENCES agents(id) ON DELETE CASCADE,
  requester TEXT NOT NULL,
  display_name TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('pending', 'approved', 'denied', 'revoked')),
  requested_at INTEGER NOT NULL,
  PRIMARY KEY (agent_id, requester)
);
--> statement-breakpoint
CREATE INDEX requests_requester ON agent_requests(requester, requested_at);
