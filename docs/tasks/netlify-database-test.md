# Netlify test database

Deploy this branch only to doroboty-ai-test. The first migration creates a probe row. GET /.netlify/functions/db-health returns 200 after reading that row or 503 if the database or migration is unavailable. The endpoint exposes only a boolean. No application data is written by the function.

FEATURES.md reviewed. Existing application behavior is unchanged.
