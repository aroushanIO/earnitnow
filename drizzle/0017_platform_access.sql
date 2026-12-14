CREATE TABLE IF NOT EXISTS platform_access (
 id TEXT PRIMARY KEY,
 email TEXT NOT NULL UNIQUE COLLATE NOCASE,
 status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','declined','revoked')),
 requested_at INTEGER NOT NULL,
 updated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS platform_requests_date ON platform_access(requested_at DESC);
CREATE TABLE IF NOT EXISTS access_throttle (bucket TEXT PRIMARY KEY, attempts INTEGER NOT NULL, expires INTEGER NOT NULL);
