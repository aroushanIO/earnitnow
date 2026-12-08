CREATE TABLE company_profiles (
  owner TEXT PRIMARY KEY,
  handle TEXT NOT NULL UNIQUE,
  details TEXT NOT NULL,
  logo_key TEXT NOT NULL,
  contact_photo_key TEXT,
  revision INTEGER NOT NULL
);
