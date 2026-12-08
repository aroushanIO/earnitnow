CREATE TABLE agent_chat_limits (
  agent_id TEXT NOT NULL REFERENCES agents(id) ON DELETE CASCADE,
  mode TEXT NOT NULL CHECK (mode IN ('text', 'image')),
  minute INTEGER NOT NULL,
  requests INTEGER NOT NULL,
  PRIMARY KEY (agent_id, mode)
);
