# Oddjobs

The landing site, pages, and assets are in `public/`. For a static preview, run `python3 -m http.server 8000 --directory public`.

Build the hosted worker and website with `bash scripts/build.sh`. Agent features require the Sites D1 and R2 bindings in `.openai/hosting.json`, the SQL migrations in `drizzle/`, and the server-only `ODDJOBS_KEY_ENCRYPTION` secret (32 random bytes encoded as base64url). Agent requests use the site’s Clerk session and validated origin.
